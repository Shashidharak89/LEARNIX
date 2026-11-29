import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { clearRefreshCookie, getRefreshCookieName, revokeLoginSession, revokeLoginSessionByRefreshToken, verifyAccessToken } from "@/lib/authSessions";

export async function POST(req) {
  try {
    await connectDB();
    const body = await req.clone().json().catch(() => ({}));
    const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
    const payload = verifyAccessToken(token);
    if (payload?.sessionId) await revokeLoginSession(payload.sessionId, payload.userId, "logout");
    else await revokeLoginSessionByRefreshToken(body.refreshToken || req.cookies?.get(getRefreshCookieName())?.value, "logout");
    const response = NextResponse.json({ success: true });
    clearRefreshCookie(response);
    return response;
  } catch (error) {
    console.error("POST /api/auth/logout error:", error);
    const response = NextResponse.json({ success: false, error: "Could not securely revoke the session." }, { status: 503 });
    clearRefreshCookie(response);
    return response;
  }
}
