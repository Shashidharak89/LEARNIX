import { test, after } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

const calls = [];
let role = "user",
  available = true;
const mock = (source) => "data:text/javascript," + encodeURIComponent(source);
global.activityApiFixture = {
  user: () => role && { _id: "a".repeat(24), role },
  enqueue: (_redis, event) => {
    if (!available) throw Error("Unavailable");
    calls.push(event);
    return 1;
  },
  send: () => ({ Items: [] }),
};
const modules = {
  "@/lib/db": "export async function connectDB() {}",
  "@/lib/authUser":
    'export async function resolveAuthenticatedUser(req, options) { const tokenProvided=req.headers.has("authorization"); const user=tokenProvided && globalThis.activityApiFixture.user(); return options ? {tokenProvided,user,tokenInvalid:!user} : user; }',
  "@/lib/redis": "export default {};",
  "@/lib/activity/queue.mjs":
    "export const enqueue = globalThis.activityApiFixture.enqueue;",
  "@/lib/dynamodb":
    "export const docClient = {send:globalThis.activityApiFixture.send};",
  "next/server": "export const NextResponse = Response;",
};
const hook = registerHooks({
  resolve(specifier, context, next) {
    if (modules[specifier])
      return { url: mock(modules[specifier]), shortCircuit: true };
    if (specifier.startsWith("@/"))
      return {
        url: new URL(
          "../../src/" +
            specifier.slice(2) +
            (specifier.endsWith(".mjs") ? "" : ".js"),
          import.meta.url,
        ).href,
        shortCircuit: true,
      };
    return next(specifier, context);
  },
});
after(() => {
  hook.deregister();
  delete global.activityApiFixture;
});
test("activity intake accepts only verified identities and permits silent failure of the separate request", async () => {
  const { POST } = await import("../../src/app/api/user-activities/route.js");
  const req = (token, path = "/") =>
    new global.Request("http://localhost/api/user-activities", {
      method: "POST",
      headers: {
        "x-learnix-page": path,
        ...(token ? { authorization: "Bearer fixture" } : {}),
      },
    });
  process.env.ACTIVITY_TRACKING_ENABLED = "false";
  assert.equal((await POST(req(true))).status, 204);
  process.env.ACTIVITY_TRACKING_ENABLED = "true";
  assert.equal((await POST(req(false))).status, 401);
  assert.equal((await POST(req(true, "/api/poll"))).status, 400);
  role = null;
  assert.equal((await POST(req(true))).status, 401);
  role = "user";
  assert.equal((await POST(req(true))).status, 202);
  role = "superadmin";
  assert.equal((await POST(req(true, "/admin"))).status, 202);
  assert.deepEqual(
    calls.map((e) => e.userRole),
    ["user", "admin"],
  );
  assert.ok(
    calls.every(
      (e) =>
        e.userId === "a".repeat(24) && !JSON.stringify(e).includes("Bearer"),
    ),
  );
  available = false;
  assert.equal((await POST(req(true))).status, 503);
});
test("backend rejects anonymous and regular users for both feed and profile reports", async () => {
  const { GET } =
    await import("../../src/app/api/admin/user-activities/route.js");
  for (const query of ["", "?user=" + "a".repeat(24) + "&summary=1"]) {
    const url = "http://localhost/api/admin/user-activities" + query;
    assert.equal((await GET(new global.Request(url))).status, 401);
    const request = new global.Request(url, {
      headers: { authorization: "Bearer fixture" },
    });
    role = "user";
    assert.equal((await GET(request)).status, 403);
    role = "admin";
    assert.equal((await GET(request)).status, 200);
  }
});
