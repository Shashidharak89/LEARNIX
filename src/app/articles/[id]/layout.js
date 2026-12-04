import { notFound } from "next/navigation";
import { canonicalMetadata } from "@/lib/site-metadata";
import articles from "../articlesData.json";

export async function generateMetadata({ params }) {
  const { id } = await params;
  const article = articles.find((entry) => String(entry.id) === id);
  if (!article) notFound();

  const title = `${article.title} | Learnix`;
  const description = article.description;
  return { ...canonicalMetadata(`/articles/${encodeURIComponent(id)}`, { title, description }), title, description };
}

export default function Layout({ children }) {
  return children;
}
