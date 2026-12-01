"use client";

import { useCallback, useEffect, useState } from "react";
import { authFetch } from "@/lib/clientAuth";
import { MailIcon, SaveIcon, RefreshCwIcon, MessageSquareTextIcon, CheckIcon } from "@animateicons/react/lucide";
import "./contact-admin.css";

const DEFAULTS = {
  displayName: "Shashidhara K", headline: "Get in touch with Learnix",
  intro: "Have a question, suggestion, or collaboration idea? Send a message and the Learnix team will get back to you.",
  email: "learnixp@gmail.com", phone: "+91 7760770725", location: "Belthangady, Mangalore, Karnataka, India",
  instagram: "https://www.instagram.com/learnix_89/", github: "", linkedin: "", website: "https://learnix.dev",
};
const FIELDS = [
  ["displayName", "Name"], ["headline", "Heading"], ["intro", "Introduction", "textarea"],
  ["email", "Contact email", "email"], ["phone", "Phone number"], ["location", "Location"],
  ["instagram", "Instagram URL", "url"], ["github", "GitHub URL", "url"], ["linkedin", "LinkedIn URL", "url"], ["website", "Website URL", "url"],
];

export default function ContactManager() {
  const [form, setForm] = useState(DEFAULTS);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await authFetch("/api/admin/contact", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load contact data.");
      setForm({ ...DEFAULTS, ...(data.contact || {}) });
      setMessages(data.contact?.messages || []);
    } catch (loadError) { setError(loadError.message); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const save = async (event) => {
    event.preventDefault(); setSaving(true); setError(""); setNotice("");
    try {
      const response = await authFetch("/api/admin/contact", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save contact details.");
      setForm({ ...DEFAULTS, ...data.contact });
      setMessages(data.contact?.messages || messages);
      setNotice("Contact page details saved.");
    } catch (saveError) { setError(saveError.message); }
    finally { setSaving(false); }
  };

  const markRead = async (messageId) => {
    try {
      const response = await authFetch("/api/admin/contact", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "mark-read", messageId }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update message.");
      setMessages((current) => current.map((message) => String(message._id) === String(messageId) ? { ...message, status: "read" } : message));
    } catch (markError) { setError(markError.message); }
  };

  return (
    <main className="contact-admin-page">
      <header className="contact-admin-heading"><span className="contact-admin-icon"><MailIcon size={22} /></span><div><p>LEARNIX ADMIN</p><h1>Contact page</h1><span>Manage public contact details and review messages sent by visitors.</span></div><button type="button" onClick={load} disabled={loading} aria-label="Refresh"><RefreshCwIcon size={17} />Refresh</button></header>
      {error && <p className="contact-admin-alert" role="alert">{error}</p>}
      {notice && <p className="contact-admin-notice" role="status">{notice}</p>}
      <section className="contact-admin-card">
        <div className="contact-admin-card-title"><div><h2>Public contact details</h2><p>These details appear on the Contact page and its social links.</p></div></div>
        {loading ? <div className="contact-admin-loading">Loading contact settings…</div> : <form className="contact-admin-form" onSubmit={save}>
          {FIELDS.map(([field, label, kind]) => <label key={field}><span>{label}{field === "email" && <b>*</b>}</span>{kind === "textarea" ? <textarea rows={4} maxLength={1000} value={form[field] || ""} onChange={(event) => setForm((current) => ({ ...current, [field]: event.target.value }))} /> : <input type={kind || "text"} required={field === "email"} maxLength={field === "intro" ? 1000 : 300} value={form[field] || ""} onChange={(event) => setForm((current) => ({ ...current, [field]: event.target.value }))} />}</label>)}
          <div className="contact-admin-form-footer"><span>Leave a social link blank to hide it from the public page.</span><button type="submit" disabled={saving}><SaveIcon size={16} />{saving ? "Saving…" : "Save changes"}</button></div>
        </form>}
      </section>

      <section className="contact-admin-card contact-admin-messages">
        <div className="contact-admin-card-title"><div><h2><MessageSquareTextIcon size={18} /> Visitor messages</h2><p>Messages from the public Contact page. Newest messages appear first.</p></div><span className="contact-admin-count">{messages.length} total</span></div>
        {loading ? <div className="contact-admin-loading">Loading messages…</div> : messages.length ? <div className="contact-admin-message-list">{[...messages].reverse().map((message) => <article className={`contact-admin-message ${message.status === "read" ? "is-read" : "is-new"}`} key={message._id}>
          <div className="contact-admin-message-top"><div><strong>{message.name}</strong><a href={`mailto:${message.email}`}>{message.email}</a></div><span>{message.createdAt ? new Date(message.createdAt).toLocaleString() : ""}</span></div>
          {message.phone && <a className="contact-admin-message-phone" href={`tel:${message.phone}`}>{message.phone}</a>}
          <p>{message.message}</p>
          {message.status !== "read" && <button type="button" onClick={() => markRead(message._id)}><CheckIcon size={14} />Mark as read</button>}
        </article>)}</div> : <div className="contact-admin-empty">No messages yet.</div>}
      </section>
    </main>
  );
}
