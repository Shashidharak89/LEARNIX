/* global Request */
import assert from "node:assert/strict";
import { test } from "node:test";
import { registerHooks } from "node:module";
import { crawlerContext, parseRanges, verifyCrawler } from "../../src/lib/resource-crawlers.mjs";
import { isPublishedResource, resourceRevision } from "../../src/lib/resource-policy.mjs";

test("provider lists support IPv4 and IPv6 and reject malformed or overly broad ranges", () => {
  const ranges = parseRanges({ prefixes: [{ ipv4Prefix: "192.0.2.0/24" }, { ipv6Prefix: "2001:db8::/48" }] });
  assert.equal(ranges.check("192.0.2.5", "ipv4"), true);
  assert.equal(ranges.check("2001:db8::10", "ipv6"), true);
  assert.equal(ranges.check("2001:db9::10", "ipv6"), false);
  for (const prefix of ["::/0", "192.0.2.1/33", "192.0.2.1", "192.0.2.1/24/1"]) {
    assert.throws(() => parseRanges({ prefixes: [{ ipv4Prefix: prefix }] }));
  }
});

test("crawler verification requires the matching official IP list and never uses forwarded headers", async (t) => {
  const requested = [];
  t.mock.method(globalThis, "fetch", async (url) => {
    requested.push(url);
    if (url.endsWith("perplexity-user.json")) return new Response("", { status: 503 });
    return Response.json({ prefixes: [{ ipv4Prefix: "192.0.2.0/24" }, { ipv6Prefix: "2001:db8::/48" }] });
  });
  assert.equal(await verifyCrawler("botOAI-SearchBot/1.0", "192.0.2.1"), null);
  assert.equal(await verifyCrawler("OAI-SearchBot/1.0 GPTBot/1.0", "192.0.2.1"), null);
  assert.equal(await verifyCrawler("Googlebot/2.1", "127.0.0.1"), null);
  const [search, spoof] = await Promise.all([
    verifyCrawler("Mozilla/5.0 (compatible; OAI-SearchBot/1.4)", "::ffff:192.0.2.1"),
    verifyCrawler("OAI-SearchBot/1.4", "127.0.0.1"),
  ]);
  assert.equal(search, "OAI-SearchBot");
  assert.equal(spoof, null);
  assert.equal(requested.filter((url) => url.endsWith("/searchbot.json")).length, 1);
  assert.equal(await verifyCrawler("ChatGPT-User/1.0", "192.0.2.1"), "ChatGPT-User");
  assert.equal(await verifyCrawler("ChatGPT-User/1.0", "127.0.0.1"), null);
  assert.equal(await verifyCrawler("Perplexity-User/1.0", "192.0.2.1"), null);
  assert.equal(await verifyCrawler("Claude-SearchBot/1.0", "2001:db8::10"), "Claude-SearchBot");
  assert.equal(await verifyCrawler("ClaudeBot/1.0 Claude-SearchBot/1.0", "2001:db8::10"), null);
});

test("concurrent requests keep verified identities isolated", async () => {
  await Promise.all([
    crawlerContext.run("OAI-SearchBot", async () => {
      await Promise.resolve();
      assert.equal(crawlerContext.getStore(), "OAI-SearchBot");
    }),
    crawlerContext.run(null, async () => {
      await Promise.resolve();
      assert.equal(crawlerContext.getStore(), null);
    }),
  ]);
  assert.equal(crawlerContext.getStore(), undefined);
});

test("resource approvals bind to current document, ownership and subject revision", () => {
  const topic = { _id: "topic", userId: "owner", content: "lesson", images: ["first"], downloadlink: "old" };
  const subject = { _id: "subject", userId: "owner", subject: "Physics" };
  const approved = resourceRevision(topic, subject);
  assert.equal(resourceRevision({ ...topic }, subject), approved);
  for (const patch of [{ content: "new" }, { userId: "other" }, { images: ["second"] }, { downloadlink: "new" }]) {
    assert.notEqual(resourceRevision({ ...topic, ...patch }, subject), approved);
  }
  assert.notEqual(resourceRevision(topic, { ...subject, subject: "Math" }), approved);
  assert.equal(isPublishedResource({ visibility: "private" }), false);
  assert.equal(isPublishedResource({ visibility: "unlisted" }), false);
  assert.equal(isPublishedResource({ visibility: "invalid" }), false);
  assert.equal(isPublishedResource({}), true);
});

