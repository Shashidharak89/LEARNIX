import ReportContentMenu from "@/app/components/ReportContentMenu";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FaArrowLeft, FaCalendarAlt, FaClock, FaUser } from "react-icons/fa";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { canonicalMetadata } from "@/lib/site-metadata";
import { siteUrl } from "@/lib/site-url.mjs";
import AdPlacement from "../../components/ads/AdPlacement";
import { Navbar } from "../../components/Navbar";
import ImageContainer from "../../components/ImageContainer";
import ArticleShareButton from "../ArticleShareButton";
import articles from "../articlesData.json";
import {
  articlePath, articleReadingTime, categoryPath, formatArticleDate,
  getArticle, getArticleCategory, getRelatedArticles,
} from "../catalog";
import "../styles/ArticleDetail.css";

export const dynamicParams = false;

export function generateStaticParams() {
  return articles.map(({ id }) => ({ id }));
}

export async function generateMetadata({ params }) {
  const { id } = await params;
  const article = getArticle(id);
  if (!article) notFound();

  const title = `${article.title} | Learnix`;
  const { description } = article;
  const metadata = canonicalMetadata(articlePath(id), { title, description });
  return {
    ...metadata, title, description,
    authors: [{ name: article.author, url: siteUrl("/about") }],
    twitter: { card: "summary_large_image", title, description, images: [siteUrl(article.image)] },
    openGraph: {
      ...metadata.openGraph, type: "article", images: [siteUrl(article.image)],
      publishedTime: article.date, modifiedTime: article.updatedDate, authors: [siteUrl("/about")],
    },
  };
}

export default async function ArticleDetailPage({ params }) {
  const { id } = await params;
  const article = getArticle(id);
  if (!article) notFound();

  const category = getArticleCategory(article.category);
  const url = siteUrl(articlePath(id));
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: article.title,
    description: article.description,
    image: [siteUrl(article.image)],
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    datePublished: article.date,
    ...(article.updatedDate && { dateModified: article.updatedDate }),
    author: { "@type": "Organization", name: article.author, url: siteUrl("/about") },
    publisher: { "@type": "Organization", name: "Learnix", url: siteUrl("/") },
    inLanguage: "en",
    ...(category && { articleSection: category.name }),
    isAccessibleForFree: true,
    breadcrumb: {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: siteUrl("/") },
        { "@type": "ListItem", position: 2, name: "Articles", item: siteUrl("/articles") },
        ...(category ? [{ "@type": "ListItem", position: 3, name: category.name, item: siteUrl(categoryPath(category.id)) }] : []),
        { "@type": "ListItem", position: category ? 4 : 3, name: article.title, item: url },
      ],
    },
  };

  return (
    <div className="article-page">
      <Navbar />
      <main className="article-main">
        <div className="article-container">
          <Link href="/articles" className="back-link">
            <FaArrowLeft className="back-icon" aria-hidden="true" /> Back to Articles
          </Link>

          <article>
            <header className="article-header">
              <div className="article-meta-bar">
                {category && <Link className="meta-item" href={categoryPath(category.id)}>{category.name}</Link>}
                <span className="meta-item">
                  <FaCalendarAlt className="meta-icon" aria-hidden="true" />
                  <time dateTime={article.date}>{formatArticleDate(article.date, "long")}</time>
                </span>
                {article.updatedDate && (
                  <span className="meta-item">
                    Updated <time dateTime={article.updatedDate}>{formatArticleDate(article.updatedDate, "long")}</time>
                  </span>
                )}
                <span className="meta-item"><FaClock className="meta-icon" aria-hidden="true" />{articleReadingTime(article)}</span>
                <Link href="/about" className="meta-item"><FaUser className="meta-icon" aria-hidden="true" />{article.author}</Link>
              </div>
              <h1 className="article-title">{article.title}</h1>
              <p className="article-description">{article.description}</p>
            </header>

            <div className={article.category ? "article-image-container article-illustration" : "article-image-container"}>
              <ImageContainer imageUrl={article.image} altText="" />
            </div>
            <div className="article-content">
              {article.category || article.updatedDate ? (
                <Markdown remarkPlugins={[remarkGfm]}>{article.content}</Markdown>
              ) : article.content.split("\n\n").map((paragraph, index) => (
                <p className="article-paragraph" key={index}>{paragraph}</p>
              ))}
            </div>
          </article>

          {category && <AdPlacement path={articlePath(id)} />}

          <div className="article-share">
            <ReportContentMenu path={articlePath(id)} />
            <span className="share-label">Share this article</span>
            <ArticleShareButton title={article.title} />
          </div>

          <section className="related-articles">
            <h2 className="related-title">Related Articles</h2>
            <div className="related-grid">
              {getRelatedArticles(article).map((related) => (
                <Link key={related.id} href={articlePath(related.id)} className="related-card">
                  <div className="related-image-container">
                    <ImageContainer imageUrl={related.image} altText="" />
                  </div>
                  <div className="related-content">
                    <time dateTime={related.date} className="related-date">
                      <FaCalendarAlt className="related-icon" aria-hidden="true" />{formatArticleDate(related.date)}
                    </time>
                    <h3 className="related-card-title">{related.title}</h3>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        </div>
      </main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{
        __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
      }} />
    </div>
  );
}
