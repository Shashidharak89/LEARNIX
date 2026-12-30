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
