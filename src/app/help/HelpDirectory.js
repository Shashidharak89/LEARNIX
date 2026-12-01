"use client";
import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  BookOpenIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  SearchIcon,
  RocketIcon,
  BookOpenCheckIcon,
  FilesIcon,
  RefreshCwIcon,
  XIcon,
} from "@animateicons/react/lucide";
import CategoryPicker from "./CategoryPicker";
import MarkdownRenderer from "../components/MarkdownRenderer";
import { authFetch } from "@/lib/clientAuth";
import "./directory.css";
const Editor = dynamic(() => import("./HelpEditor"));

function Guide({ guide, onEdit, management }) {
  const [open, setOpen] = useState(false);
  const [limit, setLimit] = useState(1);
  const toggleIconRef = useRef(null);
  const sections = (guide.steps || []).flatMap((step, index) => {
    const parts =
      step.description.match(/[\s\S]{1,850}(?:\s|$)|[\s\S]{1,850}/g) || [""];
    return parts.map((text, i) => ({ text, index, first: i === 0, step }));
  });

  return (
    <article className="help-widget help-guide-card">
      <button
        className="help-toggle"
        aria-expanded={open}
        onMouseEnter={() => toggleIconRef.current?.startAnimation?.()}
        onMouseLeave={() => toggleIconRef.current?.stopAnimation?.()}
        onClick={() => {
          setOpen(!open);
          setLimit(1);
        }}
      >
        <span className="help-toggle-title">{guide.title}</span>
        {guide.category && (
          <span className="help-guide-badge">{guide.category}</span>
        )}
        <ChevronDownIcon
          ref={toggleIconRef}
          size={18}
          className={`help-toggle-icon${open ? " rotated" : ""}`}
        />
      </button>
      {open && (
        <div className="help-body">
          {(guide.description || guide.descriptionImage) && (
            <div className="help-general-description">
              {guide.description && <MarkdownRenderer content={guide.description} className="help-markdown" />}
              {guide.descriptionImage && (
                <img loading="lazy" src={guide.descriptionImage} alt={`${guide.title} overview`} />
              )}
            </div>
          )}
          {sections.slice(0, limit).map(({ text, index, first, step }, i) => (
            <div key={i} className="help-step">
              {first && (
                <div className="help-step-label">
                  <span className="help-step-num">{index + 1}</span>
                  <strong className="help-step-title">{step.title || `Step ${index + 1}`}</strong>
                </div>
              )}
              {text && <MarkdownRenderer content={text} className="help-markdown" />}
              {first && (step.phone || step.desktop) && (
                <picture>
                  {step.phone && (
                    <source media="(width < 500px)" srcSet={step.phone} />
                  )}
                  <img
                    loading="lazy"
                    src={step.desktop || step.phone}
                    alt={`${guide.title} — step ${index + 1}`}
                  />
                </picture>
              )}
            </div>
          ))}
          {limit < sections.length && (
            <div className="help-read-more-wrap">
              <button className="help-read-more" onClick={() => setLimit(limit + 1)}>
                View more
              </button>
            </div>
          )}
          {management && (
            <div className="help-manage-row">
              <button className="help-manage-btn" onClick={() => onEdit(guide)}>
                Edit guide
              </button>
            </div>
          )}
        </div>
      )}
    </article>
  );
}

const FEATURED = [
  {
    name: "Getting Started",
    icon: RocketIcon,
    match: ["getting started", "/"],
    desc: "New to Learnix?",
    colorClass: "help-shortcut--rocket",
  },
  {
    name: "Study materials",
    icon: BookOpenCheckIcon,
    match: ["study materials", "materials"],
    desc: "Find and download notes",
    colorClass: "help-shortcut--study",
  },
  {
    name: "Question papers",
    icon: FilesIcon,
    match: ["question papers", "/qp"],
    desc: "Prepare for exams",
    colorClass: "help-shortcut--qp",
  },
  {
    name: "Updates",
    icon: RefreshCwIcon,
    match: ["updates", "/updates"],
    desc: "Campus announcements",
    colorClass: "help-shortcut--updates",
  },
];

