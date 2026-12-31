"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FiArrowRight } from "react-icons/fi";
import { authFetch } from "@/lib/clientAuth";
import { CATEGORIES, itemDetails } from "../components/CatalogResults";

const suggestionCategories = ["questionPapers", "materials", "updates"].map((key) =>
  CATEGORIES.find((category) => category.key === key)
);

export default function ResourceSearchSuggestions({ query }) {
  const [results, setResults] = useState(null);
  const encodedQuery = encodeURIComponent(query);

  useEffect(() => {
    const controller = new globalThis.AbortController();

    async function loadSuggestions() {
      try {
        const response = await authFetch(
          `/api/hero-search?q=${encodedQuery}&from=resource-suggestions&limit=1`,
          { signal: controller.signal },
        );
        if (!response.ok) throw new Error("Suggestions could not load");
        const data = await response.json();
        if (!controller.signal.aborted) setResults(data || {});
      } catch {
        if (!controller.signal.aborted) setResults({});
      }
    }

    loadSuggestions();
    return () => controller.abort();
  }, [encodedQuery]);

  const loading = results === null;
  const categories = loading ? suggestionCategories : suggestionCategories.filter(
    ({ key }) => results[key]?.items?.[0],
  );
  if (!categories.length) return null;

  return (
    <section className="res-suggestions" aria-label="Looking for this?" aria-busy={loading}>
      <header className="res-suggestion-heading">
        <h2>Looking for this?</h2>
      </header>
      {loading && <span className="res-suggestion-status" role="status">Finding matches…</span>}
      <div className="res-suggestion-list">
        {categories.map(({ key, label, icon: Icon, href }) => {
          if (loading) {
            return (
              <div className="res-suggestion res-suggestion--skeleton" key={key} aria-hidden="true">
                <span />
              </div>
            );
          }

          const categoryLabel = key === "materials" ? "Study Materials" : label;
          const match = itemDetails(key, results[key].items[0]);

          return (
            <div className="res-suggestion" data-category={key} key={key}>
              <span className="res-suggestion-icon" aria-hidden="true"><Icon /></span>
              <div className="res-suggestion-copy">
                <span>{categoryLabel}</span>
                <Link href={match.href} title={match.title || match.label}>{match.label}</Link>
              </div>
              <Link
                className="res-suggestion-more"
                href={`${href}?q=${encodedQuery}`}
                aria-label={`View more matching ${categoryLabel.toLowerCase()}`}
              >
                View more <FiArrowRight aria-hidden="true" />
              </Link>
            </div>
          );
        })}
      </div>
    </section>
  );
}
