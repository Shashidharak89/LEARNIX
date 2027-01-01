export function publicCodingResult(result) {
  if (result.isSample === true) return result;
  return {
    testCaseId: result.testCaseId,
    order: result.order,
    isSample: false,
    passed: result.passed,
    runtimeMs: result.runtimeMs,
  };
}
