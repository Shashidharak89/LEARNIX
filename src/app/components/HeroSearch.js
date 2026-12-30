"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import CatalogResults, { countMatches } from "./CatalogResults";
import { FiSearch, FiArrowRight, FiX } from "react-icons/fi";
import { authFetch } from "@/lib/clientAuth";
import "./styles/HeroSearch.css";

const MODEL = "/resource-finder.glb";
const POSTER = "/resource-finder.webp";
const SUGGESTIONS = [
  "Data Structures & Algorithms", "Machine Learning", "Operating Systems",
  "Computer Networks", "DBMS", "Software Engineering",
  "Mathematics", "Placement preparation", "Question papers", "Lab manuals",
];

// The placeholder is a suggestion, never the actual input value.
function useSearchSuggestion(paused) {
  const [cursor, setCursor] = useState({ index: 0, length: 0, deleting: false });
  const [reduced, setReduced] = useState(false);
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotion = () => setReduced(media.matches);
    const syncVisibility = () => setVisible(!document.hidden);
    syncMotion(); syncVisibility();
    media.addEventListener("change", syncMotion);
    document.addEventListener("visibilitychange", syncVisibility);
    return () => {
      media.removeEventListener("change", syncMotion);
      document.removeEventListener("visibilitychange", syncVisibility);
    };
  }, []);
  const suggestion = SUGGESTIONS[cursor.index];
  useEffect(() => {
    if (paused || reduced || !visible) return;
    const atEnd = cursor.length === suggestion.length;
    const atStart = cursor.length === 0;
    const delay = cursor.deleting ? (atStart ? 200 : 35) : (atEnd ? 1800 : 65);
    const timer = setTimeout(() => {
      setCursor(current => {
        if (current.deleting && current.length === 0) return {
          index: (current.index + 1) % SUGGESTIONS.length, length: 1, deleting: false,
        };
        if (!current.deleting && current.length === suggestion.length) return { ...current, deleting: true };
        return { ...current, length: current.length + (current.deleting ? -1 : 1) };
      });
    }, delay);
    return () => clearTimeout(timer);
  }, [cursor, suggestion, paused, reduced, visible]);
  return { suggestion, placeholder: paused || reduced ? suggestion : suggestion.slice(0, cursor.length) || "Search a topic…" };
}
const TIPS = {
  Folder: "Explore a topic, not just a filename.",
  Notes: "Try searching with your subject name.",
  Magnifier: "A little curiosity goes a long way.",
  Spark: "Small discoveries build big ideas.",
  BubbleBlue: "One topic at a time.",
  BubbleGold: "Keep learning something new.",
};

