"use client";
import { useRef, useState } from "react";
import {
  CheckIcon,
  SlidersHorizontalIcon,
  XIcon,
  SearchIcon,
} from "@animateicons/react/lucide";

export default function CategoryPicker({ categories, value, onChange }) {
  const dialog = useRef(null);
  const [filterSearch, setFilterSearch] = useState("");
  // Internal draft — only committed to parent on "Show results"
  const [draft, setDraft] = useState(new Set(value));

  function openPicker() {
    // Sync draft from current applied value every time the picker opens
    setDraft(new Set(value));
    setFilterSearch("");
    dialog.current.showModal();
  }

  function toggleDraft(id) {
    setDraft((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function applyAndClose() {
    onChange([...draft]);
    dialog.current.close();
  }

  function clearAll() {
    setDraft(new Set());
  }

  const filtered = categories.filter((c) =>
    c.name.toLowerCase().includes(filterSearch.toLowerCase())
  );

  return (
    <>
      <button
        className={`help-filter-trigger${value.length ? " has-active" : ""}`}
        aria-haspopup="dialog"
        onClick={openPicker}
      >
        <SlidersHorizontalIcon size={16} />
        <span className="help-filter-label">
          Filter{value.length ? ` · ${value.length}` : ""}
        </span>
      </button>

      <dialog
        className="help-picker"
        ref={dialog}
        aria-labelledby="help-filter-heading"
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        <div className="help-picker-inner">
          {/* Header */}
          <header className="help-picker-header">
            <h2 id="help-filter-heading" className="help-picker-title">
              Filter by category
            </h2>
            <button
              className="help-picker-close"
              aria-label="Close filter"
              onClick={() => dialog.current.close()}
            >
              <XIcon size={16} />
            </button>
          </header>

          {/* Search inside picker */}
          <div className="help-picker-search-wrap">
            <SearchIcon size={14} className="help-picker-search-icon" />
            <input
              className="help-picker-search"
              type="search"
              placeholder="Search categories..."
              value={filterSearch}
              onChange={(e) => setFilterSearch(e.target.value)}
              aria-label="Search categories"
            />
          </div>

          {/* Category list — toggles draft only, no API call */}
          <div className="help-choices">
            {filtered.length === 0 ? (
              <p className="help-picker-empty">No categories match.</p>
            ) : (
              filtered.map((c) => (
                <button
                  type="button"
                  key={c.id}
                  aria-pressed={draft.has(c.id)}
                  className={`help-choice-btn${draft.has(c.id) ? " is-selected" : ""}`}
                  onClick={() => toggleDraft(c.id)}
                >
                  <span className="help-choice-name">{c.name}</span>
                  {draft.has(c.id) && (
                    <span className="help-choice-check">
                      <CheckIcon size={14} />
                    </span>
                  )}
                </button>
              ))
            )}
          </div>

          {/* Footer — only "Show results" triggers onChange */}
          <footer className="help-picker-footer">
            <button
              type="button"
              className="help-picker-clear"
              onClick={clearAll}
            >
              Clear all
            </button>
            <button
              type="button"
              className="help-picker-apply"
              onClick={applyAndClose}
            >
              Show results{draft.size ? ` (${draft.size})` : ""}
            </button>
          </footer>
        </div>
      </dialog>
    </>
  );
}
