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
  const selected = new Set(value);

  function toggle(id) {
    const next = new Set(selected);
    next.has(id) ? next.delete(id) : next.add(id);
    onChange([...next]);
  }

  const filtered = categories.filter((c) =>
    c.name.toLowerCase().includes(filterSearch.toLowerCase())
  );

  return (
    <>
      <button
        className={`help-filter-trigger${value.length ? " has-active" : ""}`}
        aria-haspopup="dialog"
        onClick={() => dialog.current.showModal()}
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

          {/* Category list */}
          <div className="help-choices">
            {filtered.length === 0 ? (
              <p className="help-picker-empty">No categories match.</p>
            ) : (
              filtered.map((c) => (
                <button
                  type="button"
                  key={c.id}
                  aria-pressed={selected.has(c.id)}
                  className={`help-choice-btn${selected.has(c.id) ? " is-selected" : ""}`}
                  onClick={() => toggle(c.id)}
                >
                  <span className="help-choice-name">{c.name}</span>
                  {selected.has(c.id) && (
                    <span className="help-choice-check">
                      <CheckIcon size={14} />
                    </span>
                  )}
                </button>
              ))
            )}
          </div>

          {/* Footer */}
          <footer className="help-picker-footer">
            <button
              type="button"
              className="help-picker-clear"
              onClick={() => onChange([])}
            >
              Clear all
            </button>
            <button
              type="button"
              className="help-picker-apply"
              onClick={() => dialog.current.close()}
            >
              Show results{value.length ? ` (${value.length})` : ""}
            </button>
          </footer>
        </div>
      </dialog>
    </>
  );
}
