import { cache } from "react";
import { notFound } from "next/navigation";
import { Navbar } from "@/app/components/Navbar";
import { canonicalMetadata } from "@/lib/site-metadata";
import { siteUrl } from "@/lib/site-url.mjs";
import { parseSearch } from "@/lib/global-search-query.mjs";
import { searchPublicContent } from "@/lib/global-search";
import { browsePages, BrowseLinks, Results, SearchForm } from "../../SearchResults";

export const dynamic = "force-dynamic";

const load = cache(async (slug, page) => {
  if (!Object.hasOwn(browsePages, slug)) notFound();
  const entry = browsePages[slug];
  const query = parseSearch({ ...entry, page });
  return { entry, query, result: await searchPublicContent(query) };
});

export async function generateMetadata({ params, searchParams }) {
  const { slug } = await params;
  const { entry, query, result } = await load(slug, (await searchParams).page);
  const title = `${entry.title} | Learnix`;
  const description = `Browse ${entry.title} and open educational content on Learnix.`;
  return { title, description, ...canonicalMetadata(`/search/browse/${slug}`, { title, description }),
    robots: { index: query.page === 1 && result.rows.length > 0, follow: true } };
}

export default async function BrowsePage({ params, searchParams }) {
  const { slug } = await params;
  const { entry, query, result } = await load(slug, (await searchParams).page);
  const path = `/search/browse/${slug}`;
  const structured = { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
    { "@type": "ListItem", position: 1, name: "Learnix", item: siteUrl("/") },
    { "@type": "ListItem", position: 2, name: entry.title, item: siteUrl(path) },
  ] };
  return <>
    <Navbar />
    <main className="global-search">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structured).replace(/</g, "\\u003c") }} />
      <nav aria-label="Breadcrumb"><a href={siteUrl("/")}>Learnix</a> / {entry.title}</nav>
      <h1>{entry.title}</h1>
      <SearchForm query={query} />
      <Results result={result} query={query} browsePath={path} />
      <BrowseLinks />
    </main>
  </>;
}
