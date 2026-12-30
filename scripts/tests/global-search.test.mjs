import assert from "node:assert/strict";
import { test } from "node:test";
import { parseSearch, rankSearch } from "../../src/lib/global-search-query.mjs";

test("search detects category aliases and bounds keyword and page inputs", () => {
  assert.deepEqual(parseSearch({ q: "Data Structures and Algorithms QP" }), {
    q: "Data Structures and Algorithms QP", type: "question-paper", terms: ["dsa"], page: 1,
  });
  assert.equal(parseSearch({ q: "MERN study materials", type: "article" }).type, "article");
  assert.deepEqual(parseSearch({ q: "mid-semester examination 1", page: "999" }).terms, ["mse", "1"]);
  assert.equal(parseSearch({ page: "999" }).page, 50);
  assert.deepEqual(parseSearch({ q: ["java"], page: ["2"], type: "__proto__" }).terms, []);
});

test("ranking requires keywords, prefers exact titles, deduplicates URLs, and hides OCR", () => {
  const base = { type: "question-paper", sourceType: "resource", subject: "Programming" };
  const rows = [
    { ...base, url: "/resources/one", title: "Algorithms", searchText: "DSA" },
    { ...base, url: "/resources/two", title: "DSA" },
    { ...base, url: "/resources/two", title: "Secondary DSA text" },
    { ...base, url: "/resources/three", title: "Java" },
  ];
  const result = rankSearch(rows, parseSearch({ q: "DSA question paper" }));
  assert.deepEqual(result.map(({ url }) => url), ["/resources/two", "/resources/one"]);
  assert.equal(Object.hasOwn(result[1], "searchText"), false);
  assert.deepEqual(rankSearch(rows, parseSearch({ q: "DSA Java" })), []);
});

test("keyword candidates use text indexes before joins and have no recency cutoff", async () => {
  const { candidatePipeline, inverse, rankCandidates } = await import("../../src/lib/global-search-pipeline.mjs");
  const { searchIndexes } = await import("../../src/lib/search-indexes.mjs");
  const query = parseSearch({ q: "DSA question papers", page: "2" });
  const pipeline = candidatePipeline("topics", query.terms, [inverse("subjects", "topics", "subjectId")]);
  assert.match(pipeline[0].$match.$text.$search, /data structures/);
  assert.equal(pipeline[1].$project._id, 1);
  assert.equal(pipeline[2].$unionWith.pipeline[0].$match.$text.$search, pipeline[0].$match.$text.$search);
  assert.equal(pipeline.some((stage) => stage.$limit || stage.$sort), false);
  assert.ok(searchIndexes.some(({ collection, keys }) => collection === "subjects" && keys.subject === "text"));
  assert.ok(searchIndexes.some(({ collection, keys }) => collection === "topics" && keys.subjectId === 1));
  const ranked = rankCandidates(query, ["$title", "$subject", "$searchText"]);
  assert.equal(ranked.at(-1).$project.searchText, undefined);
  assert.equal(ranked.at(-1).$project.score, 1);
});
