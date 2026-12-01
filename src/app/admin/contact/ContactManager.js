"use client";

import { useCallback, useEffect, useState } from "react";
import { authFetch } from "@/lib/clientAuth";
import { MailIcon, PhoneIcon, MapPinIcon, InstagramIcon, GlobeIcon } from "@animateicons/react/lucide";
import "./contact-admin.css";

const PUBLIC_CONTACT_DETAILS = [
  { label: "Contact email", value: "learnixp@gmail.com", Icon: MailIcon, href: "mailto:learnixp@gmail.com" },
  { label: "Phone number", value: "+91 7760770725", Icon: PhoneIcon, href: "tel:+917760770725" },
  { label: "Location", value: "Belthangady, Mangalore, Karnataka, India", Icon: MapPinIcon },
  { label: "Instagram", value: "@learnix_89", Icon: InstagramIcon, href: "https://www.instagram.com/learnix_89/" },
  { label: "Website", value: "learnix.dev", Icon: GlobeIcon, href: "https://learnix.dev" },
];

export default function ContactManager() {
  const [messages, setMessages] = useState([]);
  const [total, setTotal] = useState(0);
  const [unread, setUnread] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingId, setUpdatingId] = useState("");

  const loadMessages = useCallback(async (pageNumber = 1) => {
    setLoading(true);
    setError("");
    try {
      const response = await authFetch(`/api/admin/contact?page=${pageNumber}&limit=20`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load contact messages.");
      setMessages(data.messages || []);
      setTotal(data.total || 0);
      setUnread(data.unread || 0);
      setPage(data.page || pageNumber);
      setTotalPages(data.totalPages || 1);
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadMessages(1); }, [loadMessages]);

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

  return (
    <main className="contact-admin-page">
      <header className="contact-admin-heading">
        <span className="contact-admin-icon"><MailIcon size={22} /></span>
        <div><p>LEARNIX ADMIN</p><h1>Contact page</h1><span>Public details and messages sent by visitors.</span></div>
      </header>
      <section className="contact-admin-card">
        <div className="contact-admin-card-title"><div><h2>Public contact details</h2><p>These details are currently maintained directly in the Contact page.</p></div></div>
        <div className="contact-admin-readonly-grid">
          {PUBLIC_CONTACT_DETAILS.map(({ label, value, Icon, href }) => <article key={label} className="contact-admin-readonly-item"><span><Icon size={17} /></span><div><small>{label}</small>{href ? <a href={href} target={href.startsWith("http") ? "_blank" : undefined} rel={href.startsWith("http") ? "noreferrer" : undefined}>{value}</a> : <strong>{value}</strong>}</div></article>)}
        </div>
        <p className="contact-admin-static-note">Public details are hardcoded on the Contact page. Visitor messages are stored here for the admin team.</p>
      </section>
      <section className="contact-admin-card contact-admin-inbox">
        <div className="contact-admin-card-title">
          <div><h2>Visitor messages</h2><p>{total} total messages · {unread} unread</p></div>
          <button type="button" className="contact-admin-refresh" onClick={() => loadMessages(page)} disabled={loading}>Refresh</button>
        </div>
        {error && <p className="contact-admin-error" role="alert">{error}</p>}
        {loading ? <div className="contact-admin-empty">Loading messages…</div> : messages.length ? <div className="contact-admin-inbox-list">
          {messages.map((message) => <article className={`contact-admin-inbox-message ${message.status === "read" ? "is-read" : "is-new"}`} key={message._id}>
            <div className="contact-admin-inbox-top"><div><strong>{message.name}</strong><a href={`mailto:${message.email}`}>{message.email}</a></div><time>{formatDate(message.createdAt)}</time></div>
            {message.phone && <a className="contact-admin-inbox-phone" href={`tel:${message.phone.replace(/[^+\d]/g, "")}`}>{message.phone}</a>}
            <p>{message.message}</p>
            {message.status === "new" && <button type="button" onClick={() => markRead(message._id)} disabled={updatingId === String(message._id)}>{updatingId === String(message._id) ? "Saving…" : "Mark as read"}</button>}
          </article>)}
          {totalPages > 1 && <div className="contact-admin-pagination"><button type="button" disabled={page <= 1 || loading} onClick={() => loadMessages(page - 1)}>Previous</button><span>Page {page} of {totalPages}</span><button type="button" disabled={page >= totalPages || loading} onClick={() => loadMessages(page + 1)}>Next</button></div>}
        </div> : <div className="contact-admin-empty">No contact messages yet.</div>}
      </section>
    </main>
  );
}
