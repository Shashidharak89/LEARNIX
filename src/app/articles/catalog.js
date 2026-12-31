import articles from "./articlesData.json";

export const articleCategories = [
  { id: "java", name: "Java", description: "Learn how Java collections, object equality, and resource management behave through runnable examples." },
  { id: "dsa", name: "DSA", description: "Trace algorithms on small inputs, then use invariants and edge cases to test your reasoning." },
  { id: "dbms", name: "DBMS", description: "Work through SQL joins, index design, and safe updates using concrete database examples." },
  { id: "operating-systems", name: "Operating Systems", description: "Follow runnable jobs through a scheduler and map virtual addresses to pages and frames." },
  { id: "computer-networks", name: "Computer Networks", description: "Trace DNS lookups and see why an application must frame messages sent over TCP." },
  { id: "web-development", name: "Web Development", description: "Build accessible forms, handle overlapping requests, and make grids fit narrow screens." },
  { id: "ai-ml", name: "AI/ML", description: "Evaluate classifiers with a confusion matrix and keep training data separate from evaluation data." },
  { id: "placement-preparation", name: "Placement Preparation", description: "Practice technical interviews and turn project work into defensible résumé bullets." },
];

export const articlePath = (id) => `/articles/${encodeURIComponent(id)}`;
export const categoryPath = (id) => `/articles/category/${id}`;

export const getArticle = (id) => articles.find((article) => article.id === id);
export const getArticleCategory = (id) => articleCategories.find((category) => category.id === id);
export const getCategoryArticles = (id) => articles.filter((article) => article.category === id);
const complementaryCategories = {
  java: "dsa",
  dsa: "placement-preparation",
  dbms: "web-development",
  "operating-systems": "computer-networks",
  "computer-networks": "web-development",
  "web-development": "computer-networks",
  "ai-ml": "dsa",
  "placement-preparation": "dsa",
};

export const getRelatedArticles = (article) => {
  const others = articles.filter(({ id }) => id !== article.id);
  const complementary = complementaryCategories[article.category];
  return [
    ...others.filter(({ category }) => category === article.category),
    ...others.filter(({ category }) => complementary && category === complementary),
    ...others.filter(({ category }) => category !== article.category && category !== complementary),
  ].slice(0, 2);
};

export function formatArticleDate(date, month = "short") {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric", month, year: "numeric", timeZone: "UTC",
  }).format(new Date(date));
}

export function articleReadingTime(article) {
  return article.readTime || `${Math.max(1, Math.ceil(article.content.trim().split(/\s+/).length / 190))} min read`;
}
