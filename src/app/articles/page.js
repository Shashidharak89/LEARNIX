import { canonicalMetadata } from "@/lib/site-metadata";
import ArticleListing from "./ArticleListing";
import articles from "./articlesData.json";

const title = "Computer Science Articles and Tutorials | Learnix";
const description = "Browse free Learnix tutorials on Java, algorithms, databases, operating systems, networking, web development, machine learning, and placement preparation.";

export const metadata = { title, description, ...canonicalMetadata("/articles", { title, description }) };

export default function ArticlesPage() {
  return <ArticleListing
    title="Articles"
    description="Explore computer science tutorials, practical examples, and stories from the Learnix community."
    articles={articles}
    featured={articles[0]}
  />;
}
