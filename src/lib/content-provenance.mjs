export const provenanceStatuses = [
  "original-content",
  "permission-documented",
  "openly-licensed",
  "pending-verification",
  "requires-administrator-action",
];

export const provenanceStatusLabels = {
  "original-content": "Original content",
  "permission-documented": "Permission documented",
  "openly-licensed": "Openly licensed content",
  "pending-verification": "Pending verification",
  "requires-administrator-action": "Requires administrator action",
};

export const provenanceSources = [
  "article",
  "study-material",
  "question-paper",
  "resource",
  "update",
  "coding-problem",
  "quiz-question",
  "external-question-bank",
  "daily-quiz-question",
];

export function normalizeContentReview(input) {
  if (!input || !provenanceStatuses.includes(input.status)) return { error: "Select a valid review status." };
  const fields = {};
  for (const [field, maximum] of [["sourceReference", 1000], ["attribution", 1000], ["rightsBasis", 2000], ["notes", 4000]]) {
    const value = input[field] == null ? "" : String(input[field]).trim();
    if (value.length > maximum) return { error: `${field} must be ${maximum} characters or fewer.` };
    fields[field] = value;
  }
  if (["permission-documented", "openly-licensed"].includes(input.status) && !fields.sourceReference && !fields.rightsBasis) {
    return { error: "Add a permission or licence reference before recording this status." };
  }
  if (input.status === "original-content" && !fields.rightsBasis) {
    return { error: "Record the basis for treating this material as original content." };
  }
  return { review: { ...fields, status: input.status } };
}

export function storageAsset(url, label = "File") {
  if (typeof url !== "string" || !URL.canParse(url)) return null;
  const parsed = new URL(url);
  if (!["https:", "http:"].includes(parsed.protocol) || parsed.username || parsed.password) return null;
  const hostname = parsed.hostname.toLowerCase();
  const provider = hostname === "res.cloudinary.com" ? "Cloudinary"
    : ["raw.githubusercontent.com", "raw.github.com", "github.com"].includes(hostname) ? "GitHub"
      : hostname;
  return {
    label: String(label || "File").slice(0, 200),
    url: parsed.href,
    host: hostname,
    provider,
    directAccess: "External access was not verified; provider URLs may bypass Learnix authentication.",
  };
}
