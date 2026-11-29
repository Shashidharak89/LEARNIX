"use client";
import { useState } from "react";
import {
  CheckIcon,
  SlidersHorizontalIcon,
  XIcon,
  SearchIcon,
  PencilIcon,
  Trash2Icon,
} from "@animateicons/react/lucide";

export default function CategoryPicker({ categories, value, onChange, management = false, onEditCategory, onDeleteCategory }) {
  const [open, setOpen] = useState(false);
  const [filterSearch, setFilterSearch] = useState("");
  // Internal draft — only committed to parent on "Show results"
  const [draft, setDraft] = useState(new Set(value));

  function openPicker() {
    // Sync draft from current applied value every time the picker opens
    setDraft(new Set(value));
    setFilterSearch("");
    setOpen(true);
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
    setOpen(false);
  }

  function clearAll() {
    setDraft(new Set());
  }

  const filtered = categories.filter((c) =>
    c.name.toLowerCase().includes(filterSearch.toLowerCase())
  );

  const [deleteTarget, setDeleteTarget] = useState(null);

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

      {open && <div className="help-picker-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
        <div className="help-picker-inner">
          {/* Header */}
          <header className="help-picker-header">
            <h2 id="help-filter-heading" className="help-picker-title">
              Filter by category
            </h2>
            <button
              className="help-picker-close"
              aria-label="Close filter"
              onClick={() => setOpen(false)}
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
                <div className="help-choice-row" key={c.id}>
                  <button
                    type="button"
                    aria-pressed={draft.has(c.id)}
                    className={`help-choice-btn${draft.has(c.id) ? " is-selected" : ""}`}
                    onClick={() => toggleDraft(c.id)}
                  >
                    <span className="help-choice-name">{c.name}</span>
                    {draft.has(c.id) && <span className="help-choice-check"><CheckIcon size={14} /></span>}
                  </button>
                  {management && (
                    <>
                      <button type="button" className="help-choice-edit" aria-label={`Edit ${c.name}`} title={`Edit ${c.name}`} onClick={(event) => { event.stopPropagation(); onEditCategory(c); }}>
                        <PencilIcon size={15} />
                      </button>
                      <button type="button" className="help-choice-delete" aria-label={`Delete ${c.name}`} title={`Delete ${c.name}`} onClick={(event) => { event.stopPropagation(); setDeleteTarget(c); }}>
                        <Trash2Icon size={15} />
                      </button>
                    </>
                  )}
                </div>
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
      </div>}
      {deleteTarget && (
        <div className="help-picker-overlay help-confirm-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) setDeleteTarget(null); }}>
          <section className="help-delete-dialog" role="alertdialog" aria-modal="true" aria-labelledby="help-delete-title">
            <header className="help-picker-header"><h2 id="help-delete-title" className="help-picker-title">Delete “{deleteTarget.name}”?</h2><button type="button" className="help-picker-close" aria-label="Close confirmation" onClick={() => setDeleteTarget(null)}><XIcon size={16}/></button></header>
            <p>This category can only be deleted when it has no guides.</p>
            <footer className="help-picker-footer"><button type="button" className="help-picker-clear" onClick={() => setDeleteTarget(null)}>Cancel</button><button type="button" className="help-picker-apply help-picker-delete" onClick={() => { onDeleteCategory(deleteTarget); setDeleteTarget(null); }}>Continue to delete</button></footer>
          </section>
        </div>
      )}
    </>
  );
}
