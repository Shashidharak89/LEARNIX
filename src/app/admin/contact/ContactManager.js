"use client";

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
  return (
    <main className="contact-admin-page">
      <header className="contact-admin-heading">
        <span className="contact-admin-icon"><MailIcon size={22} /></span>
        <div><p>LEARNIX ADMIN</p><h1>Contact page</h1><span>Review the public contact information shown to visitors.</span></div>
      </header>
      <section className="contact-admin-card">
        <div className="contact-admin-card-title"><div><h2>Public contact details</h2><p>These details are currently maintained directly in the Contact page.</p></div></div>
        <div className="contact-admin-readonly-grid">
          {PUBLIC_CONTACT_DETAILS.map(({ label, value, Icon, href }) => <article key={label} className="contact-admin-readonly-item"><span><Icon size={17} /></span><div><small>{label}</small>{href ? <a href={href} target={href.startsWith("http") ? "_blank" : undefined} rel={href.startsWith("http") ? "noreferrer" : undefined}>{value}</a> : <strong>{value}</strong>}</div></article>)}
        </div>
        <p className="contact-admin-static-note">Visitor messages open in the visitor’s email app and are not stored in Learnix.</p>
      </section>
    </main>
  );
}
