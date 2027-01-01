import assert from "node:assert/strict";
import { test } from "node:test";
import { applyReviewedProblem, idRun, reviewedTestCases } from "../../src/lib/coding-reviewed.mjs";
import { publicCodingResult } from "../../src/lib/coding-test-results.mjs";

function sortedRunLength(nums) {
  let previous;
  let longest = 0;
  let length = 0;
  for (const current of [...new Set(nums)].sort((a, b) => a - b)) {
    length = current === previous + 1 ? length + 1 : 1;
    longest = Math.max(longest, length);
    previous = current;
  }
  return longest;
}

test("the rewrite preserves the function contract and replaces only the public fixtures", () => {
  const original = { problemId: idRun.problemId, functionName: "longestConsecutive", slug: idRun.problemId };
  const rewritten = applyReviewedProblem(original);
  assert.equal(rewritten.functionName, original.functionName);
  assert.equal(rewritten.slug, original.slug);
  const oldHidden = { testCaseId: "existing-private-fixture", isSample: false };
  const cases = reviewedTestCases(original, [oldHidden, { isSample: true }]);
  assert.ok(cases.includes(oldHidden));
  assert.equal(cases.filter((entry) => entry.isSample).length, 4);
  for (const sample of cases.filter((entry) => entry !== oldHidden)) {
    assert.equal(sortedRunLength(sample.input[0]), sample.expectedOutput);
  }
});

test("failed hidden cases redact fixture data and runner errors", () => {
  const publicResult = publicCodingResult({
    testCaseId: "private", order: 2, isSample: false, passed: false,
    runtimeMs: 5, input: [1], expectedOutput: 1, output: 0, error: "private details",
  });
  assert.deepEqual(publicResult, {
    testCaseId: "private", order: 2, isSample: false, passed: false, runtimeMs: 5,
  });
});
