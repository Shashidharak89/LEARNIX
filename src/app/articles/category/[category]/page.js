import { notFound } from "next/navigation";
import { canonicalMetadata } from "@/lib/site-metadata";
import { siteUrl } from "@/lib/site-url.mjs";
import ArticleListing from "../../ArticleListing";
import { articleCategories, categoryPath, getArticleCategory, getCategoryArticles } from "../../catalog";

export const dynamicParams = false;

export function generateStaticParams() {
  return articleCategories.map(({ id }) => ({ category: id }));
}

export async function generateMetadata({ params }) {
  const { category } = await params;
  const topic = getArticleCategory(category);
  if (!topic) notFound();

  const title = `${topic.name} Articles and Tutorials | Learnix`;
  const { description } = topic;
  return { title, description, ...canonicalMetadata(categoryPath(category), { title, description }) };
}

export default async function CategoryPage({ params }) {
  const { category } = await params;
  const topic = getArticleCategory(category);
  if (!topic) notFound();

  const url = siteUrl(categoryPath(category));
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: siteUrl("/") },
      { "@type": "ListItem", position: 2, name: "Articles", item: siteUrl("/articles") },
      { "@type": "ListItem", position: 3, name: topic.name, item: url },
    ],
  };

  return <>
    <ArticleListing
      title={topic.name}
      description={topic.description}
      articles={getCategoryArticles(category)}
      category={category}
    />
    <script type="application/ld+json" dangerouslySetInnerHTML={{
      __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
    }} />
  </>;
}
