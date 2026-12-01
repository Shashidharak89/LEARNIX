"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { authFetch } from "@/lib/clientAuth";
import { MailIcon, SearchIcon, XIcon, EyeIcon, EyeOffIcon, CheckIcon, RefreshCwIcon } from "@animateicons/react/lucide";
import "./contact-admin.css";

const PAGE_SIZE = 20;

export default function ContactManager() {
  const [messages, setMessages] = useState([]);
  const [total, setTotal] = useState(0);
  const [unread, setUnread] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [updatingId, setUpdatingId] = useState("");
  const [search, setSearch] = useState("");
  const [expandedIds, setExpandedIds] = useState(() => new Set());
  const requestSequence = useRef(0);

  const loadMessages = useCallback(async (pageNumber = 1, searchTerm = "", append = false) => {
    const requestId = ++requestSequence.current;
    if (append) setLoadingMore(true);
    else setLoading(true);
    setError("");
    try {
      const params = new window.URLSearchParams({ page: String(pageNumber), size: String(PAGE_SIZE), search: searchTerm });
      const response = await authFetch(`/api/admin/contact?${params.toString()}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load contact messages.");
      if (requestId !== requestSequence.current) return;
      setMessages((current) => append ? [...current, ...(data.messages || [])] : (data.messages || []));
      setTotal(data.total || 0);
      setUnread(data.unread || 0);
      setPage(data.page || pageNumber);
      setTotalPages(data.totalPages || 1);
      if (!append) setExpandedIds(new Set());
    } catch (loadError) {
      if (requestId === requestSequence.current) setError(loadError.message);
    } finally {
      if (requestId === requestSequence.current) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => loadMessages(1, search.trim()), search ? 280 : 0);
    return () => clearTimeout(timer);
  }, [loadMessages, search]);

  const markRead = async (messageId) => {
    setUpdatingId(String(messageId));
    setError("");
    try {
      const response = await authFetch("/api/admin/contact", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messageId }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update the message.");
      setMessages((current) => current.map((item) => String(item._id) === String(messageId) ? { ...item, status: "read" } : item));
      setUnread((current) => Math.max(0, current - 1));
    } catch (markError) {
      setError(markError.message);
    } finally {
      setUpdatingId("");
    }
  };

  const formatDate = (value) => value ? new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "";
  const highlightText = (value) => {
    const text = String(value || "");
    const terms = search.trim().split(/\s+/).filter(Boolean);
    if (!terms.length) return text;
    const escaped = terms.map((term) => term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    const matcher = new RegExp(`(${escaped.join("|")})`, "gi");
    const matches = new Set(terms.map((term) => term.toLowerCase()));
    return text.split(matcher).map((part, index) => matches.has(part.toLowerCase())
      ? <mark className="contact-admin-search-highlight" key={`${index}-${part}`}>{part}</mark>
      : part);
  };
  const toggleExpanded = (messageId) => setExpandedIds((current) => {
    const next = new Set(current);
    if (next.has(String(messageId))) next.delete(String(messageId));
    else next.add(String(messageId));
    return next;
  });

  return (
    <main className="contact-admin-page">
      <header className="contact-admin-heading">
        <span className="contact-admin-icon"><MailIcon size={22} /></span>
        <div><p>LEARNIX ADMIN</p><h1>Contact inbox</h1><span>Review messages sent to the Learnix team.</span></div>
      </header>
      <section className="contact-admin-card contact-admin-search-card">
        <div className="contact-admin-search-heading"><div><span>MESSAGE SEARCH</span><h2>Find a message</h2></div><button type="button" className="contact-admin-refresh" onClick={() => loadMessages(1, search.trim())} disabled={loading}><RefreshCwIcon size={15} />Refresh</button></div>
        <label className="contact-admin-searchbox"><SearchIcon size={18} /><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, email, phone, or message…" aria-label="Search contact messages" />{search && <button type="button" onClick={() => setSearch("")} aria-label="Clear search"><XIcon size={16} /></button>}</label>
        <p className="contact-admin-search-hint">Search checks sender name, email, phone number, and message content.</p>
      </section>
      <section className="contact-admin-card contact-admin-inbox">
        <div className="contact-admin-card-title">
          <div><span className="contact-admin-section-eyebrow">INBOX</span><h2>Recent messages</h2><p>{total} matching · {unread} unread</p></div>
        </div>
        {error && <p className="contact-admin-error" role="alert">{error}</p>}
        {loading ? <div className="contact-admin-empty">Loading messages…</div> : messages.length ? <div className="contact-admin-inbox-list">
          {messages.map((message) => <article className={`contact-admin-inbox-message ${message.status === "read" ? "is-read" : "is-new"}`} key={message._id}>
            <div className="contact-admin-inbox-top"><div className="contact-admin-sender"><span className="contact-admin-avatar">{String(message.name || "?").trim().slice(0, 1).toUpperCase()}</span><div><strong>{highlightText(message.name)}</strong><a href={`mailto:${message.email}`}>{highlightText(message.email)}</a></div></div><div className="contact-admin-message-meta"><time>{formatDate(message.createdAt)}</time><span className={`contact-admin-status ${message.status === "read" ? "is-read" : "is-new"}`}>{message.status === "read" ? "Read" : "New"}</span></div></div>
            {message.phone && <a className="contact-admin-inbox-phone" href={`tel:${message.phone.replace(/[^+\d]/g, "")}`}>{highlightText(message.phone)}</a>}
            {expandedIds.has(String(message._id)) && <div className="contact-admin-message-content">{highlightText(message.message)}</div>}
            <div className="contact-admin-message-actions"><button type="button" className="contact-admin-view-message" onClick={() => toggleExpanded(message._id)}>{expandedIds.has(String(message._id)) ? <><EyeOffIcon size={14} />Hide message</> : <><EyeIcon size={14} />View message</>}</button>{message.status === "new" && <button type="button" className="contact-admin-mark-read" onClick={() => markRead(message._id)} disabled={updatingId === String(message._id)}>{updatingId === String(message._id) ? "Saving…" : <><CheckIcon size={14} />Mark as read</>}</button>}</div>
          </article>)}
          {page < totalPages && <div className="contact-admin-view-more-wrap"><button type="button" className="contact-admin-view-more" disabled={loadingMore} onClick={() => loadMessages(page + 1, search.trim(), true)}>{loadingMore ? <><RefreshCwIcon size={16} className="is-spinning" />Loading more…</> : `View more messages (${Math.max(0, total - messages.length)} remaining)`}</button></div>}
        </div> : <div className="contact-admin-empty">{search ? `No messages found for “${search}”.` : "No contact messages yet."}</div>}
      </section>
    </main>
  );
}
