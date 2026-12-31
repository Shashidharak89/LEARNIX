import assert from "node:assert/strict";
import test from "node:test";
import { parseContentReport, reportHref, reportTarget } from "../../src/lib/content-report.mjs";
import { newContentUrls, parseUploadRights } from "../../src/lib/upload-rights.mjs";

const origin = "https://learnix.example";
const report = {
  name: "Example Reporter", email: "REPORTER@example.org",
  contentUrl: origin + "/materials/share?file=example",
  reason: "Copyright infringement", description: "The original source is linked below.",
  referenceUrl: "https://example.org/work", confirmed: true,
};

test("validates public reports without account details and preserves content selectors", () => {
  const result = parseContentReport(report, [origin]);
  assert.equal(result.data.email, "reporter@example.org");
  assert.equal(result.data.contentUrl, report.contentUrl);
  assert.equal(result.data.confirmed, true);
  assert.equal(new URL(reportHref("/materials/share?file=example"), origin).searchParams.get("url"), "/materials/share?file=example");
});

test("rejects incomplete reports, scam URL schemes and honeypot submissions", () => {
  for (const change of [
    { name: " " }, { email: "x" }, { description: "" }, { reason: "invalid" },
    { confirmed: "true" }, { website: "bot" }, { contentUrl: "https://evil.example/resource" },
    { contentUrl: "https://user@learnix.example/resource" }, { referenceUrl: "javascript:alert(1)" },
  ]) assert.ok(parseContentReport({ ...report, ...change }, [origin]).error);
});

test("only exact database resource and update links support direct restriction", () => {
  const id = "0123456789abcdef01234567";
  assert.deepEqual(reportTarget(`${origin}/resources/${id}`), { section: "resources", id });
  assert.deepEqual(reportTarget(`${origin}/updates/${id}`), { section: "updates", id });
  assert.equal(reportTarget(`${origin}/resources/${id}/media/file`), null);
  assert.equal(reportTarget(report.contentUrl), null);
});

test("public and unlisted uploads require explicit declarations without crediting historical content", () => {
  for (const visibility of [undefined, "public", "unlisted"]) {
    assert.ok(parseUploadRights(undefined, visibility).error);
    assert.ok(parseUploadRights({ confirmed: "true" }, visibility).error);
  }
  assert.equal(parseUploadRights(undefined, "private").declaration, undefined);
  const { declaration } = parseUploadRights({ confirmed: true, basis: "open-license", source: " Source " }, "public");
  assert.equal(declaration.source, "Source");
  assert.equal(declaration.basis, "open-license");
  assert.ok(!("verified" in declaration));
  assert.deepEqual(newContentUrls([{ url: "old" }, { url: "new" }, "new"], ["old"]), ["new"]);
});
