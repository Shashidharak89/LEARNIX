import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import { parseResourceEducation } from "../../src/lib/resource-education.mjs";

const articles = new Set(["3", "java-equals-hashcode"]);

test("resource education accepts only known text fields and omits empty sections", () => {
  assert.deepEqual(parseResourceEducation({
    overview: "  Outline\n\u0000Key terms  ", topics: "  ", downloadlink: "private",
    articleIds: "3\n3 java-equals-hashcode",
  }, articles), { overview: "Outline\nKey terms", articleIds: "3\njava-equals-hashcode" });
  assert.deepEqual(parseResourceEducation({ revision: "" }, articles), {});
});

test("resource education rejects malformed fields, excessive length and unpublished links", () => {
  for (const input of [null, [], { overview: {} }, { revision: "x".repeat(2001) }, { articleIds: "https://example.org" }]) {
    assert.throws(() => parseResourceEducation(input, articles));
  }
});

test("education API limits edits to the owner or an administrator", async () => {
  const ownerId = "owner";
  const topicId = "6b192bc3cb81ff7613c45d6d";
  const writes = [];
  const allowed = (filter) => filter._id === topicId && (!filter.userId || filter.userId === ownerId);
  globalThis.educationTestFixture = {
    account: {
      owner: { _id: ownerId, role: "user" },
      member: { _id: "member", role: "user" },
      admin: { _id: "admin", role: "admin" },
    },
    topic: {
      findOne: (filter) => ({ select: () => ({ lean: async () => allowed(filter) ? { education: { overview: "Member notes" } } : null }) }),
      updateOne: async (filter, update) => {
        if (!allowed(filter)) return { matchedCount: 0 };
        writes.push(update);
        return { matchedCount: 1 };
      },
    },
  };
  const mocks = {
    "next/server": "export const NextResponse = Response;",
    "@/lib/db": "export const connectDB = async () => {};",
    "@/lib/resource-crawler-data.mjs": "export const connectResourceDB = async () => {};",
    "@/lib/authUser": 'export const resolveAuthenticatedUser = async (req) => globalThis.educationTestFixture.account[req.headers.get("authorization").slice(7)];',
    "@/models/Topic": "export default globalThis.educationTestFixture.topic;",
    "@/app/articles/articlesData.json": 'export default [{id:"3"}];',
  };
  const hook = registerHooks({
    resolve(name, context, next) {
      if (name === "@/lib/academic-access") return next(new URL("../../src/lib/academic-access.js", import.meta.url).href, context);
      if (name === "@/lib/resource-education.mjs" || name === "@/lib/resource-policy.mjs") {
        return next(new URL("../../src/lib/" + name.split("/").at(-1), import.meta.url).href, context);
      }
      return mocks[name] ? { url: "data:text/javascript," + encodeURIComponent(mocks[name]), shortCircuit: true } : next(name, context);
    },
  });
  try {
    const { GET, PUT } = await import("../../src/app/api/topic/edit/[topicId]/education/route.js");
    const context = { params: { topicId } };
    const request = (actor, body) => new globalThis.Request("https://example.test", {
      ...(actor && { headers: { authorization: "Bearer " + actor } }),
      ...(body && { method: "PUT", body: JSON.stringify(body) }),
    });
    assert.equal((await GET(request(), context)).status, 401);
    assert.equal((await GET(request("member"), context)).status, 404);
    const owner = await GET(request("owner"), context);
    assert.deepEqual(await owner.json(), { education: { overview: "Member notes" } });
    assert.match(owner.headers.get("cache-control"), /private, no-store/);
    assert.equal((await PUT(request("member", { overview: "Changed" }), context)).status, 404);
    assert.equal((await PUT(request("owner", { overview: "Owner notes" }), context)).status, 200);
    assert.equal((await PUT(request("admin", { articleIds: "3" }), context)).status, 200);
    assert.equal((await PUT(request("admin", { articleIds: "/private" }), context)).status, 400);
    assert.deepEqual(writes, [
      { $set: { education: { overview: "Owner notes" } } },
      { $set: { education: { articleIds: "3" } } },
    ]);
  } finally {
    hook.deregister();
    delete globalThis.educationTestFixture;
  }
});
