import Link from "next/link";
import { FaArrowRight, FaCalendarAlt, FaClock, FaUser } from "react-icons/fa";
import { Navbar } from "../components/Navbar";
import ImageContainer from "../components/ImageContainer";
import { articleCategories, articlePath, articleReadingTime, categoryPath, formatArticleDate } from "./catalog";
import "./styles/Articles.css";

function ArticleMeta({ article, featured = false }) {
  return (
    <div className={featured ? "article-meta" : "card-meta"}>
      <span className="meta-item">
        <FaCalendarAlt className="meta-icon" aria-hidden="true" />
        <time dateTime={article.date}>{formatArticleDate(article.date)}</time>
      </span>
      <span className="meta-item"><FaClock className="meta-icon" aria-hidden="true" />{articleReadingTime(article)}</span>
      {featured && <span className="meta-item"><FaUser className="meta-icon" aria-hidden="true" />{article.author}</span>}
    </div>
  );
}

export default function ArticleListing({ title, description, articles, featured, category }) {
  return (
    <div className="articles-page">
      <Navbar />
      <main className="articles-main">
        <div className="articles-container">
          <header className="articles-header">
            <h1 className="articles-title">{title}</h1>
            <p className="articles-subtitle">{description}</p>
          </header>
          <nav className="articles-categories" aria-label="Article categories">
            <Link href="/articles" aria-current={!category ? "page" : undefined}>All Articles</Link>
            {articleCategories.map(({ id, name }) => (
              <Link key={id} href={categoryPath(id)} aria-current={category === id ? "page" : undefined}>{name}</Link>
            ))}
          </nav>
          {featured && (
            <div className="featured-article">
              <div className="featured-image-container">
                <ImageContainer imageUrl={featured.image} altText="" />
                <div className="featured-badge">Featured</div>
              </div>
              <div className="featured-content">
                <ArticleMeta article={featured} featured />
                <h2 className="featured-title">{featured.title}</h2>
                <p className="featured-description">{featured.description}</p>
                <Link href={articlePath(featured.id)} className="read-more-btn">
                  Read Full Article <FaArrowRight className="btn-icon" aria-hidden="true" />
                </Link>
              </div>
            </div>
          )}
          <section className="articles-section">
            <h2 className="section-title">{category ? `${title} Articles` : "All Articles"}</h2>
            <div className="articles-grid">
              {articles.map((article) => (
                <article key={article.id} className="article-card">
                  <div className={article.category ? "card-image-container article-card-illustration" : "card-image-container"}>
                    <ImageContainer imageUrl={article.image} altText="" />
                  </div>
                  <div className="card-content">
                    <ArticleMeta article={article} />
                    <h3 className="card-title">{article.title}</h3>
                    <p className="card-description">{article.description}</p>
                    <Link href={articlePath(article.id)} className="card-link" aria-label={`Read more about ${article.title}`}>
                      Read More <FaArrowRight className="link-icon" aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
