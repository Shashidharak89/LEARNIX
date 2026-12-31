import assert from "node:assert/strict";
import test from "node:test";
import { adPlacementForPath, hasAdConsent, resolveAdUnit } from "../../src/lib/adsense-policy.mjs";

test("only exact reviewed routes are eligible", () => {
  assert.equal(adPlacementForPath("/"), "home");
  for (const slug of ["java-equals-hashcode", "dsa-bfs-shortest-path", "dbms-left-join-count"]) {
    assert.equal(adPlacementForPath(`/articles/${slug}`), "article");
  }
  for (const path of ["/articles", "/articles/category/java", "/articles/1",
    "/articles/brand-new-lesson", "/articles/java-equals-hashcode/preview",
    "/resources", "/resources/sample", "/qp/query/sample", "/login/otp/verify",
    "/privacy-policy", "/test/ads", "/admin", "/api/file/download/sample", "/unexpected"]) {
    assert.equal(adPlacementForPath(path), null, path);
  }
});

test("a route needs activation, a dashboard slot and a configured CMP", () => {
  const fixtureSlot = "0".repeat(10);
  const config = { enabled: "true", slotIds: { home: fixtureSlot }, cmpId: "999999" };
  assert.deepEqual(resolveAdUnit("/", config), { slot: fixtureSlot, certifiedCmpId: 999999 });
  assert.equal(resolveAdUnit("/privacy-policy", config), null);
  assert.equal(resolveAdUnit("/articles/java-equals-hashcode", config), null);
  assert.equal(resolveAdUnit("/", { ...config, enabled: undefined }), null);
  assert.equal(resolveAdUnit("/", { ...config, cmpId: undefined }), null);
  assert.equal(resolveAdUnit("/", { ...config, cmpScript: "http://cmp.invalid/" }), null);
});

test("ad consent fails closed for absent, partial, revoked or untrusted signals", () => {
  const allowed = {
    cmpId: 999999, gdprApplies: true, cmpStatus: "loaded",
    eventStatus: "tcloaded", tcString: "fixture",
    vendor: { consents: { 755: true }, legitimateInterests: { 755: true } },
    purpose: {
      consents: { 1: true, 3: true, 4: true },
      legitimateInterests: { 2: true, 7: true, 9: true, 10: true },
    },
  };
  assert.equal(hasAdConsent(allowed, true, 999999), true);
  assert.equal(hasAdConsent(allowed, false, 999999), false);
  assert.equal(hasAdConsent(allowed, true, 999998), false);
  for (const override of [
    { gdprApplies: false }, { eventStatus: "cmpuishown" }, { tcString: "" },
    { vendor: { consents: { 755: false } } },
    { purpose: { consents: { 1: true } } },
    { publisher: { restrictions: { 7: { 755: 0 } } } },
  ]) {
    assert.equal(hasAdConsent({ ...allowed, ...override }, true, 999999), false);
  }
});
