/* global URLSearchParams */
"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { FiAlertTriangle, FiCheck, FiExternalLink, FiFileText, FiRefreshCw, FiSearch, FiShield } from "react-icons/fi";
import { authFetch } from "@/lib/clientAuth";
import { provenanceStatusLabels } from "@/lib/content-provenance.mjs";
import "./content-provenance.css";

const sources = [
  ["article", "Published articles"],
  ["study-material", "Study materials"],
  ["question-paper", "University question papers"],
  ["resource", "Resources and notes"],
  ["update", "Campus updates and attachments"],
  ["coding-problem", "Learnix Code problems"],
  ["quiz-question", "Local quiz questions"],
  ["daily-quiz-question", "Daily quiz questions"],
  ["external-question-bank", "External question banks"],
];

const statusEntries = Object.entries(provenanceStatusLabels);
const display = (value) => value || "Not recorded";

function ReviewCard({ item, onSaved }) {
  const [status, setStatus] = useState(item.reviewStatus);
  const [sourceReference, setSourceReference] = useState(item.review?.sourceReference || "");
  const [attribution, setAttribution] = useState(item.review?.attribution || "");
  const [rightsBasis, setRightsBasis] = useState(item.review?.rightsBasis || "");
  const [notes, setNotes] = useState(item.review?.notes || "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const declarations = item.declarations || (item.declaration ? [item.declaration] : []);

  async function save(action = "save") {
    if (action === "restrict" && !window.confirm("Set this item to private using the existing visibility restriction? The content and file records will remain in place.")) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const result = await authFetch("/api/admin/content-provenance", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source: item.source, contentId: item.id, revision: item.revision, action,
          status: action === "restrict" ? "requires-administrator-action" : status,
          sourceReference, attribution, rightsBasis, notes }),
      });
      const data = await result.json().catch(() => ({}));
      if (!result.ok) throw new Error(data.error || "Could not save the review.");
      setStatus(data.item?.status || status);
      setMessage(action === "restrict" ? "Visibility set to private; the original record and files remain." : "Review saved.");
      onSaved?.();
    } catch (saveError) { setError(saveError.message); }
    finally { setBusy(false); }
  }

  return <article className="cpr-item">
    <div className="cpr-item-heading">
      <div>
        <h2>{item.title}</h2>
        <code>{item.source} · {item.id}</code>
      </div>
      <span className={`cpr-status cpr-status-${item.stale ? "pending-verification" : status}`}>
        {item.stale ? "Pending verification · source changed" : provenanceStatusLabels[status]}
      </span>
    </div>

    <dl className="cpr-facts">
      <div><dt>Contributor</dt><dd>{display(item.contributor)}</dd></div>
      <div><dt>Known source</dt><dd>{display(item.knownSource)}</dd></div>
      <div><dt>Visibility</dt><dd>{display(item.visibility)}</dd></div>
    </dl>
    <p className="cpr-available-attribution"><strong>Available attribution:</strong> {display(item.attribution)}</p>
    {item.excerpt && <p className="cpr-excerpt">{item.excerpt}</p>}

    {declarations.map((entry, index) => <div className="cpr-declaration" key={`${entry.declaredAt || "claim"}-${index}`}>
      <FiAlertTriangle aria-hidden="true" />
      <span>Contributor declaration: {display(entry.claimedBasis)}; source: {display(entry.contributorSource)}. This is not administrator verification.</span>
    </div>)}

    {item.assets?.length > 0 && <div className="cpr-assets">
      <strong>File and external links</strong>
      {item.assets.map((asset, index) => <div className="cpr-asset" key={`${asset.url}-${index}`}>
        <a href={asset.url} target="_blank" rel="noopener noreferrer">{asset.label} <FiExternalLink aria-hidden="true" /></a>
        <span>{asset.provider} · {asset.host}</span>
        <small>{asset.directAccess}</small>
      </div>)}
    </div>}

    <form className="cpr-form" onSubmit={(event) => { event.preventDefault(); save(); }}>
      <label>Review status
        <select value={status} onChange={(event) => setStatus(event.target.value)}>
          {statusEntries.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <label>Source or licence reference
        <input value={sourceReference} onChange={(event) => setSourceReference(event.target.value)} maxLength={1000} placeholder="URL, publication, licence, or permission record" />
      </label>
      <label>Attribution
        <input value={attribution} onChange={(event) => setAttribution(event.target.value)} maxLength={1000} placeholder="Creator, publisher, or rights holder" />
      </label>
      <label>Ownership or distribution permission basis
        <textarea value={rightsBasis} onChange={(event) => setRightsBasis(event.target.value)} maxLength={2000} rows={2} placeholder="Describe what was reviewed; avoid assumptions based on uploader identity." />
      </label>
      <label>Administrator review notes
        <textarea value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={4000} rows={3} placeholder="Evidence checked, remaining uncertainty, or follow-up action" />
      </label>
      <div className="cpr-actions">
        <button type="submit" disabled={busy}><FiCheck aria-hidden="true" /> {busy ? "Saving…" : "Save review"}</button>
        {item.source === "resource" || item.source === "update" ? <button type="button" className="cpr-restrict" disabled={busy} onClick={() => save("restrict")}><FiShield aria-hidden="true" /> Restrict to private</button> : null}
        {item.moderationPath && <Link href={item.moderationPath}>Open content manager <FiExternalLink aria-hidden="true" /></Link>}
      </div>
      {message && <p className="cpr-success" role="status">{message}</p>}
      {error && <p className="cpr-error" role="alert">{error}</p>}
    </form>
  </article>;
}

