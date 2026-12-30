import quizData from "./learn/quiz/data/quizdata.json";
import articles from "./articles/articlesData.json";
import { PUBLIC_PAGES } from "@/lib/site-metadata";
import { siteUrl } from "@/lib/site-url.mjs";

import { listApprovedResources } from "@/lib/resource-detail";

export const dynamic = "force-dynamic";

export default async function sitemap() {
  const resources = await listApprovedResources().catch(() => {
    console.warn("Resource sitemap temporarily unavailable");
    return [];
  });
  return [
    ...resources.map(({ id, lastModified }) => ({ url: siteUrl(`/resources/${id}`), lastModified })),
    ...PUBLIC_PAGES.map((page) => ({ url: siteUrl(page) })),
    ...quizData.concepts.filter(({ dataFile }) => dataFile).map(({ id }) => ({ url: siteUrl(`/learn/quiz/${id}`) })),
    ...articles.map(({ id }) => ({ url: siteUrl(`/articles/${encodeURIComponent(id)}`) })),
  ];
}