test("resource API requires Bearer auth, preserves status and disables caching", async () => {
  const fixture = {
    lastAccess: null,
    status: 200,
    connectResourceDB: async () => {},
    resolveAuthenticatedUser: async (req) => req.headers.get("authorization") === "Bearer valid" ? { _id: "viewer" } : null,
    loadResource: async (id) => id === "missing" ? null : { id },
    presentMemberResource: async (resource, caller, options) => {
      fixture.lastAccess = { resource, caller, options };
      return { status: fixture.status, data: { topic: { content: "private test text" } } };
    },
  };
  globalThis.learnixResourceFixture = fixture;
  const modules = {
    "next/server": "export const NextResponse = Response;",
    "@/lib/authUser": "export const { resolveAuthenticatedUser } = globalThis.learnixResourceFixture;",
    "@/lib/resource-detail": "export const { connectResourceDB, loadResource, presentMemberResource } = globalThis.learnixResourceFixture;",
    "@/lib/resource-policy.mjs": 'export const noResourceCache = "private, no-store";',
  };
  const hook = registerHooks({
    resolve(specifier, context, next) {
      if (!modules[specifier]) return next(specifier, context);
      return { url: "data:text/javascript," + encodeURIComponent(modules[specifier]), shortCircuit: true };
    },
  });
  try {
    const { GET } = await import("../../src/app/api/work/getbytopicid/[id]/route.js");
    const request = (headers, id = "public") => GET(new Request("https://example.test", { headers }), { params: { id } });
    const spoofed = await crawlerContext.run("OAI-SearchBot", () => request({
      "User-Agent": "OAI-SearchBot/1.0", "X-Forwarded-For": "192.0.2.1", "X-Learnix-Crawler": "OAI-SearchBot",
    }));
    assert.equal(spoofed.status, 401);
    assert.equal(fixture.lastAccess, null);
    const expired = await request({ Authorization: "Bearer expired" });
    assert.equal(expired.status, 401);
    const credentials = { Authorization: "Bearer valid" };
    const member = await request(credentials);
    assert.equal(member.status, 200);
    assert.match(member.headers.get("Cache-Control"), /private, no-store/);
    assert.equal((await member.json()).topic.content, "private test text");
    assert.equal(fixture.lastAccess.options.countView, true);
    assert.equal((await request(credentials, "missing")).status, 404);
    fixture.status = 403;
    assert.equal((await request(credentials)).status, 403);
  } finally {
    hook.deregister();
    delete globalThis.learnixResourceFixture;
  }
});

test("existing NGINX ingress uses a single authenticated client IP and strips internal headers", async () => {
  const { createCrawlerIngress } = await import("../../src/lib/resource-ingress.mjs");
  const secret = "z".repeat(43);
  const viaNginx = createCrawlerIngress("nginx", "127.0.0.1", secret);
  const viaDirect = createCrawlerIngress("direct", "0.0.0.0");
  const req = (peer, address, token) => ({
    socket: { remoteAddress: peer },
    headers: { "x-learnix-client-ip": address, "x-learnix-proxy-token": token, "x-forwarded-for": "203.0.113.2" },
  });
  const trusted = req("::ffff:127.0.0.1", "2001:db8::123", secret);
  trusted.rawHeaders = ["X-Learnix-Client-IP", "2001:db8::123", "X-Learnix-Proxy-Token", secret, "Host", "example.test"];
  assert.equal(viaNginx(trusted), "2001:db8::123");
  assert.deepEqual(trusted.rawHeaders, ["Host", "example.test"]);
  assert.deepEqual(trusted.headers, { "x-forwarded-for": "203.0.113.2" });
  assert.equal(viaNginx(req("192.0.2.1", "192.0.2.2", secret)), null);
  assert.equal(viaNginx(req("127.0.0.1", "192.0.2.2", undefined)), null);
  assert.equal(viaNginx(req("127.0.0.1", "192.0.2.2, 192.0.2.1", secret)), null);
  assert.equal(viaDirect(req("127.0.0.1", "192.0.2.2", secret)), "127.0.0.1");
  assert.throws(() => createCrawlerIngress("nginx", "0.0.0.0", secret));
});

