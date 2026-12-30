import { URLSearchParams } from "node:url";
import { categories } from "@/lib/global-search-query.mjs";
import { siteUrl } from "@/lib/site-url.mjs";
import "./styles/GlobalSearch.css";

export const browsePages = {
  ...Object.fromEntries(Object.entries(categories).map(([slug, title]) => [slug, { title, type: slug }])),
  java: { title: "Java", q: "java" },
  dsa: { title: "Data Structures and Algorithms", q: "dsa" },
  "cloud-computing": { title: "Cloud computing", q: "cloud computing" },
};

export function SearchForm({ query }) {
  return <form action="/search" method="get" className="global-search-form">
    <label>Search educational content<input name="q" type="search" maxLength={120} defaultValue={query.q} /></label>
    <label>Content type<select name="type" defaultValue={query.type}>
      <option value="">All categories</option>
      {Object.entries(categories).map(([type, label]) => <option key={type} value={type}>{label}</option>)}
    </select></label>
    <button type="submit">Search</button>
  </form>;
}

export function Results({ result, query, browsePath }) {
  const href = (page) => {
    const params = new URLSearchParams({ page: String(page) });
    if (!browsePath && query.q) params.set("q", query.q);
    if (!browsePath && query.type) params.set("type", query.type);
    return `${browsePath || "/search"}?${params}`;
  };
  return <>
    {result.incomplete && <p role="status">Some collections are temporarily unavailable.</p>}
    {!result.rows.length && <p>No matching results on this page.</p>}
    <ol className="global-search-results">
      {result.rows.map((row) => <li key={row.url} data-resource-id={row.id} data-content-type={row.type}>
        <article>
          <h2><a href={row.url}>{row.title}</a></h2>
          <p>{[categories[row.type], row.subject, row.course, row.semester && `Semester ${row.semester}`, row.exam].filter(Boolean).join(" · ")}</p>
          {row.description && <p>{row.description}</p>}
          {row.published && <time dateTime={row.published}>{row.published.slice(0, 10)}</time>}
          {row.matchedKeywords.length > 0 && <p>Matches {row.matchedKeywords.join(", ")}</p>}
        </article>
      </li>)}
    </ol>
    {(query.page > 1 || query.page * 20 < result.total) && <nav className="global-search-pagination" aria-label="Search result pages">
      {query.page > 1 && <a href={href(query.page - 1)}>Previous page</a>}
      {query.page < 50 && query.page * 20 < result.total && <a href={href(query.page + 1)}>Next page</a>}
    </nav>}
  </>;
}

export function BrowseLinks() {
  return <nav className="global-search-pagination" aria-label="Browse educational content">
    {Object.entries(browsePages).map(([slug, page]) => <a key={slug} href={siteUrl(`/search/browse/${slug}`)}>{page.title}</a>)}
  </nav>;
}
