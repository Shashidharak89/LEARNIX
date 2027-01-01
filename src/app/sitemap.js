import quizData from "./learn/quiz/data/quizdata.json";
import articles from "./articles/articlesData.json";
import { articleCategories, articlePath, categoryPath } from "./articles/catalog";
import { PUBLIC_PAGES } from "@/lib/site-metadata";
import { siteUrl } from "@/lib/site-url.mjs";

export const dynamic = "force-dynamic";

export default function sitemap() {
  return [
    ...PUBLIC_PAGES.map((page) => ({ url: siteUrl(page) })),
    ...quizData.concepts.filter(({ dataFile }) => dataFile).map(({ id }) => ({ url: siteUrl(`/learn/quiz/${id}`) })),
    ...articleCategories.map(({ id }) => ({ url: siteUrl(categoryPath(id)) })),
    ...articles.map(({ id, updatedDate }) => ({
      url: siteUrl(articlePath(id)),
      ...(updatedDate && { lastModified: updatedDate }),
    })),
  ];
}