test("reviews require rights and text, reject training and keep private text out of public metadata", async () => {
  const { reviewedApproval, resourcePreviewFacts, publicApprovalFields } = await import("../../src/lib/resource-approval.mjs");
  const draft = { description: "Public preview", text: "Reviewed document", crawlers: ["ChatGPT-User", "OAI-SearchBot"], distributionApproved: true };
  assert.equal(reviewedApproval({ ...draft, distributionApproved: false }), null);
  assert.equal(reviewedApproval({ ...draft, text: "" }), null);
  assert.equal(reviewedApproval({ ...draft, crawlers: ["GPTBot"] }), null);
  const approval = reviewedApproval({ ...draft, semester: "4", examType: "Midterm", batch: "2026", paperCode: "PHY-4" });
  assert.deepEqual(approval.crawlers, draft.crawlers);
  assert.deepEqual(resourcePreviewFacts({ ...approval, subject: "Physics" }), [
    ["Subject", "Physics"], ["Semester", "4"], ["Exam type", "Midterm"], ["Batch", "2026"], ["Paper code", "PHY-4"],
  ]);
  assert.equal(publicApprovalFields.text, undefined);
  assert.equal(publicApprovalFields.crawlers, undefined);
});

test("public resources are AI eligible by default and can be disabled per resource", async () => {
  const { aiResourceEnabled, supportedResourceAgents } = await import("../../src/lib/resource-approval.mjs");
  assert.equal(aiResourceEnabled(null), true);
  assert.equal(aiResourceEnabled({ published: false }), true);
  assert.equal(aiResourceEnabled({ aiAccessDisabled: false }), true);
  assert.equal(aiResourceEnabled({ aiAccessDisabled: true }), false);
  assert.deepEqual(supportedResourceAgents.slice(0, 2), ["ChatGPT-User", "OAI-SearchBot"]);
  assert.equal(supportedResourceAgents.includes("GPTBot"), false);
});

