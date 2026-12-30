export const supportedResourceAgents = [
  "ChatGPT-User", "OAI-SearchBot", "Claude-User", "Claude-SearchBot", "PerplexityBot", "Perplexity-User",
];
export const maxResourceTextLength = 240000;
export const approvalCollectionName = "resource_crawl_approvals";
export const extractionCollectionName = "resource_extractions";

export const publicApprovalFields = {
  description: 1, modified: 1, course: 1, semester: 1, academicYear: 1, category: 1,
  topics: 1, examType: 1, batch: 1, paperCode: 1,
};

const metadataLimits = {
  course: 120, semester: 60, academicYear: 60, category: 100, examType: 100, batch: 100, paperCode: 80,
};

function reviewedString(value, maxLength) {
  const trimmed = typeof value === "string" ? value.trim() : "";
  return trimmed.length <= maxLength ? trimmed : "";
}

export function reviewedApproval(input) {
  const description = reviewedString(input?.description, 300);
  const text = reviewedString(input?.text, maxResourceTextLength);
  const crawlers = input?.crawlers;
  if (input?.distributionApproved !== true || !description || !Array.isArray(crawlers) ||
      crawlers.length > supportedResourceAgents.length ||
      !crawlers.every((name) => supportedResourceAgents.includes(name)) ||
      (crawlers.length > 0 && !text)) return null;

  return {
    ...Object.fromEntries(Object.entries(metadataLimits).map(([field, limit]) => [field, reviewedString(input[field], limit)])),
    description, text, crawlers: [...new Set(crawlers)],
    topics: Array.isArray(input.topics) ? input.topics.slice(0, 20).map((value) => reviewedString(value, 100)).filter(Boolean) : [],
    published: true,
  };
}

export function resourcePreviewFacts(preview) {
  return [
    ["Subject", preview.subject], ["Course", preview.course], ["Semester", preview.semester],
    ["Academic year", preview.academicYear], ["Category", preview.category], ["Exam type", preview.examType],
    ["Batch", preview.batch], ["Paper code", preview.paperCode], ["Topics", preview.topics?.join(", ")],
  ].filter(([, value]) => value);
}

export function aiResourceEnabled(record) {
  return record?.aiAccessDisabled !== true;
}
