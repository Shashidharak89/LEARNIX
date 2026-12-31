import { notFound } from "next/navigation";
import { canonicalMetadata } from "@/lib/site-metadata";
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

  return <ArticleListing
    title={topic.name}
    description={topic.description}
    articles={getCategoryArticles(category)}
    category={category}
  />;
}
