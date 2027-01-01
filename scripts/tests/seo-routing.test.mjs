import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("sitemap source is limited to explicit public pages and reviewed article content", async () => {
  const [sitemap, metadata, catalog, articleJson] = await Promise.all([
    read("../../src/app/sitemap.js"),
    read("../../src/lib/site-metadata.js"),
    read("../../src/app/articles/catalog.js"),
    read("../../src/app/articles/articlesData.json"),
  ]);
  const articles = JSON.parse(articleJson);
  assert.equal(articles.length, 23);
  assert.match(sitemap, /articles\.map/);
  assert.match(sitemap, /articleCategories\.map/);
  assert.doesNotMatch(sitemap, /listPublicUpdateUrls|listApprovedResources|search\/browse/);
  assert.match(metadata, /"\/articles"/);
  assert.doesNotMatch(metadata, /"\/public-texts"|"\/feedback"|"\/report-content"|"\/support"/);
  assert.equal((catalog.match(/\{ id: "[a-z-]+", name:/g) || []).length, 8);
});

test("robots allows public crawling and declares the production sitemap", async () => {
  const robots = await read("../../src/app/robots.js");
  assert.match(robots, /Googlebot/);
  assert.match(robots, /Mediapartners-Google/);
  assert.match(robots, /Google-Display-Ads-Bot/);
  assert.match(robots, /https:\/\/www\.learnixweb\.duckdns\.org\/sitemap\.xml/);
  assert.match(robots, /"\/api\/"/);
  assert.match(robots, /"\/admin"/);
});

test("requested public landing pages have unique copy and production canonical helpers", async () => {
  const [home, learn, code, tools, about, url] = await Promise.all([
    read("../../src/app/page.js"),
    read("../../src/app/learn/page.js"),
    read("../../src/app/learnix-code/layout.js"),
    read("../../src/app/tools/layout.js"),
    read("../../src/app/about/layout.js"),
    read("../../src/lib/site-url.mjs"),
  ]);
  for (const [source, title] of [
    [home, "Learnix – Study Materials, Computer Science Tutorials & Learning Tools"],
    [learn, "Computer Science Quizzes & Practice | Learnix"],
    [code, "Coding Practice & Programming Challenges | Learnix Code"],
    [tools, "Temporary File & Text Sharing Tools | Learnix"],
    [about, "About Learnix – Our Mission & Educational Platform"],
  ]) assert.ok(source.includes(title), `Missing required title: ${title}`);
  assert.match(url, /https:\/\/www\.learnixweb\.duckdns\.org/);
});

test("website, article, category, and quiz pages emit structured data", async () => {
  const [root, article, category, quiz] = await Promise.all([
    read("../../src/app/layout.js"),
    read("../../src/app/articles/[id]/page.js"),
    read("../../src/app/articles/category/[category]/page.js"),
    read("../../src/app/learn/quiz/[conceptId]/page.js"),
  ]);
  assert.match(root, /"@type": "WebSite"/);
  assert.match(root, /"@type": "Person"/);
  assert.match(article, /"@type": "Article"/);
  assert.match(article, /"@type": "BreadcrumbList"/);
  assert.match(category, /"@type": "BreadcrumbList"/);
  assert.match(quiz, /"@type": "BreadcrumbList"/);
});
