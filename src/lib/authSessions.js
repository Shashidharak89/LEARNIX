import { createHash, randomBytes, randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import UserLoginInfo from "@/models/UserLoginInfo";
import User from "@/models/User";
import redis from "@/lib/redis";
import { recordUserActivity } from "@/lib/activity/record.mjs";

const SECRET_KEY = process.env.SECRET_KEY;
const ACCESS_SECONDS = 15 * 60;
const WEB_SESSION_SECONDS = 7 * 24 * 60 * 60;
const REFRESH_SECONDS = 30 * 24 * 60 * 60;
export const MAX_ACTIVE_SESSIONS = 5;
const COOKIE_NAME = "learnix_refresh";
export const resourceAccessCookie = "learnix_resource_access";
const resourceCookieOptions = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/resources" };

const hashToken = (token) => createHash("sha256").update(token).digest("hex");
const redisSessionKey = (sessionId) => `auth:session:${sessionId}`;

function isNativeSession(session) {
  return session.clientType ? session.clientType === "native" : /^(native|android|ios)$/i.test(session.deviceType || "");
}

function sessionDeadline(session) {
  const expiry = new Date(session.expiresAt).getTime();
  if (isNativeSession(session)) return expiry;
  return Math.min(expiry, new Date(session.loginAt).getTime() + WEB_SESSION_SECONDS * 1000);
}

function requireRedis() {
  if (!redis || redis.status !== "ready") throw new Error("Session store unavailable");
  return redis;
}

export function signAccessToken(userId, sessionId) {
  if (!SECRET_KEY) throw new Error("SECRET_KEY is not configured");
  return jwt.sign({ userId: String(userId), sessionId, typ: "access" }, SECRET_KEY, { expiresIn: ACCESS_SECONDS });
}

export function verifyAccessToken(token) {
  try {
    if (!SECRET_KEY) return null;
    const payload = jwt.verify(token, SECRET_KEY);
    if (!payload?.userId || !payload?.sessionId || payload.typ !== "access") return null;
    return payload;
  } catch { return null; }
}

export async function isActiveAuthSession(sessionId, userId) {
  if (!sessionId || !userId) return false;
  try {
    const client = requireRedis();
    const cached = await client.get(redisSessionKey(sessionId));
    if (!cached) return false;
    const value = JSON.parse(cached);
    return value.status === "active" && String(value.userId) === String(userId);
  } catch { return false; }
}

function deviceInfo(req, metadata = {}) {
  const ua = req.headers.get("user-agent") || "";
  const deviceId = String(req.headers.get("x-device-id") || metadata.deviceId || "").trim().slice(0, 160) || randomUUID();
  const deviceType = String(req.headers.get("x-device-type") || metadata.deviceType || (metadata.clientType === "native" ? "native" : "web")).slice(0, 40);
  const browser = String(req.headers.get("x-device-browser") || metadata.browser || (/Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "unknown")).slice(0, 80);
  const os = String(req.headers.get("x-device-os") || metadata.os || (/Windows/.test(ua) ? "Windows" : /Android/.test(ua) ? "Android" : /iPhone|iPad|iOS/.test(ua) ? "iOS" : /Mac OS/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "unknown")).slice(0, 80);
  const ipAddress = (req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip") || "unknown").split(",")[0].trim().slice(0, 100);
  return { deviceId, deviceType, browser, os, ipAddress };
}

async function withUserLock(userId, fn) {
  const client = requireRedis();
  const key = `auth:user-lock:${userId}`;
  const value = randomUUID();
  let acquired = false;
  for (let i = 0; i < 40; i += 1) {
    if (await client.set(key, value, "PX", 30000, "NX")) { acquired = true; break; }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  if (!acquired) throw new Error("Could not acquire session lock");
  try { return await fn(client); }
  finally {
    await client.eval("if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end", 1, key, value).catch(() => {});
  }
}

async function withSessionLock(sessionId, fn) {
  const client = requireRedis();
  const key = `auth:session-lock:${sessionId}`;
  const value = randomUUID();
  let acquired = false;
  for (let i = 0; i < 40; i += 1) {
    if (await client.set(key, value, "PX", 30000, "NX")) { acquired = true; break; }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  if (!acquired) throw new Error("Could not acquire session lock");
  try { return await fn(client); }
  finally {
    await client.eval("if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end", 1, key, value).catch(() => {});
  }
}

async function cacheActiveSession(client, session) {
  const ttl = Math.max(1, Math.floor((sessionDeadline(session) - Date.now()) / 1000));
  await client.set(redisSessionKey(session.sessionId), JSON.stringify({ userId: String(session.userId), status: "active" }), "EX", ttl);
}

async function revokeSession(session, reason) {
  return withSessionLock(session.sessionId, async (sessionClient) => {
    await sessionClient.set(redisSessionKey(session.sessionId), JSON.stringify({ userId: String(session.userId), status: "revoked" }), "EX", REFRESH_SECONDS);
    await UserLoginInfo.updateOne({ _id: session._id, status: "active" }, { $set: { status: "revoked", revokedAt: new Date(), revokeReason: reason } });
    return true;
  });
}

export async function createLoginSession(userId, req, metadata = {}) {
  if (!SECRET_KEY) throw new Error("SECRET_KEY is not configured");
  requireRedis();
  const now = new Date();
  const info = deviceInfo(req, metadata);
  const clientType = isNativeAuthRequest(req, metadata) ? "native" : "web";
  const sessionSeconds = clientType === "native" ? REFRESH_SECONDS : WEB_SESSION_SECONDS;
  const sessionId = randomUUID();
  const accessToken = signAccessToken(userId, sessionId);
  const refreshToken = randomBytes(48).toString("base64url");
  const session = await withUserLock(userId, async (lockedClient) => {
    await UserLoginInfo.updateMany({ userId, status: "active", expiresAt: { $lte: now } }, { $set: { status: "expired" } });
    const candidates = await UserLoginInfo.find({ userId, status: "active", expiresAt: { $gt: now } }).sort({ loginAt: 1 }).select("+refreshTokenHash");
    const active = candidates.filter((item) => sessionDeadline(item) > now.getTime());
    for (const item of active.filter((item) => item.deviceId === info.deviceId)) await revokeSession(item, "same-device-login");
    const remaining = active.filter((item) => item.deviceId !== info.deviceId);
    while (remaining.length >= MAX_ACTIVE_SESSIONS) await revokeSession(remaining.shift(), "device-session-limit");
    const created = await UserLoginInfo.create({
      userId, sessionId, accessTokenHash: hashToken(accessToken), refreshTokenHash: hashToken(refreshToken), ...info, clientType,
      loginAt: now, tokenGeneratedAt: now, expiresAt: new Date(now.getTime() + sessionSeconds * 1000), lastActiveAt: now, status: "active",
    });
    await cacheActiveSession(lockedClient, created);
    return created;
  });
  try { await updateUserLoginMetrics(userId, now); }
  catch (error) { console.warn("Could not update login metrics:", error.message); }
  try {
    const activityUser = await User.findById(userId).select("name usn role profileimg").lean();
    if (activityUser) {
      const activityType = metadata.__serverActivityType === "signup" ? "signup" : "login";
      const pageName = activityType === "signup" ? "Account sign up" : "Account login";
      await recordUserActivity(activityUser, {
        activityType,
        resourceType: "Account",
        pageName,
        pagePath: activityType === "signup" ? "/signup" : "/login",
      });
    }
  } catch (error) {
    console.warn("Could not record account activity:", error.message);
  }
  return { token: accessToken, refreshToken, sessionId: session.sessionId, deviceId: session.deviceId, expiresIn: ACCESS_SECONDS, refreshExpiresAt: session.expiresAt };
}

export function attachRefreshCookie(response, refreshToken, expiresAt, accessToken) {
  response.cookies.set(COOKIE_NAME, refreshToken, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/api/auth", expires: new Date(expiresAt) });
  if (accessToken) response.cookies.set(resourceAccessCookie, accessToken, { ...resourceCookieOptions, maxAge: ACCESS_SECONDS });
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export function clearRefreshCookie(response) {
  response.cookies.set(COOKIE_NAME, "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/api/auth", maxAge: 0 });
  response.cookies.set(resourceAccessCookie, "", { ...resourceCookieOptions, maxAge: 0 });
  return response;
}

export async function refreshLoginSession(req, body = {}) {
  const oldToken = req.cookies?.get(COOKIE_NAME)?.value || String(body.refreshToken || "");
  if (!oldToken) return null;
  const hash = hashToken(oldToken);
  const initial = await UserLoginInfo.findOne({ refreshTokenHash: hash, status: "active", expiresAt: { $gt: new Date() } }).select("sessionId userId");
  if (!initial) return null;
  return withSessionLock(initial.sessionId, async (client) => {
    const now = new Date();
    const record = await UserLoginInfo.findOne({ sessionId: initial.sessionId, userId: initial.userId, refreshTokenHash: hash, status: "active", expiresAt: { $gt: now } }).select("+refreshTokenHash");
    if (!record || sessionDeadline(record) <= now.getTime() || !(await isActiveAuthSession(record.sessionId, record.userId))) return null;
    if (!(await User.exists({ _id: record.userId }))) {
      await client.del(redisSessionKey(record.sessionId));
      await UserLoginInfo.deleteOne({ _id: record._id });
      return null;
    }
    const nextRefreshToken = randomBytes(48).toString("base64url");
    const nextAccessToken = signAccessToken(record.userId, record.sessionId);
    const nextExpiry = new Date(isNativeSession(record)
      ? now.getTime() + REFRESH_SECONDS * 1000
      : sessionDeadline(record));
    const updated = await UserLoginInfo.findOneAndUpdate(
      { _id: record._id, status: "active", refreshTokenHash: hash, expiresAt: { $gt: now } },
      { $set: { accessTokenHash: hashToken(nextAccessToken), refreshTokenHash: hashToken(nextRefreshToken), tokenGeneratedAt: now, lastActiveAt: now, expiresAt: nextExpiry } },
      { new: true }
    ).select("+refreshTokenHash");
    if (!updated) return null;
    await cacheActiveSession(client, updated);
    return { token: nextAccessToken, refreshToken: nextRefreshToken, sessionId: updated.sessionId, deviceId: updated.deviceId, expiresIn: ACCESS_SECONDS, refreshExpiresAt: updated.expiresAt };
  });
}

export async function revokeLoginSession(sessionId, userId) {
  return removeLoginSession(sessionId, userId);
}

export async function revokeLoginSessionByRefreshToken(refreshToken) {
  if (!refreshToken) return false;
  const session = await UserLoginInfo.findOne({ refreshTokenHash: hashToken(refreshToken), status: "active" });
  if (!session) return false;
  return removeLoginSession(session.sessionId, session.userId);
}

export async function removeLoginSession(sessionId, userId) {
  return withSessionLock(sessionId, async (client) => {
    const session = await UserLoginInfo.findOne({ sessionId, userId });
    await client.del(redisSessionKey(sessionId));
    if (!session) return false;
    await UserLoginInfo.deleteOne({ _id: session._id });
    return true;
  });
}

export async function revokeAllUserSessions(userId, reason = "account-security-change") {
  const activeSessions = await UserLoginInfo.find({ userId, status: "active" });
  for (const session of activeSessions) await revokeSession(session, reason);
  return activeSessions.length;
}

export const isNativeAuthRequest = (req, body = {}) => req.headers.get("x-client-type") === "native" || body.clientType === "native";

export function getRefreshCookieName() { return COOKIE_NAME; }

async function updateUserLoginMetrics(userId, now) {
  const user = await User.findById(userId).select("lastLoginAt lastStreakAt streaks highestStreak");
  if (!user) return;
  const streakBaseline = user.lastStreakAt || user.lastLoginAt;
  const days = streakBaseline ? Math.floor((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - new Date(new Date(streakBaseline).getFullYear(), new Date(streakBaseline).getMonth(), new Date(streakBaseline).getDate())) / 86400000) : null;
  let streak = Number(user.streaks) || 0;
  if (days === null || days > 1) streak = 1;
  else if (days === 1) streak += 1;
  else if (days === 0 && streak === 0) streak = 1;
  user.lastLoginAt = now;
  user.lastStreakAt = now;
  user.streaks = streak;
  user.highestStreak = Math.max(Number(user.highestStreak) || 0, streak);
  await user.save();
}

export function loginResponseBody(session, fields, native = false) {
  return { ...fields, token: session.token, accessToken: session.token, expiresIn: session.expiresIn, ...(native ? { refreshToken: session.refreshToken, deviceId: session.deviceId } : {}) };
}

export async function authenticateRequestToken(token) {
  const payload = verifyAccessToken(token);
  if (!payload) return null;

  const now = new Date();
  const tokenHash = hashToken(token);
  let activeRecord = await UserLoginInfo.findOne({
    sessionId: payload.sessionId,
    userId: payload.userId,
    status: "active",
    expiresAt: { $gt: now },
  }).select("+accessTokenHash");
  if (!activeRecord || sessionDeadline(activeRecord) <= now.getTime()) return null;

  if (activeRecord.accessTokenHash && activeRecord.accessTokenHash !== tokenHash) return null;
  if (!activeRecord.accessTokenHash) {
    activeRecord = await UserLoginInfo.findOneAndUpdate(
      {
        _id: activeRecord._id,
        status: "active",
        expiresAt: { $gt: now },
        $or: [{ accessTokenHash: { $exists: false } }, { accessTokenHash: null }],
      },
      { $set: { accessTokenHash: tokenHash } },
      { new: true }
    ).select("+accessTokenHash");
    if (!activeRecord || activeRecord.accessTokenHash !== tokenHash) return null;
  }

  if (!(await isActiveAuthSession(payload.sessionId, payload.userId))) return null;

  const touchedSession = await UserLoginInfo.findOneAndUpdate(
    {
      _id: activeRecord._id,
      sessionId: payload.sessionId,
      userId: payload.userId,
      accessTokenHash: tokenHash,
      status: "active",
      expiresAt: { $gt: now },
    },
    { $set: { lastActiveAt: now } },
    { new: true }
  );
  if (!touchedSession || !(await isActiveAuthSession(payload.sessionId, payload.userId))) return null;

  const userActivity = await User.updateOne(
    { _id: payload.userId },
    [{ $set: { lastStreakAt: { $ifNull: ["$lastStreakAt", "$lastLoginAt"] }, lastLoginAt: now } }]
  );
  if (!userActivity.matchedCount) return null;

  return payload;
}

export async function resolveAccessTokenForSessionManagement(req) {
  const authorization = req.headers.get("authorization") || "";
  if (!authorization.startsWith("Bearer ")) return null;
  const payload = await authenticateRequestToken(authorization.slice(7).trim());
  if (!payload || !(await User.exists({ _id: payload.userId }))) return null;
  return { userId: String(payload.userId), sessionId: payload.sessionId };
}