test("resource-scoped media requires a verified crawler context and returns no-store bytes", async (t) => {
  const id = "6b224b8ed8e7f18f4fe92da9";
  const fixture = {
    loadCrawlerMedia: async (resourceId, crawler, asset) =>
      resourceId === id && crawler === "ChatGPT-User" && asset === "image-0"
        ? { source: "https://res.cloudinary.com/example/image/upload/page.jpg", kind: "image", index: 0 }
        : null,
  };
  globalThis.learnixMediaFixture = fixture;
  globalThis.learnixMediaCrawlerContext = crawlerContext;
  const modules = {
    "next/server": "export const NextResponse = Response;",
    "@/lib/resource-crawlers.mjs": "export const crawlerContext = globalThis.learnixMediaCrawlerContext;",
    "@/lib/resource-detail": "export const { loadCrawlerMedia } = globalThis.learnixMediaFixture;",
    "@/lib/resource-policy.mjs": 'export const noResourceCache = "private, no-store, max-age=0"; export const resourceIdPattern = /^[a-f\\d]{24}$/i;',
  };
  const hook = registerHooks({
    resolve(specifier, context, next) {
      if (!modules[specifier]) return next(specifier, context);
      return { url: "data:text/javascript," + encodeURIComponent(modules[specifier]), shortCircuit: true };
    },
  });
  const originalFetch = globalThis.fetch;
  try {
    t.mock.method(globalThis, "fetch", async () => new Response(Buffer.from("89504e470d0a1a0a", "hex"), {
      headers: { "Content-Type": "image/png", "Content-Length": "8" },
    }));
    const { GET } = await import("../../src/app/resources/[id]/media/[asset]/route.js");
    const context = { params: { id, asset: "image-0" } };
    const anonymous = await GET(new Request(`https://example.test/resources/${id}/media/image-0`, {
      headers: { "User-Agent": "ChatGPT-User/1.0", "X-Forwarded-For": "192.0.2.1" },
    }), context);
    assert.equal(anonymous.status, 404);
    const verified = await crawlerContext.run("ChatGPT-User", () => GET(new Request(`https://example.test/resources/${id}/media/image-0`), context));
    assert.equal(verified.status, 200);
    assert.equal(verified.headers.get("Content-Type"), "image/png");
    assert.match(verified.headers.get("Cache-Control"), /no-store/);
    assert.equal((await verified.arrayBuffer()).byteLength, 8);
  } finally {
    hook.deregister();
    delete globalThis.learnixMediaFixture;
    delete globalThis.learnixMediaCrawlerContext;
    globalThis.fetch = originalFetch;
  }
});

test("Google web sign-in sets the scoped SSR cookie and Android keeps native refresh credentials", async () => {
  const jwt = (await import("jsonwebtoken")).default;
  const secret = "test-only-session-signing-secret";
  const originalClientId = process.env.CLIENT_ID;
  const originalSecret = process.env.SECRET_KEY;
  process.env.CLIENT_ID = "fixture-client";
  process.env.SECRET_KEY = secret;
  const user = {
    _id: "a".repeat(24), email: "fixture@example.test", name: "Fixture", usn: "FIXTURE",
    role: "user", plan: "basic", save: async () => {},
  };
  const query = (value) => ({
    select: () => query(value), lean: () => query(value), sort: () => query(value),
    then: (resolve) => Promise.resolve(value).then(resolve),
  });
  const googleCalls = [];
  globalThis.learnixGoogleFixture = {
    userModel: {
      findOne: async ({ email }) => email === user.email ? user : null,
      findById: () => query(user),
    },
    sessionModel: {
      updateMany: async () => {},
      find: () => query([]),
      create: async (record) => record,
    },
    redis: {
      status: "ready",
      set: async () => "OK",
      eval: async () => 1,
    },
    verifyIdToken: async (input) => {
      googleCalls.push(input.audience);
      assert.ok([input.audience].flat().includes("fixture-client"));
      return { getPayload: () => ({ email: user.email, email_verified: true }) };
    },
  };
  const modules = {
    "google-auth-library": "export class OAuth2Client { verifyIdToken(input) { return globalThis.learnixGoogleFixture.verifyIdToken(input); } }",
    "@/models/User": "export default globalThis.learnixGoogleFixture.userModel;",
    "@/models/UserLoginInfo": "export default globalThis.learnixGoogleFixture.sessionModel;",
    "@/lib/redis": "export default globalThis.learnixGoogleFixture.redis;",
    "@/lib/db": "export async function connectDB() {}",
    "@/lib/activity/record.mjs": "export async function recordUserActivity() {}",
    "@/lib/firebaseAdmin": "export function getFirebaseAdminApp() { throw new Error('Unexpected Firebase request'); }",
  };
  const hook = registerHooks({
    resolve(specifier, context, next) {
      if (modules[specifier]) {
        return { url: "data:text/javascript," + encodeURIComponent(modules[specifier]), shortCircuit: true };
      }
      if (specifier === "@/lib/authSessions") return next(new URL("../../src/lib/authSessions.js", import.meta.url).href, context);
      if (specifier === "next/server") return next("next/server.js", context);
      return next(specifier, context);
    },
  });
  try {
    const web = await import("../../src/app/api/auth/google-login/route.js");
    const android = await import("../../src/app/api/auth/app-google/route.js");
    const signIn = (path, credential, native = false) => new Request(`https://example.test/api/auth/${path}`, {
      method: "POST", body: JSON.stringify({ credential }),
      headers: { "Content-Type": "application/json", ...(native ? { "X-Client-Type": "native" } : {}) },
    });
    const webResponse = await web.POST(signIn("google-login", "web-credential"));
    assert.equal(webResponse.status, 200);
    const webBody = await webResponse.json();
    assert.equal(jwt.verify(webBody.accessToken, secret).userId, user._id);
    assert.equal(webBody.refreshToken, undefined);
    assert.ok(webResponse.headers.getSetCookie().some((cookie) =>
      cookie.startsWith("learnix_resource_access=") && /Path=\/resources/.test(cookie) && /HttpOnly/.test(cookie),
    ));

    const androidCredential = jwt.sign({ iss: "https://accounts.google.com", aud: "fixture-client", email: user.email }, secret);
    const androidResponse = await android.POST(signIn("app-google", androidCredential, true));
    assert.equal(androidResponse.status, 200);
    const androidBody = await androidResponse.json();
    assert.equal(jwt.verify(androidBody.accessToken, secret).userId, user._id);
    assert.ok(androidBody.refreshToken);
    assert.ok(androidBody.deviceId);
    assert.equal(googleCalls.length, 2);
  } finally {
    hook.deregister();
    delete globalThis.learnixGoogleFixture;
    if (originalClientId === undefined) delete process.env.CLIENT_ID;
    else process.env.CLIENT_ID = originalClientId;
    if (originalSecret === undefined) delete process.env.SECRET_KEY;
    else process.env.SECRET_KEY = originalSecret;
  }
});

