"use client";

import { useEffect, useState } from "react";
import { MailIcon, PhoneIcon, MapPinIcon, InstagramIcon, GithubIcon, LinkedinIcon, GlobeIcon, SendIcon, CircleCheckIcon } from "@animateicons/react/lucide";
import "./contact.css";

const EMPTY_CONTACT = {
  displayName: "Shashidhara K",
  headline: "Get in touch with Learnix",
  intro: "Have a question, suggestion, or collaboration idea? Send a message and the Learnix team will get back to you.",
  email: "learnixp@gmail.com",
  phone: "+91 7760770725",
  location: "Belthangady, Mangalore, Karnataka, India",
  instagram: "https://www.instagram.com/learnix_89/",
  github: "",
  linkedin: "",
  website: "https://learnix.dev",
};

function ContactDetail({ Icon, label, value, href }) {
  if (!value) return null;
  return (
    <div className="contact-detail">
      <span className="contact-detail-icon"><Icon size={18} /></span>
      <span className="contact-detail-copy"><span>{label}</span>{href ? <a href={href}>{value}</a> : <strong>{value}</strong>}</span>
    </div>
  );
}

function safeExternalUrl(value) {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.href : "";
  } catch { return ""; }
}

export default function ContactClient() {
  const [contact, setContact] = useState(EMPTY_CONTACT);
  const [form, setForm] = useState({ name: "", email: "", phone: "", message: "", website: "" });
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState(null);

  useEffect(() => {
    fetch("/api/contact", { cache: "no-store" })
      .then((response) => response.json())
      .then((data) => { if (data.contact) setContact({ ...EMPTY_CONTACT, ...data.contact }); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const update = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  const submit = async (event) => {
    event.preventDefault();
    setSending(true);
    setResult(null);
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not send your message.");
      setResult({ type: "success", text: data.message || "Your message has been sent." });
      setForm({ name: "", email: "", phone: "", message: "", website: "" });
    } catch (error) {
      setResult({ type: "error", text: error.message });
    } finally {
      setSending(false);
    }
  };

  const socials = [
    ["Instagram", InstagramIcon, safeExternalUrl(contact.instagram)],
    ["GitHub", GithubIcon, safeExternalUrl(contact.github)],
    ["LinkedIn", LinkedinIcon, safeExternalUrl(contact.linkedin)],
    ["Website", GlobeIcon, safeExternalUrl(contact.website)],
  ].filter(([, , href]) => href);

  return (
    <main className="contact-page">
      <header className="contact-hero">
        <span className="contact-eyebrow">LEARNIX · CONTACT</span>
        <h1>Let’s build something <span>great together.</span></h1>
        <p>Questions, feedback, or ideas? We’d love to hear from you.</p>
      </header>

      <section className="contact-grid" aria-label="Contact Learnix">
        <article className="contact-card contact-info-card">
          <div className="contact-card-heading">
            <span className="contact-kicker">WE’RE HERE TO HELP</span>
            <h2>{contact.headline}</h2>
            <p>{contact.intro}</p>
          </div>
          <div className="contact-details">
            <ContactDetail Icon={MailIcon} label="EMAIL" value={contact.email} href={`mailto:${contact.email}`} />
            <ContactDetail Icon={PhoneIcon} label="PHONE" value={contact.phone} href={contact.phone ? `tel:${contact.phone.replace(/[^+\d]/g, "")}` : ""} />
            <ContactDetail Icon={MapPinIcon} label="LOCATION" value={contact.location} />
          </div>
          {socials.length > 0 && <div className="contact-socials"><h3>Connect with Learnix</h3><div>{socials.map(([label, Icon, href]) => <a key={label} href={href} target="_blank" rel="noreferrer" aria-label={label} title={label}><Icon size={18} /></a>)}</div></div>}
          {loading && <span className="contact-loading-note">Loading contact details…</span>}
        </article>

        <article className="contact-card contact-form-card">
          <span className="contact-kicker">SEND A NOTE</span>
          <h2>Send a message</h2>
          <form onSubmit={submit}>
            <label className="contact-honeypot" aria-hidden="true">Website<input tabIndex={-1} autoComplete="off" name="website" value={form.website} onChange={update} /></label>
            <label><span>Full name <b>*</b></span><input required maxLength={100} name="name" autoComplete="name" placeholder="Your name" value={form.name} onChange={update} /></label>
            <label><span>Email address <b>*</b></span><input required type="email" maxLength={254} name="email" autoComplete="email" placeholder="you@example.com" value={form.email} onChange={update} /></label>
            <label><span>Phone number <small>Optional</small></span><input type="tel" maxLength={30} name="phone" autoComplete="tel" placeholder="+91" value={form.phone} onChange={update} /></label>
            <label><span>Your message <b>*</b></span><textarea required maxLength={3000} rows={5} name="message" placeholder="How can we help?" value={form.message} onChange={update} /></label>
            {result && <p className={`contact-form-result is-${result.type}`} role={result.type === "error" ? "alert" : "status"}>{result.type === "success" && <CircleCheckIcon size={17} />}{result.text}</p>}
            <button className="contact-submit" type="submit" disabled={sending}>{sending ? "Sending…" : "Send message"}<SendIcon size={17} /></button>
          </form>
        </article>
      </section>
    </main>
  );
}
