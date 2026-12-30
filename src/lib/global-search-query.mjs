export const categories = {
  resource: "Resources", "study-material": "Study materials", "question-paper": "Question papers",
  update: "Updates", article: "Articles",
};

const intents = {
  "question-paper": /\b(?:question papers?|qp|pyq)\b/g,
  "study-material": /\bstudy materials?\b/g,
  resource: /\bresources?\b/g,
  update: /\bupdates?\b/g,
  article: /\barticles?\b/g,
};

export function normalize(value) {
  return String(value ?? "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()
    .replace(/\bdata structures?(?: and)? algorithms?\b/g, "dsa")
    .replace(/\bartificial intelligence(?: and)? machine learning\b/g, "aiml")
    .replace(/\bmid semester exam(?:ination)?s?\b/g, "mse")
    .replace(/\bsemester end exam(?:ination)?s?\b/g, "see")
    .replace(/\bexaminations?\b/g, "exam")
    .replace(/\b(\d+)(?:st|nd|rd|th)\b/g, "$1");
}

export function parseSearch(params) {
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 120) : "";
  let keyword = normalize(q);
  let inferred = "";
  for (const [type, pattern] of Object.entries(intents)) {
    const stripped = keyword.replace(pattern, " ");
    if (stripped !== keyword && !inferred) inferred = type;
    keyword = stripped;
  }
  const type = typeof params.type === "string" && Object.hasOwn(categories, params.type) ? params.type : inferred;
  const parsedPage = typeof params.page === "string" && /^\d{1,3}$/.test(params.page) ? Number(params.page) : 1;
  const terms = [...new Set(keyword.trim().split(/\s+/).filter(Boolean))].slice(0, 12);
  return { q, type, terms, page: Math.max(1, Math.min(50, parsedPage)) };
}

export function rankSearch(rows, query) {
  const unique = new Map();
  for (const row of rows) {
    if (query.type && query.type !== row.type && query.type !== row.sourceType) continue;
    const title = normalize(row.title);
    const subject = normalize(row.subject);
    const fields = [title, subject, normalize([row.description, row.course, row.semester, row.exam, row.keywords, row.searchText].flat().join(" "))];
    const matchedKeywords = query.terms.filter((term) => fields.some((value) =>
      term.length < 3 ? value.split(" ").includes(term) : value.includes(term)));
    if (matchedKeywords.length !== query.terms.length) continue;
    const phrase = query.terms.join(" ");
    const score = (phrase && title === phrase ? 100 : 0) + (phrase && subject === phrase ? 80 : 0) +
      matchedKeywords.reduce((sum, term) => sum + (title.includes(term) ? 8 : subject.includes(term) ? 5 : 1), 0);
    const publicRow = { ...row };
    delete publicRow.searchText;
    const current = unique.get(row.url);
    if (!current || score > current.score) unique.set(row.url, { ...publicRow, score, matchedKeywords });
  }
  return [...unique.values()].sort((a, b) => b.score - a.score ||
    (Date.parse(b.published) || 0) - (Date.parse(a.published) || 0) || a.url.localeCompare(b.url));
}
