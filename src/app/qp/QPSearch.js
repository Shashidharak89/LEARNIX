"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { FiSearch, FiFileText, FiArrowUpRight, FiInbox, FiX } from "react-icons/fi";
import { authFetch } from "@/lib/clientAuth";
import ResourceSearchSuggestions from "../components/ResourceSearchSuggestions";
import "./styles/QPSearch.css";

const highlightText = (text, keyword) => {
    if (!keyword || !text) return text;
    const words = String(keyword).toLowerCase().trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) return text;

    const pattern = words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
    const regex = new RegExp(`(${pattern})`, "gi");
    const parts = String(text).split(regex);

    return (
        <span>
            {parts.map((part, i) =>
                regex.test(part) ? (
                    <mark key={i} className="qp-highlight">
                        {part}
                    </mark>
                ) : (
                    part
                )
            )}
        </span>
    );
};

const SubjectsSkeleton = ({ count = 6 }) => (
    <ul className="qp-results-list qp-results-skeleton-list" aria-label="Loading subjects">
        {[...Array(count)].map((_, i) => (
            <li className="qp-result-item qp-skeleton-item" key={i}>
                <div className="qp-skeleton-link">
                    <div className="qp-skeleton-icon qp-skeleton-shimmer" />
                    <div className="qp-skeleton-text-wrap">
                        <div
                            className="qp-skeleton-line qp-skeleton-shimmer"
                            style={{ width: i % 3 === 0 ? "70%" : i % 3 === 1 ? "48%" : "82%" }}
                        />
                    </div>
                    <div className="qp-skeleton-arrow qp-skeleton-shimmer" />
                </div>
            </li>
        ))}
    </ul>
);

