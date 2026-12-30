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
