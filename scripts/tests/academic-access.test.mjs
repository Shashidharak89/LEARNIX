import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import { academicAccessStatus, fromOwnedUpdateFolder, isAcademicFileOrigin } from "../../src/lib/academic-access.mjs";

test("visitors and expired sessions are denied; guest sessions can read but cannot edit or administer", () => {
  const guest = { usn: "guest092025", role: "admin" };
  const member = { usn: "STUDENT", role: "user" };
  assert.equal(academicAccessStatus(null), 401);
  assert.equal(academicAccessStatus(guest), 200);
  assert.equal(academicAccessStatus(guest, { write: true }), 403);
  assert.equal(academicAccessStatus(guest, { admin: true }), 403);
  assert.equal(academicAccessStatus(member, { write: true }), 200);
  assert.equal(academicAccessStatus(member, { admin: true }), 403);
  assert.equal(academicAccessStatus({ ...member, role: "admin" }, { admin: true }), 200);
});

test("academic fetch and update deletion enforce origin and the uploader folder", () => {
  assert.equal(isAcademicFileOrigin("https://res.cloudinary.com/example/image/upload/example.png"), true);
  assert.equal(isAcademicFileOrigin("https://raw.githubusercontent.com/example/notes.pdf"), true);
  assert.equal(isAcademicFileOrigin("https://res.cloudinary.com:444/some-path"), false);
  assert.equal(isAcademicFileOrigin("http://res.cloudinary.com/example"), false);
  assert.equal(isAcademicFileOrigin("https://example.test/"), false);
  assert.equal(fromOwnedUpdateFolder("updates/owner/file.pdf", "owner"), true);
  assert.equal(fromOwnedUpdateFolder("updates/someone-else/file.pdf", "owner"), false);
  assert.equal(fromOwnedUpdateFolder("updates/owner/../name.pdf", "owner"), false);
});

test("route wrapper checks current sessions before handlers and prevents shared caching", async () => {
  const mocks = {
    "@/lib/db": "export const connectDB = async () => {};",
    "@/lib/authUser": `export const resolveAuthenticatedUser = async (req) => {
      const key = req.headers.get("authorization");
      if (key === "Bearer guest") return { usn: "GUEST092025", role: "user" };
      if (key === "Bearer owner") return { usn: "STUDENT", role: "user", _id: "owner" };
      if (key === "Bearer administrator") return { usn: "ADMIN", role: "admin" };
      return null;
    };`,
  };
  const hook = registerHooks({
    resolve(name, context, next) {
      return mocks[name] ? { url: "data:text/javascript," + encodeURIComponent(mocks[name]), shortCircuit: true } : next(name, context);
    },
  });
  try {
    const { protectAcademic } = await import("../../src/lib/academic-access.js");
    const req = (token) => new globalThis.Request("https://example.test/api?level=files", {
      headers: token ? { Authorization: "Bearer " + token } : {},
    });
    let calls = 0;
    const handler = async (_req, _context, user) => {
      calls += 1;
      return Response.json({ owner: user?._id || null }, { headers: { "Cache-Control": "public, max-age=60" } });
    };
    const read = protectAcademic(handler);
    const write = protectAcademic(handler, { write: true });
    const admin = protectAcademic(handler, { admin: true });
    assert.equal((await read(req())).status, 401);
    assert.equal((await read(req("expired"))).status, 401);
    assert.equal((await write(req("guest"))).status, 403);
    assert.equal((await admin(req("owner"))).status, 403);
    assert.equal(calls, 0);
    assert.equal((await read(req("guest"))).status, 200);
    assert.equal((await admin(req("administrator"))).status, 200);
    const owner = await write(req("owner"));
    assert.deepEqual(await owner.json(), { owner: "owner" });
    assert.match(owner.headers.get("cache-control"), /private, no-store/);
    assert.match(owner.headers.get("vary"), /Authorization/i);
  } finally { hook.deregister(); }
});
