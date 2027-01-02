import test from "node:test";
import assert from "node:assert/strict";
import { normalizeContentReview, provenanceStatuses, storageAsset } from "../../src/lib/content-provenance.mjs";
import { readFile } from "node:fs/promises";

test("provenance labels cover the required review classes without defaulting content to approved", async () => {
  assert.deepEqual(provenanceStatuses, [
    "original-content", "permission-documented", "openly-licensed", "pending-verification", "requires-administrator-action",
  ]);
  const helper = await readFile(new URL("../../src/app/api/admin/content-provenance/route.js", import.meta.url), "utf8");
  assert.match(helper, /reviewStatus: stale \? "pending-verification" : review\?\.status \|\| "pending-verification"/);
});

test("review statuses require an evidence note where an administrator makes an affirmative claim", () => {
  assert.match(normalizeContentReview({ status: "permission-documented" }).error, /reference/);
  assert.match(normalizeContentReview({ status: "openly-licensed" }).error, /reference/);
  assert.match(normalizeContentReview({ status: "original-content" }).error, /basis/);
  assert.equal(normalizeContentReview({ status: "pending-verification" }).review.status, "pending-verification");
  assert.equal(normalizeContentReview({ status: "permission-documented", sourceReference: "https://example.test/permission" }).review.status, "permission-documented");
});

test("external assets are classified without claiming that provider ACLs were verified", () => {
  const asset = storageAsset("https://res.cloudinary.com/sample/raw/upload/file.pdf", "Document");
  assert.equal(asset.provider, "Cloudinary");
  assert.match(asset.directAccess, /not verified/);
  assert.equal(storageAsset("javascript:alert(1)"), null);
  assert.equal(storageAsset("https://user:pass@example.test/file"), null);
});

test("both inventory routes verify administrator authorization", async () => {
  const route = await readFile(new URL("../../src/app/api/admin/content-provenance/route.js", import.meta.url), "utf8");
  const page = await readFile(new URL("../../src/app/admin/content-provenance/page.js", import.meta.url), "utf8");
  assert.equal((route.match(/verifyAdminOrSuperAdmin\(request\)/g) || []).length, 2);
  assert.match(page, /<AdminGuard>/);
});
