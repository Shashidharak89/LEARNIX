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
      <h2>{loading ? "Finding matches…" : "Looking for this?"}</h2>
      <div className="res-suggestion-list">
        {categories.map(({ key, label, icon: Icon, href }) => {
          const categoryLabel = key === "materials" ? "Study Materials" : label;
          const match = loading ? null : itemDetails(key, results[key].items[0]);

          return (
            <div className="res-suggestion" key={key}>
              <Icon className="res-suggestion-icon" aria-hidden="true" />
              <div className="res-suggestion-copy">
                <span>{categoryLabel}</span>
                {match ? (
                  <Link href={match.href} title={match.title || match.label}>{match.label}</Link>
                ) : (
                  <span className="res-suggestion-skeleton" aria-hidden="true" />
                )}
              </div>
              {match && (
                <Link
                  className="res-suggestion-more"
                  href={`${href}?q=${encodedQuery}`}
                  aria-label={`View more matching ${categoryLabel.toLowerCase()}`}
                >
                  View more <FiArrowRight aria-hidden="true" />
                </Link>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