// Decorative WebGL artwork. No search functionality depends on it.
function FinderArt({ searching }) {
  const host = useRef(null);
  const [ready, setReady] = useState(false);
  const [tip, setTip] = useState("");
  const tipTimer = useRef(null);
  const searchingRef = useRef(searching);
  const wakeRef = useRef(null);
  useEffect(() => { searchingRef.current = searching; wakeRef.current?.(); }, [searching]);
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    // Use the lightweight poster on touch screens, reduced-motion and data-saving devices.
    if (matchMedia("(prefers-reduced-motion: reduce), (pointer: coarse)").matches || navigator.connection?.saveData) return;
    let dead = false, visible = false, initializing = false, stop = () => { };
    async function init() {
      if (dead || initializing) return;
      initializing = true;
      let renderer, loaded, scene, observer, frame = 0;
      let removeListeners = () => { };
      const dispose = root => {
        const geo = new Set(), mats = new Set(), textures = new Set();
        root?.traverse(o => { if (o.geometry) geo.add(o.geometry); if (o.material) for (const m of [].concat(o.material)) { mats.add(m); for (const v of Object.values(m)) if (v?.isTexture) textures.add(v); } });
        textures.forEach(t => t.dispose()); mats.forEach(m => m.dispose()); geo.forEach(g => g.dispose());
      };
      stop = () => { cancelAnimationFrame(frame); frame = 0; removeListeners(); observer?.disconnect(); dispose(loaded); renderer?.dispose(); renderer?.domElement.remove(); wakeRef.current = null; };
      try {
        const [THREE, { GLTFLoader }] = await Promise.all([import("three"), import("three/addons/loaders/GLTFLoader.js")]);
        if (dead) return;
        renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        renderer.setClearColor(0x000000, 0);
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.NoToneMapping;
        renderer.domElement.setAttribute("aria-hidden", "true");
        el.appendChild(renderer.domElement);
        scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(28, 1.25, .1, 40);
        camera.position.set(2.4, 2.6, 8.8); camera.lookAt(-.02, .05, 0);
        scene.add(new THREE.HemisphereLight(0xffffff, 0xdde9fa, 1.05));
        const key = new THREE.DirectionalLight(0xffffff, 1.8); key.position.set(-3, 5, 7); scene.add(key);
        const fill = new THREE.DirectionalLight(0xffffff, .35); fill.position.set(4, 1, 3); scene.add(fill);
        const gltf = await new GLTFLoader().loadAsync(MODEL);
        if (dead) { dispose(gltf.scene); return; }
        loaded = gltf.scene; scene.add(loaded);
        const groups = Object.keys(TIPS).map(name => loaded.getObjectByName(name)).filter(Boolean);
        const objects = groups.map(group => ({ group, position: group.position.clone(), rotation: group.rotation.clone(), lift: 0, tilt: 0 }));
        const hits = new THREE.Raycaster(), pointer = new THREE.Vector2();
        let hover = null, clicked = null, clickAt = 0, last = 0, idleSince = 0, frozenUntil = 0;
        const canvas = renderer.domElement;
        function render(now) {
          frame = 0;
          if (dead || !visible || document.hidden) { last = 0; return; }
          const dt = last ? Math.min((now - last) / 1000, .05) : 1 / 60; last = now;
          const blend = 1 - Math.exp(-3.5 * dt); // slow ~1-second easing, frame-rate independent
          const elapsed = (now - clickAt) / 1000;
          const pulse = clicked && elapsed < 1.8 ? Math.sin(Math.PI * elapsed / 1.8) : 0;
          let moving = false;
          for (const o of objects) {
            const isHover = o.group === hover, isClick = o.group === clicked;
            const searchLift = searchingRef.current && o.group.name === "Magnifier" ? .12 : 0;
            const target = (isHover ? .20 : 0) + (isClick ? .28 * pulse : 0) + searchLift;
            const angle = (isHover ? .10 : 0) + (isClick ? .30 * pulse : 0);
            o.lift += (target - o.lift) * blend; o.tilt += (angle - o.tilt) * blend;
            o.group.position.copy(o.position); o.group.position.y += o.lift;
            o.group.rotation.copy(o.rotation); o.group.rotation.y += o.tilt;
            if (Math.abs(target - o.lift) + Math.abs(angle - o.tilt) > .001) moving = true;
          }
          if (elapsed >= 1.8) clicked = null;
          renderer.render(scene, camera);
          if (moving || clicked) { idleSince = 0; frame = requestAnimationFrame(render); }
          else if (!idleSince) { idleSince = now; frame = requestAnimationFrame(render); }
          else { last = 0; }
        }
        function wake() { if (!frame && visible && !dead && !document.hidden) { idleSince = 0; frame = requestAnimationFrame(render); } }
        wakeRef.current = wake;
        function resize() {
          const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return;
          renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); wake();
        }
        function pick(e) {
          const r = canvas.getBoundingClientRect(); if (!r.width || !r.height) return null;
          pointer.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2);
          hits.setFromCamera(pointer, camera);
          const hit = hits.intersectObjects(groups, true)[0];
          let node = hit?.object; while (node && !groups.includes(node)) node = node.parent;
          return node || null;
        }
        function move(e) { const hit = pick(e); const now = performance.now(); if (hit || now > frozenUntil) { if (hit && hit !== hover) frozenUntil = now + 300; hover = hit; } canvas.style.cursor = hover ? "pointer" : "default"; wake(); }
        function leave() { hover = null; canvas.style.cursor = "default"; wake(); }
        function click(e) { const hit = pick(e); if (!hit) return; clicked = hit; clickAt = performance.now(); setTip(TIPS[hit.name]); clearTimeout(tipTimer.current); tipTimer.current = setTimeout(() => setTip(""), 4200); wake(); }
        function contextLost(e) { e.preventDefault(); visible = false; cancelAnimationFrame(frame); frame = 0; setReady(false); }
        function contextRestored() { visible = true; setReady(true); resize(); }
        canvas.addEventListener("pointermove", move); canvas.addEventListener("pointerleave", leave); canvas.addEventListener("click", click);
        canvas.addEventListener("webglcontextlost", contextLost); canvas.addEventListener("webglcontextrestored", contextRestored);
        document.addEventListener("visibilitychange", wake);
        removeListeners = () => { canvas.removeEventListener("pointermove", move); canvas.removeEventListener("pointerleave", leave); canvas.removeEventListener("click", click); canvas.removeEventListener("webglcontextlost", contextLost); canvas.removeEventListener("webglcontextrestored", contextRestored); document.removeEventListener("visibilitychange", wake); };
        observer = new ResizeObserver(resize); observer.observe(el); resize(); renderer.render(scene, camera); setReady(true); wake();
      } catch (err) { if (!dead) { stop(); setReady(false); console.warn("Resource finder artwork fallback:", err); } }
    }
    const io = new IntersectionObserver(entries => { visible = entries[0].isIntersecting; if (visible) { init(); wakeRef.current?.(); } }, { rootMargin: "120px" });
    io.observe(el);
    return () => { dead = true; io.disconnect(); clearTimeout(tipTimer.current); stop(); };
  }, []);
  return <div className="lrf-art" aria-hidden="true">
    <div className="lrf-art-halo" />
    <div className="lrf-art-shadow" />
    <img className={`lrf-poster ${ready ? "lrf-poster--hidden" : ""}`} src={POSTER} alt="" width={625} height={500} loading="lazy" decoding="async" />
    <div className={`lrf-canvas ${ready ? "lrf-canvas--ready" : ""}`} ref={host} />
    {tip && <span key={tip} className="lrf-art-tip">{tip}</span>}
  </div>;
}