export default function HelpDirectory({ management = false }) {
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState([]);
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ categories: [], records: [], total: 0 });
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [revision, refresh] = useState(0);
  const [draft, edit] = useState(null);
  const [deleteCategory, setDeleteCategory] = useState(null);
  const [deleteError, setDeleteError] = useState("");
  const [deleteBusy, setDeleteBusy] = useState(false);
  const searchBtnRef = useRef(null);
  const inputRef = useRef(null);
  const shortcutIconRefs = useRef({});
  const totalPages = Math.ceil(data.total / 20);

  useEffect(() => {
    const controller = new window.AbortController();
    setBusy(true);
    setError("");
    const timer = setTimeout(async () => {
      try {
        const params = new window.URLSearchParams({
          page: String(page),
          size: "20",
          search,
        });
        if (category.length) params.set("categories", category.join(","));
        const res = await fetch("/api/help?" + params, {
          signal: controller.signal,
          cache: "no-store",
        });
        if (!res.ok) throw Error("Help could not be loaded.");
        const next = await res.json();
        if (!controller.signal.aborted) {
          setData((current) => ({
            ...next,
            suggestions: current.suggestions?.length
              ? current.suggestions
              : (next.suggestions || []),
          }));
          setPage(Math.min(page, Math.max(1, Math.ceil(next.total / 20))));
        }
      } catch (e) {
        if (!controller.signal.aborted) setError(e.message);
      } finally {
        if (!controller.signal.aborted) setBusy(false);
      }
    }, 180);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [category, page, search, revision]);

  function start(kind, item = {}) {
    edit({ kind, ...item });
  }

  function editCategory(categoryItem) {
    start("category", { ...categoryItem, route: categoryItem.route || "" });
  }

  async function confirmDeleteCategory() {
    if (!deleteCategory) return;
    setDeleteBusy(true);
    setDeleteError("");
    try {
      const response = await authFetch("/api/admin/help", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "category", id: deleteCategory.id }),
      });
      if (!response.ok) throw new Error((await response.json()).error || "Could not delete category.");
      setDeleteCategory(null);
      refresh((value) => value + 1);
    } catch (error) {
      setDeleteError(error.message);
    } finally {
      setDeleteBusy(false);
    }
  }

  function categoryFor(feature) {
    return data.categories.find((c) =>
      feature.match.some(
        (key) =>
          c.name.toLowerCase() === key || c.route.toLowerCase() === key
      )
    );
  }

  function handleSearchSubmit(e) {
    e.preventDefault();
    const nextSearch = input.trim();
    if (nextSearch === search) return;
    setSearch(nextSearch);
    setPage(1);
  }

  function handleSearchInputChange(value) {
    setInput(value);
    if (!value && search) {
      setSearch("");
      setPage(1);
    }
  }

  function clearSearch() {
    setInput("");
    setSearch("");
    setPage(1);
    inputRef.current?.focus();
  }

  const extraCategories = management ? [] : (data.suggestions || []).filter(
    (c) => !FEATURED.some((f) => categoryFor(f)?.id === c.id)
  );

  return (
    <main className="help-shell">
      {/* ── Header card ── */}
      <header className="help-header-card">
        {!management && (
          <div className="help-header-eyebrow">LEARNIX HELP CENTER</div>
        )}
        <h1 className="help-header-title">
          {management ? "Help management" : "How can we help you?"}
        </h1>
        {!management && (
          <p className="help-header-sub">
            Find guides, answers and everything you need to know about Learnix.
          </p>
        )}

        {/* Search bar — same pattern as Updates page */}
        <form
          className="help-search-form"
          role="search"
          onSubmit={handleSearchSubmit}
        >
          <div className="help-search-wrap">
            <SearchIcon className="help-search-icon" size={16} />
            <input
              ref={inputRef}
              className="help-search-input"
              type="search"
              aria-label="Search help articles"
              placeholder="Search help articles..."
              value={input}
              onChange={(e) => handleSearchInputChange(e.target.value)}
            />
            {input && (
              <button
                type="button"
                className="help-search-clear"
                onClick={clearSearch}
                aria-label="Clear search"
              >
                <XIcon size={13} />
              </button>
            )}
          </div>
          <button
            type="submit"
            className="help-search-btn"
            disabled={!input.trim()}
            onMouseEnter={() => searchBtnRef.current?.startAnimation?.()}
            onMouseLeave={() => searchBtnRef.current?.stopAnimation?.()}
          >
            <SearchIcon ref={searchBtnRef} className="help-search-btn-icon" size={16} />
            <span className="help-search-btn-text">Search</span>
          </button>
        </form>
      </header>

      {/* ── Featured shortcuts ── */}
      {!management && !search && (
        <>
          <h2 className="help-browse-title">Browse by category</h2>
          <nav className="help-shortcuts" aria-label="Popular categories">
            {FEATURED.map(({ name, icon: Icon, match, desc, colorClass }) => {
              const selectedId = categoryFor({ match })?.id;
              const isActive = Boolean(selectedId && category.includes(selectedId));
              return (
                <button
                  key={name}
                  aria-pressed={isActive}
                  className={`help-shortcut ${colorClass}${isActive ? " is-active" : ""}`}
                  onMouseEnter={() => shortcutIconRefs.current[name]?.startAnimation?.()}
                  onMouseLeave={() => shortcutIconRefs.current[name]?.stopAnimation?.()}
                  onClick={() => {
                    if (selectedId)
                      setCategory(
                        category.includes(selectedId)
                          ? category.filter((id) => id !== selectedId)
                          : [...category, selectedId]
                      );
                    setPage(1);
                  }}
                >
                  <span className="help-shortcut-icon-wrap">
                    <Icon ref={(icon) => { shortcutIconRefs.current[name] = icon; }} size={22} />
                  </span>
                  <strong className="help-shortcut-name">{name}</strong>
                  <span className="help-shortcut-desc">{desc}</span>
                </button>
              );
            })}
          </nav>
        </>
      )}

      {/* ── Controls row: chips + filter ── */}
      <div className="help-controls-row">
        <div className="help-category-chips">
          {extraCategories.map((c) => (
            <button
              key={c.id}
              aria-pressed={category.includes(c.id)}
              className={`help-chip${category.includes(c.id) ? " is-active" : ""}`}
              onClick={() => {
                setCategory(
                  category.includes(c.id)
                    ? category.filter((id) => id !== c.id)
                    : [...category, c.id]
                );
                setPage(1);
              }}
            >
              {c.name}
            </button>
          ))}
        </div>
        <CategoryPicker
          categories={data.categories}
          value={category}
          management={management}
          onEditCategory={editCategory}
          onDeleteCategory={(item) => { setDeleteError(""); setDeleteCategory(item); }}
          onChange={(ids) => {
            setCategory(ids);
            setPage(1);
          }}
        />
        {category.length > 0 && (
          <button
            type="button"
            className="help-clear-filters"
            aria-label="Clear all category filters"
            title="Clear all filters"
            onClick={() => { setCategory([]); setPage(1); }}
          >
            <XIcon size={17} />
          </button>
        )}
        {management && (
          <>
            <button type="button" className="help-mgmt-btn help-mgmt-guide" onClick={() => start("record")}>
              Add guide
            </button>
            <button type="button" className="help-mgmt-btn help-mgmt-category" onClick={() => start("category")}>
              Add category
            </button>
          </>
        )}
      </div>

      {/* ── Editor (management only) ── */}
      {management && draft && (
        <div className="help-editor-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) edit(null); }}>
        <Editor
          key={draft.kind + (draft.id || "new")}
          draft={draft}
          categories={data.categories}
          category={category}
          close={() => edit(null)}
          done={() => {
            edit(null);
            setCategory("");
            refresh((v) => v + 1);
          }}
        />
        </div>
      )}

      {management && deleteCategory && (
        <div className="help-editor-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget && !deleteBusy) setDeleteCategory(null); }}>
          <section className="help-delete-dialog" role="alertdialog" aria-modal="true" aria-labelledby="help-delete-title">
            <header className="help-picker-header"><h2 id="help-delete-title" className="help-picker-title">Delete “{deleteCategory.name}”?</h2><button type="button" className="help-picker-close" aria-label="Close confirmation" disabled={deleteBusy} onClick={() => setDeleteCategory(null)}><XIcon size={16}/></button></header>
            <p>This category can only be deleted when it has no guides.</p>
            {deleteError && <p role="alert" className="help-delete-error">{deleteError}</p>}
            <div className="help-controls">
              <button type="button" className="help-delete-confirm" disabled={deleteBusy} onClick={confirmDeleteCategory}>{deleteBusy ? "Deleting..." : "Delete category"}</button>
            </div>
          </section>
        </div>
      )}

      {/* ── Guide list ── */}
      {busy ? (
        <div className="help-skeleton" role="status" aria-label="Loading guides">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="help-skeleton-card">
              <span className="help-skeleton-line" />
              <span className="help-skeleton-line short" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="help-widget help-error" role="alert">
          <p>{error}</p>
          <button className="help-retry-btn" onClick={() => refresh((v) => v + 1)}>
            Retry
          </button>
        </div>
      ) : !data.total ? (
        <section className="help-widget help-empty">
          <BookOpenIcon size={32} />
          <h2>{search || category.length ? "No guides found" : "No guides yet"}</h2>
          <p>
            {search || category.length
              ? "Try another keyword or browse all categories."
              : "Published Help guides will appear here."}
          </p>
          {(search || category.length) && (
            <button
              className="help-empty-clear"
              onClick={() => {
                setInput("");
                setSearch("");
                setCategory([]);
                setPage(1);
              }}
            >
              Show all guides
            </button>
          )}
        </section>
      ) : (
        <div className="help-guides-list">
          {data.records.map((g) => (
            <Guide
              key={g.id}
              guide={g}
              management={management}
              onEdit={(g) => start("record", g)}
            />
          ))}
        </div>
      )}

      {/* ── Pagination ── */}
      {data.total > 20 && (
        <nav className="help-pagination" aria-label="Guide pages">
          <button
            className="help-page-btn"
            disabled={page === 1}
            onClick={() => setPage(page - 1)}
            aria-label="Previous page"
          >
            <ChevronLeftIcon size={16} />
          </button>
          <span className="help-page-info">
            Page {page} of {totalPages}
          </span>
          <button
            className="help-page-btn"
            disabled={page * 20 >= data.total}
            onClick={() => setPage(page + 1)}
            aria-label="Next page"
          >
            <ChevronRightIcon size={16} />
          </button>
        </nav>
      )}
    </main>
  );
}