test("the public listing preview is limited to the first two usable HTTPS images", async () => {
  const { publicResourceImages } = await import("../../src/lib/resource-policy.mjs");
  assert.deepEqual(publicResourceImages([
    "", "javascript:alert(1)", "http://example.test/insecure.jpg",
    "https://token@example.test/private.jpg", " https://example.test/one.jpg ",
    "https://example.test/two.jpg", "https://example.test/three.jpg",
  ]), ["https://example.test/one.jpg", "https://example.test/two.jpg"]);
  assert.deepEqual(publicResourceImages(undefined), []);
});

test("the production bootstrap loads the bind, port and proxy secret before Next prepares", async () => {
  const { mkdtemp, writeFile, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { loadWebServerConfig } = await import("../web-server-config.mjs");
  const directory = await mkdtemp(join(tmpdir(), "learnix-startup-fixture-"));
  const originalEnv = { ...process.env };
  const secret = "s".repeat(64);
  try {
    for (const name of ["HOSTNAME_BIND", "PORT", "RESOURCE_CRAWLER_INGRESS", "RESOURCE_CRAWLER_PROXY_SECRET"]) {
      delete process.env[name];
    }
    await writeFile(join(directory, ".env.production"), [
      "HOSTNAME_BIND=127.0.0.1", "PORT=3456", "RESOURCE_CRAWLER_INGRESS=nginx",
      `RESOURCE_CRAWLER_PROXY_SECRET=${secret}`,
    ].join("\n"));
    const { hostname, port, crawlerClientIp } = loadWebServerConfig(directory);
    assert.equal(hostname, "127.0.0.1");
    assert.equal(port, 3456);
    assert.equal(crawlerClientIp({ socket: { remoteAddress: "127.0.0.1" }, headers: {
      "x-learnix-client-ip": "192.0.2.20", "x-learnix-proxy-token": secret,
    } }), "192.0.2.20");
  } finally {
    for (const name of Object.keys(process.env)) {
      if (!(name in originalEnv)) delete process.env[name];
    }
    Object.assign(process.env, originalEnv);
    await rm(directory, { recursive: true, force: true });
  }
});
