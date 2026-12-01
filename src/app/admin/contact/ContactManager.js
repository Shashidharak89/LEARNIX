"use client";

import { useCallback, useEffect, useState } from "react";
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
  const [error, setError] = useState("");
  const [updatingId, setUpdatingId] = useState("");
  const [search, setSearch] = useState("");
  const [expandedIds, setExpandedIds] = useState(() => new Set());

  const loadMessages = useCallback(async (pageNumber = 1, searchTerm = "") => {
    setLoading(true);
    setError("");
    try {
      const params = new window.URLSearchParams({ page: String(pageNumber), size: String(PAGE_SIZE), search: searchTerm });
      const response = await authFetch(`/api/admin/contact?${params.toString()}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load contact messages.");
      setMessages(data.messages || []);
      setTotal(data.total || 0);
      setUnread(data.unread || 0);
      setPage(data.page || pageNumber);
      setTotalPages(data.totalPages || 1);
      setExpandedIds(new Set());
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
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
        <div className="contact-admin-search-heading"><div><span>MESSAGE SEARCH</span><h2>Find a message</h2></div><button type="button" className="contact-admin-refresh" onClick={() => loadMessages(page, search.trim())} disabled={loading}><RefreshCwIcon size={15} />Refresh</button></div>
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
            <div className="contact-admin-inbox-top"><div className="contact-admin-sender"><span className="contact-admin-avatar">{String(message.name || "?").trim().slice(0, 1).toUpperCase()}</span><div><strong>{message.name}</strong><a href={`mailto:${message.email}`}>{message.email}</a></div></div><div className="contact-admin-message-meta"><time>{formatDate(message.createdAt)}</time><span className={`contact-admin-status ${message.status === "read" ? "is-read" : "is-new"}`}>{message.status === "read" ? "Read" : "New"}</span></div></div>
            {message.phone && <a className="contact-admin-inbox-phone" href={`tel:${message.phone.replace(/[^+\d]/g, "")}`}>{message.phone}</a>}
            {expandedIds.has(String(message._id)) && <div className="contact-admin-message-content">{message.message}</div>}
            <div className="contact-admin-message-actions"><button type="button" className="contact-admin-view-message" onClick={() => toggleExpanded(message._id)}>{expandedIds.has(String(message._id)) ? <><EyeOffIcon size={14} />Hide message</> : <><EyeIcon size={14} />View message</>}</button>{message.status === "new" && <button type="button" className="contact-admin-mark-read" onClick={() => markRead(message._id)} disabled={updatingId === String(message._id)}>{updatingId === String(message._id) ? "Saving…" : <><CheckIcon size={14} />Mark as read</>}</button>}</div>
          </article>)}
          <div className="contact-admin-pagination"><button type="button" disabled={page <= 1 || loading} onClick={() => loadMessages(page - 1, search.trim())}>Previous</button><span>Page {page} of {totalPages}</span><button type="button" disabled={page >= totalPages || loading} onClick={() => loadMessages(page + 1, search.trim())}>Next</button></div>
        </div> : <div className="contact-admin-empty">{search ? `No messages found for “${search}”.` : "No contact messages yet."}</div>}
      </section>
    </main>
  );
}