function QPSearchContent() {
    const router = useRouter();
    const searchParams = useSearchParams();

    const activeQuery = (searchParams.get("q") || "").trim();
    const [query, setQuery] = useState(activeQuery);
    const [subjects, setSubjects] = useState([]);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [loadingSubjects, setLoadingSubjects] = useState(false);
    const [loadingMore, setLoadingMore] = useState(false);
    const [hasInitialFetched, setHasInitialFetched] = useState(false);

    const fetchSubjects = async (pageNum, searchQuery, isNewSearch = false, isLoadMore = false) => {
        if (isLoadMore) {
            setLoadingMore(true);
        } else {
            setLoadingSubjects(true);
        }
        try {
            const endpoint = searchQuery && searchQuery.trim()
                ? `/api/qp/v1/search/subjects?q=${encodeURIComponent(searchQuery.trim())}&page=${pageNum}&limit=10`
                : `/api/qp/v1/subjects?page=${pageNum}&limit=10`;

            const res = await authFetch(endpoint);
            const json = await res.json();

            if (json.success) {
                if (isNewSearch || pageNum === 1) {
                    setSubjects(json.data || []);
                } else {
                    setSubjects((prev) => [...prev, ...(json.data || [])]);
                }
                setTotalPages(json.pagination?.totalPages || 1);
            }
        } catch (err) {
            console.error("Error fetching subjects:", err);
        } finally {
            setLoadingSubjects(false);
            setLoadingMore(false);
            setHasInitialFetched(true);
        }
    };

    // Initial fetch and sync when URL q parameter is present
    useEffect(() => {
        setQuery(activeQuery);
        setPage(1);
        fetchSubjects(1, activeQuery, true, false);
    }, [activeQuery]);

    const updateUrlQuery = (newQuery) => {
        const trimmed = newQuery.trim();
        const params = new window.URLSearchParams(window.location.search);
        if (trimmed) {
            params.set("q", trimmed);
        } else {
            params.delete("q");
        }
        const newUrl = params.toString() ? `/qp?${params.toString()}` : "/qp";
        router.replace(newUrl, { scroll: false });
    };

    const handleSearchSubmit = (e) => {
        if (e) e.preventDefault();
        const trimmed = query.trim();
        if (trimmed === activeQuery) {
            setPage(1);
            fetchSubjects(1, trimmed, true, false);
        } else {
            updateUrlQuery(trimmed);
        }
    };

    const handleClearQuery = () => {
        setQuery("");
        updateUrlQuery("");
    };

    const handleLoadMore = () => {
        if (page < totalPages && !loadingMore) {
            const nextPage = page + 1;
            setPage(nextPage);
            fetchSubjects(nextPage, activeQuery, false, true);
        }
    };

    return (
        <section className="qp-search-wrap">
            <div className="qp-search-card">
                <header className="qp-search-head">
                    <h2 className="qp-search-title">Search Subjects</h2>
                    <p className="qp-search-subtitle">
                        Instantly find and download past exam papers for any subject.
                    </p>
                </header>

                <form onSubmit={handleSearchSubmit} className="qp-search-form">
                    <div className="qp-search-bar">
                        <FiSearch className="qp-search-bar__icon" aria-hidden="true" />
                        <input
                            type="text"
                            className="qp-search-bar__input"
                            placeholder="Search by subject name (e.g., Cloud Computing, Data Structures...)"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            aria-label="Search subjects"
                        />
                        {query && (
                            <button
                                type="button"
                                onClick={handleClearQuery}
                                className="qp-search-clear-btn"
                                aria-label="Clear search"
                            >
                                <FiX />
                            </button>
                        )}
                    </div>
                    <button
                        type="submit"
                        className="qp-search-submit-btn"
                        aria-label="Submit search"
                        disabled={loadingSubjects || loadingMore}
                    >
                        <FiSearch className="qp-submit-btn-icon" aria-hidden="true" />
                        <span className="qp-submit-btn-text">Search</span>
                    </button>
                </form>
            </div>

            <ResourceSearchSuggestions query={activeQuery} excludeCategory="questionPapers" />

            <div className="qp-results" aria-live="polite">
                {loadingSubjects ? (
                    <SubjectsSkeleton count={6} />
                ) : subjects.length === 0 ? (
                    <div className="qp-state qp-state--empty">
                        <FiInbox className="qp-state__icon" aria-hidden="true" />
                        <p>
                            {activeQuery
                                ? `No subjects found matching "${activeQuery}". Try a different keyword.`
                                : "No subjects available."}
                        </p>
                    </div>
                ) : (
                    <>
                        <ul className="qp-results-list" key={activeQuery}>
                            {subjects.map((sub) => (
                                <li className="qp-result-item" key={sub._id}>
                                    <a
                                        href={`/qp/subject/${sub._id}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="qp-result-link"
                                    >
                                        <div className="qp-result-icon-wrap" aria-hidden="true">
                                            <FiFileText className="qp-result-icon" />
                                        </div>
                                        <span className="qp-result-name">
                                            {highlightText(sub.name, activeQuery)}
                                        </span>
                                        <div className="qp-result-arrow-wrap" aria-hidden="true">
                                            <FiArrowUpRight className="qp-result-arrow" />
                                        </div>
                                    </a>
                                </li>
                            ))}
                        </ul>

                        {page < totalPages && (
                            <div className="qp-loadmore">
                                <button
                                    type="button"
                                    onClick={handleLoadMore}
                                    disabled={loadingMore}
                                    className={`qp-loadmore__btn ${loadingMore ? "is-loading" : ""}`}
                                    aria-label={loadingMore ? "Loading more subjects" : "View more subjects"}
                                >
                                    {loadingMore ? (
                                        <span className="qp-dots-loader" aria-hidden="true">
                                            <span className="qp-dot" />
                                            <span className="qp-dot" />
                                            <span className="qp-dot" />
                                        </span>
                                    ) : (
                                        <span>View more subjects</span>
                                    )}
                                </button>
                            </div>
                        )}
                    </>
                )}
            </div>
        </section>
    );
}

export default function QPSearch() {
    return (
        <Suspense
            fallback={
                <section className="qp-search-wrap">
                    <div className="qp-search-card">
                        <header className="qp-search-head">
                            <h2 className="qp-search-title">Search Subjects</h2>
                            <p className="qp-search-subtitle">
                                Instantly find and download past exam papers for any subject.
                            </p>
                        </header>
                        <div className="qp-search-form">
                            <div className="qp-search-bar">
                                <div className="qp-search-bar__input qp-skeleton-shimmer" style={{ height: "54px", borderRadius: "9999px" }} />
                            </div>
                        </div>
                    </div>
                    <div className="qp-results">
                        <SubjectsSkeleton count={6} />
                    </div>
                </section>
            }
        >
            <QPSearchContent />
        </Suspense>
    );
}