export default function HeroSearch() {
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const { suggestion, placeholder } = useSearchSuggestion(focused || Boolean(query) || loading);
  const [searchTerm, setSearchTerm] = useState("");
  const [error, setError] = useState("");
  const inputRef = useRef(null);
  const serial = useRef(0);
  const abort = useRef(null);
  const mounted = useRef(false);
  const doSearch = useCallback(async (raw, updateUrl = true, fillInput = true) => {
    const term = raw.trim(); if (!term) { inputRef.current?.focus(); return; }
    const id = ++serial.current;
    abort.current?.abort(); const controller = new AbortController(); abort.current = controller;
    if (fillInput) setQuery(term); setSearchTerm(term); setLoading(true); setError(""); setResults(null);
    if (updateUrl) { const url = new URL(window.location.href); url.searchParams.set("q", term); if (url.href !== window.location.href) window.history.pushState(window.history.state, "", url); }
    try {
      const res = await authFetch(`/api/hero-search?q=${encodeURIComponent(term)}&from=home`, { signal: controller.signal });
      if (!res.ok) throw new Error("Search failed");
      const data = await res.json();
      if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("Invalid search response");
      if (mounted.current && id === serial.current) setResults(data);
    } catch (err) {
      if (mounted.current && id === serial.current && err.name !== "AbortError") setError("Couldn't complete your search. Please try again.");
    } finally { if (mounted.current && id === serial.current) setLoading(false); }
  }, []);
  const reset = useCallback((updateUrl = true) => {
    ++serial.current; abort.current?.abort(); setQuery(""); setResults(null); setSearchTerm(""); setError(""); setLoading(false);
    if (updateUrl) { const url = new URL(window.location.href); url.searchParams.delete("q"); if (url.href !== window.location.href) window.history.pushState(window.history.state, "", url); inputRef.current?.focus(); }
  }, []);
  useEffect(() => {
    mounted.current = true;
    const sync = () => { const q = new URLSearchParams(window.location.search).get("q"); if (q?.trim()) doSearch(q, false); else reset(false); };
    sync(); window.addEventListener("popstate", sync);
    return () => { mounted.current = false; ++serial.current; abort.current?.abort(); window.removeEventListener("popstate", sync); };
  }, [doSearch, reset]);
  const total = countMatches(results);
  const pages = Array.isArray(results?.pages) ? results.pages : [];
  const hasResults = Boolean(results);
  return (
    <section className="lnx-search lrf" id="hero-search" aria-labelledby="lrf-title">
      <div className="lrf-intro">
        <div className="lrf-copy">
          <div className="lrf-heading">
            <h2 id="lrf-title">Quick Resource <span>Finder.</span></h2>
            <p className="lrf-subtitle">Find notes, papers and study materials.</p>
          </div>
          <form className="lrf-form" role="search" aria-label="Quick resource finder" onSubmit={e => {
            e.preventDefault();
            const typed = query.trim();
            doSearch(typed || suggestion, true, Boolean(typed));
          }}>
            <FiSearch className="lrf-input-icon" aria-hidden="true" />
            <input ref={inputRef} id="hero-search-input" className="lnx-search-input lrf-input" value={query} onChange={e => setQuery(e.target.value)} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} placeholder={placeholder} aria-label="Search Learnix" autoComplete="off" type="search" />
            {(query || searchTerm) && <button id="hero-search-clear-btn" type="button" className="lrf-clear" aria-label="Clear search" onClick={() => reset()}><FiX /></button>}
            <button id="hero-search-btn" type="submit" className="lrf-submit" disabled={loading} aria-label={query.trim() ? "Search" : `Search suggested topic: ${suggestion}`}>{loading ? <span className="lrf-spinner" aria-hidden="true" /> : <><span>Search</span><FiArrowRight className="lrf-submit-arrow" aria-hidden="true" /><FiSearch className="lrf-submit-search" aria-hidden="true" /></>}</button>
          </form>
        </div>
        <FinderArt searching={loading} />
      </div>
      <div className="lrf-live" role="status" aria-live="polite">{loading ? `Searching for ${searchTerm}…` : hasResults ? `${total} resource matches and ${pages.length} page shortcuts for ${searchTerm}.` : ""}</div>
      {(loading || error || hasResults) && <div className="lrf-results" aria-busy={loading}>
        {loading ? <div className="lrf-state"><span className="lrf-loader" /> Finding resources for <strong>{searchTerm}</strong>…</div> : error ? <div className="lrf-state" role="alert"><p>{error}</p><button type="button" onClick={() => doSearch(searchTerm, true, Boolean(query.trim()))}>Try again <FiArrowRight /></button></div> : <>
          <CatalogResults results={results} searchTerm={searchTerm} />
          <a href={`/search?q=${encodeURIComponent(searchTerm)}`}>View all search results</a>
        </>}
      </div>}
    </section>
  );
}
