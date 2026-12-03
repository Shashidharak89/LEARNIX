"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  SearchIcon, BookOpenIcon, UsersIcon, SmartphoneIcon, ArrowRightIcon,
  ShieldCheckIcon, FolderIcon, BellIcon, FileTextIcon, BookOpenTextIcon,
} from "@animateicons/react/lucide";
import "./styles/HeroSection.css";
import StudyUniverse from "./StudyUniverse";

const PLAY_STORE_URL = "https://play.google.com/store/apps/details?id=com.shashidharak.learnix";
const EXPLORE_ITEMS = [
  { label: "Explore Resources", href: "/resources", Icon: FolderIcon },
  { label: "Explore Updates", href: "/updates", Icon: BellIcon },
  { label: "Question Papers", href: "/qp", Icon: FileTextIcon },
  { label: "Study Materials", href: "/materials", Icon: BookOpenTextIcon },
];

function FeatCard({ Icon, title, desc, onClick, href, isExternal, tone = "blue" }) {
  const iconRef = useRef(null);
  const start = () => { if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) iconRef.current?.startAnimation?.(); };
  const stop = () => iconRef.current?.stopAnimation?.();
  const shared = { className: `lnxh-feature lnxh-feature-${tone}`, onMouseEnter: start, onMouseLeave: stop, onFocus: start, onBlur: stop };
  const inner = <><span className="lnxh-feature-icon" aria-hidden="true"><Icon ref={iconRef} size={22} /></span><span className="lnxh-feature-text"><strong>{title}</strong><span>{desc}</span></span><span className="lnxh-feature-arrow" aria-hidden="true">↗</span></>;
  if (onClick) return <button type="button" {...shared} onClick={onClick}>{inner}</button>;
  if (isExternal) return <a {...shared} href={href} target="_blank" rel="noopener noreferrer">{inner}</a>;
  return <Link {...shared} href={href}>{inner}</Link>;
}

function ExploreButton({ item, paused, onAdvance }) {
  const iconRef = useRef(null), arrowRef = useRef(null);
  const start = () => { if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) { iconRef.current?.startAnimation?.(); arrowRef.current?.startAnimation?.(); } };
  const stop = () => { iconRef.current?.stopAnimation?.(); arrowRef.current?.stopAnimation?.(); };
  return <Link href={item.href} className="lnxh-primary" onMouseEnter={start} onMouseLeave={stop} onFocus={start} onBlur={stop}>
    <span key={item.href} className="lnxh-progress" style={{ animationPlayState: paused ? "paused" : "running" }} onAnimationEnd={onAdvance} aria-hidden="true" />
    <span className="lnxh-primary-inner"><item.Icon ref={iconRef} size={19} /><span key={item.label} className="lnxh-cycle-label">{item.label}</span><ArrowRightIcon ref={arrowRef} size={19} className="lnxh-cta-arrow" /></span>
  </Link>;
}

export default function HeroSection() {
  const [idx, setIdx] = useState(0);
  const [loggedIn, setLoggedIn] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [reduced, setReduced] = useState(false);
  const shieldRef = useRef(null);
  useEffect(() => {
    function login() { try { setLoggedIn(Boolean(localStorage.getItem("usn"))); } catch { } }
    login(); window.addEventListener("storage", login); window.addEventListener("focus", login);
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(m.matches); update(); m.addEventListener("change", update);
    const visibility = () => setHidden(document.hidden); visibility(); document.addEventListener("visibilitychange", visibility);
    return () => { window.removeEventListener("storage", login); window.removeEventListener("focus", login); m.removeEventListener("change", update); document.removeEventListener("visibilitychange", visibility); };
  }, []);
  const advance = () => setIdx(i => (i + 1) % EXPLORE_ITEMS.length);
  const focusSearch = () => {
    const input = document.querySelector(".lnx-nav-search-input");
    if (input) { input.focus({ preventScroll: true }); input.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" }); }
  };
  const paused = hovered || focused || hidden || reduced;
  return (
    <section className="lnxh-hero" aria-labelledby="lnxh-heading">
      <div className="lnxh-inner">
        <div className="lnxh-grid">
          <div className="lnxh-left">
            <span className="lnxh-kicker"><span aria-hidden="true">✦</span> Built for students, by students</span>
            <h1 id="lnxh-heading" className="lnxh-title">Welcome to <span className="lnxh-brand">LEARNIX<span aria-hidden="true" className="lnxh-underline" /></span></h1>
            <p className="lnxh-slogan">Learn together. <span>Succeed together.</span></p>
            <p className="lnxh-subtitle">Find study materials, prepare for exams and share knowledge with your college community. Everything you need to learn better.</p>
            <div className="lnxh-features">
              <FeatCard Icon={SearchIcon} title="Find study material" desc="Notes, subjects & past papers." onClick={focusSearch} />
              <FeatCard Icon={BookOpenIcon} title="Exam & placement prep" desc="Prepare with useful resources." href="/qp" tone="yellow" />
              <FeatCard Icon={UsersIcon} title="Community sharing" desc="Share notes & help your peers." href="/updates" tone="yellow" />
              <FeatCard Icon={SmartphoneIcon} title="Practice on the app" desc="Quizzes & learning on the go." href={PLAY_STORE_URL} isExternal />
            </div>
            <div className="lnxh-ctas">
              <div className="lnxh-explore" onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)} onFocusCapture={() => setFocused(true)} onBlurCapture={e => { if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false); }}>
                <ExploreButton item={EXPLORE_ITEMS[idx]} paused={paused} onAdvance={advance} />
                <div className="lnxh-cycle-controls" aria-label="Explore destinations">
                  {EXPLORE_ITEMS.map((item, i) => <button type="button" key={item.href} className="lnxh-dot" aria-label={item.label} aria-pressed={idx === i} onClick={() => setIdx(i)} />)}
                </div>
              </div>
              <Link className="lnxh-secondary" href={loggedIn ? "/learn" : "/login"}>{loggedIn ? "Start Learning" : "Login / Register"}<span aria-hidden="true">↗</span></Link>
            </div>
            <div className="lnxh-disclaimer" onMouseEnter={() => { if (!reduced) shieldRef.current?.startAnimation?.(); }} onMouseLeave={() => shieldRef.current?.stopAnimation?.()}><ShieldCheckIcon ref={shieldRef} size={17} aria-hidden="true" /><span>We support original &amp; permitted content. See <Link href="/terms">Terms</Link>, <Link href="/privacy-policy">Privacy</Link>, or <Link href="/report-content">report content</Link>.</span></div>
          </div>
          <div className="lnxh-right"><StudyUniverse /></div>
        </div>
      </div>
    </section>
  );
}
