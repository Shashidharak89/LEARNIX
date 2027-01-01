export const idRun = {
  problemId: "longest-consecutive-sequence",
  title: "Longest Unbroken ID Run",
  difficulty: "Medium",
  tags: ["Arrays", "Hash Tables"],
  inputFormat: "An array nums of integer equipment identifiers in arbitrary order.",
  outputFormat: "The number of distinct identifiers in the longest uninterrupted numerical run.",
  constraints: ["0 <= nums.length <= 100000", "-10^9 <= nums[i] <= 10^9"],
  description: `## Problem Statement

A university laboratory records equipment identification numbers. The records arrive in an arbitrary order, and some equipment identifiers may appear more than once.

The laboratory administrator wants to determine the largest group of consecutive identification numbers that are present in the records.

Return the number of distinct identifiers in the longest uninterrupted numerical run. The original ordering of the identifiers does not matter, and repeated identifiers must not increase the result.

If no identifiers are recorded, return 0.

Design a solution with an expected linear running time using a suitable data structure.

### Example 1

Input: nums = [18, 15, 7, 16, 8, 17, 30, 15]

Output: 4

The longest uninterrupted group contains 15, 16, 17 and 18. The repeated value 15 is counted only once.

### Example 2

Input: nums = [9, 7, 8, 9, 11, 12]

Output: 3

The group containing 7, 8 and 9 is longer than the group containing 11 and 12.

### Example 3

Input: nums = [-8, -6, -7, 3, 4]

Output: 3

The consecutive group containing -8, -7 and -6 has three identifiers.

### Example 4

Input: nums = []

Output: 0

There are no identifiers to process.

### Learning Objectives

- Understand how hash sets eliminate duplicate values.
- Recognize the beginning of a consecutive numerical sequence.
- Avoid repeatedly traversing the same sequence.
- Compare sorting-based and hash-based solutions.

### Progressive Hints

1. Which structure lets you check whether an ID exists without scanning the records again?
2. What can you conclude if the predecessor of an ID is missing?
3. Count forward only from those starting IDs.

### Editorial Explanation

Store all distinct identifiers in a hash set. An identifier starts a numerical run only when its immediate predecessor is absent from the set.

Starting from each such identifier, check successive integers until the run ends. Track the largest run encountered.

Because each distinct identifier belongs to exactly one run, unnecessary repeated traversal can be avoided.

Expected time complexity: O(n). Space complexity: O(n).

Sorting and scanning is another option, but comparison sorting takes O(n log n) time. In either approach, a gap ends the current run.

### Common Mistakes and Edge Cases

- Iterate the set of distinct IDs. Repeated starting IDs in the original array can otherwise trigger the same scan repeatedly.
- Start the count at zero so empty input returns zero.
- A nonempty array with only one distinct ID has a longest run of one. Negative IDs follow the same predecessor rule.`,
};

export const idRunSamples = [
  [[18, 15, 7, 16, 8, 17, 30, 15], 4],
  [[9, 7, 8, 9, 11, 12], 3],
  [[-8, -6, -7, 3, 4], 3],
  [[], 0],
].map(([nums, expectedOutput], index) => ({
  testCaseId: `id-run-example-${index + 1}`,
  order: index + 1,
  input: [nums],
  rawInput: `nums = ${JSON.stringify(nums)}`,
  expectedOutput,
  isSample: true,
}));

const uniqueSignal = {
  problemId: "first-non-repeating-character",
  title: "First One-Off Signal",
  inputFormat: "A nonempty string s of lowercase English letters in arrival order.",
  outputFormat: "The zero-based position of the earliest signal that occurs once, or -1 if none does.",
  constraints: ["1 <= s.length <= 100000", "Every character is a lowercase English letter."],
  description: `## Problem Statement

A set of greenhouse sensors sends one-letter signals to a shared recorder. The recorder stores them in arrival order. An operator wants to inspect the earliest signal that never appears again anywhere in the recording. Return its zero-based position. If every signal occurs two or more times, return -1.

### Example 1

Input: s = "rrtqr"

Output: 2

Signal t occurs once and arrived before the only q.

### Example 2

Input: s = "xyyx"

Output: -1

Both signals occur twice.

### Example 3

Input: s = "m"

Output: 0

The only signal qualifies at the first position.

### Learning Objectives

- Separate frequency counting from selection in arrival order.
- Use a fixed-size array for frequencies when the alphabet is limited.

### Progressive Hints

1. Can you tell whether a signal qualifies before reading the full recording?
2. Count occurrences first. Then scan the original recording and stop at the first count of one.

### Editorial Explanation

Allocate 26 counters and count each signal once per occurrence. Scan the recording again from left to right. A counter of one means the current signal is unique in the entire recording. The first such index is the earliest qualifying position; return -1 if the second pass ends without a match.

Time: O(n) for two passes. Extra space: O(1) because the alphabet has exactly 26 letters.

### Common Mistakes and Edge Cases

Returning the alphabetically earliest qualifying signal changes the result. For example, in "zb", the answer is zero even though b comes first alphabetically. Waiting for the entire recording before selecting also avoids mistaking the first occurrence of a repeated signal for a unique one. Check the case where every signal repeats and the case with only one character.`,
};

const signalSamples = [["rrtqr", 2], ["xyyx", -1], ["m", 0]].map(([signal, expectedOutput], index) => ({
  testCaseId: `signal-example-${index + 1}`,
  order: index + 1,
  input: [signal],
  rawInput: `s = ${JSON.stringify(signal)}`,
  expectedOutput,
  isSample: true,
}));

const rewrites = [
  {
    problem: idRun, order: "2", samples: idRunSamples,
    summary: "Use a hash set to find the longest consecutive run of laboratory equipment IDs, with worked examples, hints and complexity analysis.",
    extraCases: [{
      testCaseId: "id-run-repeated-boundary",
      input: [[1000000000, 1000000000]],
      expectedOutput: 1,
      isSample: false,
    }],
  },
  {
    problem: uniqueSignal, order: "26", samples: signalSamples, extraCases: [],
    summary: "Count greenhouse sensor signals and find the earliest one that occurs once. Practice frequency arrays with worked examples and hints.",
  },
];

export function reviewedProblemMetadata(identifier) {
  return rewrites.find(({ problem, order }) => identifier === order || identifier === problem.problemId);
}

export function applyReviewedProblem(problem) {
  const rewrite = rewrites.find((entry) => entry.problem.problemId === problem.problemId);
  return rewrite ? { ...problem, ...rewrite.problem } : problem;
}

export function reviewedTestCases(problem, storedCases) {
  const rewrite = rewrites.find((entry) => entry.problem.problemId === problem.problemId);
  if (!rewrite) return storedCases;
  return [
    ...rewrite.samples,
    ...storedCases.filter((testCase) => testCase.isSample !== true),
    ...rewrite.extraCases,
  ];
}
