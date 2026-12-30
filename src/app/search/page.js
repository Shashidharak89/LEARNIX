import { Navbar } from "@/app/components/Navbar";
import { canonicalMetadata } from "@/lib/site-metadata";
import { parseSearch } from "@/lib/global-search-query.mjs";
import { searchPublicContent } from "@/lib/global-search";
import { BrowseLinks, Results, SearchForm } from "./SearchResults";

export const dynamic = "force-dynamic";

export async function generateMetadata({ searchParams }) {
  const { q } = parseSearch(await searchParams);
  const title = q ? `Search for ${q} | Learnix` : "Search educational content | Learnix";
  const description = "Find resources, study materials, question papers, updates and articles on Learnix.";
  return { title, description, ...canonicalMetadata("/search", { title, description }), robots: { index: false, follow: true } };
}

export default async function SearchPage({ searchParams }) {
  const query = parseSearch(await searchParams);
  const result = query.q || query.type ? await searchPublicContent(query) : null;
  return <>
    <Navbar />
    <main className="global-search">
      <h1>Search Learnix</h1>
      <SearchForm query={query} />
      {result && <Results result={result} query={query} />}
      <BrowseLinks />
    </main>
  </>;
}
