import quizData from "./learn/quiz/data/quizdata.json";
import articles from "./articles/articlesData.json";
import { articleCategories, articlePath, categoryPath } from "./articles/catalog";
import { PUBLIC_PAGES } from "@/lib/site-metadata";
import { siteUrl } from "@/lib/site-url.mjs";

import { listPublicUpdateUrls } from "@/lib/global-search";
import { listApprovedResources } from "@/lib/resource-detail";

export const dynamic = "force-dynamic";

export default async function sitemap() {
  const [resources, updates] = await Promise.all([listApprovedResources().catch(() => {
    console.warn("Resource sitemap temporarily unavailable");
    return [];
  }), listPublicUpdateUrls().catch(() => [])]);
  return [
    ...updates,
    ...["resource", "study-material", "question-paper", "update", "article"].map((type) => ({ url: siteUrl(`/search/browse/${type}`) })),
    ...resources.map(({ id, lastModified }) => ({ url: siteUrl(`/resources/${id}`), lastModified })),
    ...PUBLIC_PAGES.map((page) => ({ url: siteUrl(page) })),
    ...quizData.concepts.filter(({ dataFile }) => dataFile).map(({ id }) => ({ url: siteUrl(`/learn/quiz/${id}`) })),
    ...articleCategories.map(({ id }) => ({ url: siteUrl(categoryPath(id)) })),
    ...articles.map(({ id, updatedDate }) => ({
      url: siteUrl(articlePath(id)),
      ...(updatedDate && { lastModified: updatedDate }),
    })),
  ];
}
