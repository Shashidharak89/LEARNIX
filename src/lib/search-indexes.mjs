const textFields = {
  topics: ["topic"], subjects: ["subject"], updates: ["title", "content"],
  smfiles: ["name", "keywords"], smsubjects: ["name", "keywords"], smcourses: ["name", "keywords"],
  qpsubjects: ["name", "keywords"], qpimages: ["keywords"], qpcourses: ["name", "keywords"],
  qpexamtypes: ["name", "keywords"],
  resource_crawl_approvals: ["description", "course", "semester", "examType", "category", "topics"],
  resource_extractions: ["text"],
};

export const searchIndexes = Object.entries(textFields).map(([collection, fields]) => ({
  collection, keys: Object.fromEntries(fields.map((field) => [field, "text"])),
  options: { name: "learnix_search_text", default_language: "none", language_override: "learnixSearchLanguage" },
}));

for (const [collection, fields] of Object.entries({
  topics: ["subjectId"], smfiles: ["sub"], smsubjects: ["course", "sem"],
  qpimages: ["subject", "examtype"], qpsubjects: ["course", "semester"],
})) {
  for (const field of fields) searchIndexes.push({
    collection, keys: { [field]: 1 },
  });
}
