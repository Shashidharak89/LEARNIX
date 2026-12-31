"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRightIcon, BellIcon, BookOpenIcon, FileTextIcon, FolderIcon } from "@animateicons/react/lucide";
import { useReducedMotion } from "motion/react";
import { authFetch } from "@/lib/clientAuth";
import { CATEGORIES, itemDetails } from "./CatalogResults";
import "./styles/ResourceSearchSuggestions.css";

const suggestionCategories = ["questionPapers", "materials", "updates", "works"].map((key) =>
  CATEGORIES.find((category) => category.key === key)
);
const suggestionIcons = {
  questionPapers: FileTextIcon,
  materials: BookOpenIcon,
  updates: BellIcon,
  works: FolderIcon,
};

function SuggestionMoreLink({ href, label, reduceMotion }) {
  const arrow = useRef(null);
  const startAnimation = () => {
    if (!reduceMotion) arrow.current?.startAnimation();
  };
  const stopAnimation = () => arrow.current?.stopAnimation();

  return (
    <Link
      className="res-suggestion-more"
      href={href}
      aria-label={`View more matching ${label.toLowerCase()}`}
      onMouseEnter={startAnimation}
      onMouseLeave={stopAnimation}
      onFocus={startAnimation}
      onBlur={stopAnimation}
    >
      View more <ArrowRightIcon ref={arrow} size={13} aria-hidden="true" />
    </Link>
  );
}

export default function ResourceSearchSuggestions({ query, excludeCategory }) {
  const trimmed = query.trim();
  if (!trimmed) return null;

  return <SearchSuggestions key={trimmed} query={trimmed} excludeCategory={excludeCategory} />;
}

function SearchSuggestions({ query, excludeCategory }) {
  const [results, setResults] = useState(null);
  const reduceMotion = useReducedMotion();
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
  const categories = suggestionCategories.filter(({ key }) =>
    key !== excludeCategory && (loading || results[key]?.items?.[0]),
  );
  if (!categories.length) return null;

  return (
    <section className="res-suggestions" aria-label="Looking for this?" aria-busy={loading}>
      <header className="res-suggestion-heading">
        <h2>Looking for this?</h2>
      </header>
      {loading && <span className="res-suggestion-status" role="status">Finding matches…</span>}
      <div className="res-suggestion-list">
        {categories.map(({ key, label, href }) => {
          if (loading) {
            return (
              <div className="res-suggestion res-suggestion--skeleton" key={key} aria-hidden="true">
                <span />
              </div>
            );
          }

          const categoryLabel = key === "materials" ? "Study Materials" : label;
          const match = itemDetails(key, results[key].items[0]);
          const Icon = suggestionIcons[key];

          return (
            <div className="res-suggestion" data-category={key} key={key}>
              <div className="res-suggestion-icon" aria-hidden="true">
                <Icon size={18} isAnimated={!reduceMotion} />
              </div>
              <div className="res-suggestion-copy">
                <span>{categoryLabel}</span>
                <Link href={match.href} title={match.title || match.label}>{match.label}</Link>
              </div>
              <SuggestionMoreLink
                href={`${href}?q=${encodedQuery}`}
                label={categoryLabel}
                reduceMotion={reduceMotion}
              />
            </div>
          );
        })}
      </div>
    </section>
  );
}