export default function ContentProvenanceReview() {
  const [source, setSource] = useState("article");
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [size] = useState(25);
  const [total, setTotal] = useState(null);
  const [totalPages, setTotalPages] = useState(null);
  const [nextCursor, setNextCursor] = useState(null);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [reviewCounts, setReviewCounts] = useState({});
  const cursorsRef = useRef({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const isCursorSource = source === "coding-problem";

  const load = useCallback(async () => {
    setLoading(true); setError("");
    const params = new URLSearchParams({ source, page: String(page), size: String(size) });
    if (query) params.set("search", query);
    if (isCursorSource && cursorsRef.current[page]) params.set("cursor", cursorsRef.current[page]);
    try {
      const result = await authFetch(`/api/admin/content-provenance?${params}`);
      const data = await result.json().catch(() => ({}));
      if (!result.ok) throw new Error(data.error || "Could not load the review inventory.");
      setItems(data.items || []); setTotal(data.total); setTotalPages(data.totalPages); setNextCursor(data.nextCursor || null); setReviewCounts(data.reviewCounts || {});
      if (isCursorSource && data.nextCursor) cursorsRef.current[page + 1] = data.nextCursor;
    } catch (loadError) { setError(loadError.message); setItems([]); }
    finally { setLoading(false); }
  }, [source, page, size, query, isCursorSource]);

  useEffect(() => { load(); }, [load]);
  const filteredItems = useMemo(() => statusFilter === "all" ? items : items.filter((item) => item.reviewStatus === statusFilter), [items, statusFilter]);

  function changeSource(value) { setSource(value); setPage(1); cursorsRef.current = {}; setStatusFilter("all"); }
  function submitSearch(event) { event.preventDefault(); setPage(1); cursorsRef.current = {}; setQuery(search.trim()); }

  return <main className="cpr-page">
    <header className="cpr-hero">
      <span className="cpr-eyebrow"><FiShield aria-hidden="true" /> ADMINISTRATOR REVIEW</span>
      <h1>Copyright &amp; content provenance</h1>
      <p>Review where academic content came from and what supports its distribution. Existing uploads remain unchanged until an administrator takes an explicit moderation action.</p>
      <div className="cpr-counts" aria-label="Saved review totals">
        {statusEntries.map(([key, label]) => <div key={key}><strong>{reviewCounts[key] || 0}</strong><span>{label}</span></div>)}
      </div>
    </header>

    <section className="cpr-controls" aria-label="Inventory filters">
      <label>Content collection
        <select value={source} onChange={(event) => changeSource(event.target.value)}>
          {sources.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </label>
      <form onSubmit={submitSearch}>
        <label htmlFor="cpr-search">Search this collection</label>
        <div><input id="cpr-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Title, author, source…" /><button type="submit"><FiSearch aria-hidden="true" /> Search</button></div>
      </form>
      <label>Review status on this page
        <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
          <option value="all">All statuses</option>
          {statusEntries.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </label>
    </section>

    {source === "external-question-bank" && <aside className="cpr-notice"><FiAlertTriangle aria-hidden="true" />External Firestore records and OpenTDB questions are listed at source level because Learnix does not persist a complete server-side copy or question-level contributor metadata.</aside>}
    {source === "coding-problem" && <aside className="cpr-notice"><FiAlertTriangle aria-hidden="true" />Learnix Code problems are read from DynamoDB in scan pages. Use Next results to continue the inventory.</aside>}
    {error && <p className="cpr-error cpr-load-error" role="alert">{error}</p>}
    {loading ? <div className="cpr-loading"><span /> Loading content inventory…</div> : filteredItems.length ? filteredItems.map((item) => <ReviewCard key={`${item.source}:${item.id}:${item.revision}`} item={item} onSaved={load} />) : <div className="cpr-empty"><FiFileText aria-hidden="true" /><h2>No items match this view</h2><p>Try another source, search term, or review status.</p></div>}

    {!loading && <nav className="cpr-pagination" aria-label="Inventory pages">
      <button type="button" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>Previous</button>
      <span>{total == null ? `Batch ${page}` : `Page ${page} of ${totalPages} · ${total} items`}</span>
      <button type="button" disabled={isCursorSource ? !nextCursor : page >= (totalPages || 1)} onClick={() => setPage((value) => value + 1)}><FiRefreshCw aria-hidden="true" /> Next results</button>
    </nav>}
    <p className="cpr-footnote">Default status is Pending verification. A contributor declaration is evidence of a claim, not a verified ownership or permission decision.</p>
  </main>;
}
