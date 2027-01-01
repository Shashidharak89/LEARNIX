export const educationFields = {
  overview: "Resource overview",
  topics: "Topics covered",
  objectives: "Learning objectives",
  prerequisites: "Recommended prerequisites",
  revision: "Revision guidance",
  articleIds: "Related article IDs (one per line)",
  attribution: "Original source or attribution",
};

export function parseResourceEducation(value, articleIds) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Provide educational information as an object.");
  const result = {};
  for (const key of Object.keys(educationFields)) {
    if (!Object.hasOwn(value, key)) continue;
    if (typeof value[key] !== "string" || value[key].length > 2000) {
      throw new Error(`${educationFields[key]} must be text of at most 2,000 characters.`);
    }
    // eslint-disable-next-line no-control-regex -- Strip control characters while preserving line breaks.
    const clean = value[key].replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, "").trim();
    if (!clean) continue;
    if (key === "articleIds") {
      const ids = [...new Set(clean.split(/\s+/))];
      if (ids.length > 8 || ids.some((id) => !articleIds.has(id))) throw new Error("Choose up to eight published Learnix articles.");
      result[key] = ids.join("\n");
    } else {
      result[key] = clean;
    }
  }
  return result;
}

export const ccbdaResourceId = "6b192bc3cb81ff7613c45d6d";
