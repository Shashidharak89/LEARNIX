"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  SearchIcon, BookOpenIcon, UsersIcon, SmartphoneIcon, ArrowRightIcon,
  ShieldCheckIcon, FolderIcon, BellIcon, FileTextIcon, BookOpenTextIcon,
} from "@animateicons/react/lucide";
import "./styles/HeroSection.css";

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

// The poster is visible until a capable device has loaded and framed the GLB.
function StudyUniverse() {
  const stage = useRef(null);
  const mount = useRef(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const el = stage.current, host = mount.current;
    if (!el || !host) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const desktop = window.matchMedia("(min-width: 769px) and (hover: hover) and (pointer: fine)");
    const connection = navigator.connection;
    if (!desktop.matches || motion.matches || connection?.saveData || (navigator.deviceMemory && navigator.deviceMemory <= 2)) return;
    let disposed = false, renderer, observer, resize, frame = 0, cleanup = () => { };
    let initialized = false;
    async function init() {
      if (initialized || disposed) return;
      initialized = true;
      try {
        const [THREE, { GLTFLoader }] = await Promise.all([import("three"), import("three/addons/loaders/GLTFLoader.js")]);
        if (disposed) return;
        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(34, 1, .1, 100);
        camera.position.set(0, 0, 10);
        try {
          renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power", stencil: false, depth: true });
        } catch { return; }
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
        renderer.setClearColor(0xffffff, 0);
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.24;
        host.appendChild(renderer.domElement);
        scene.add(new THREE.HemisphereLight(0xffffff, 0xb9cfee, 1.8));
        const key = new THREE.DirectionalLight(0xfff6df, 2.6); key.position.set(-3, 6, 7); scene.add(key);
        key.castShadow = true;
        key.shadow.mapSize.set(1024, 1024);
        key.shadow.camera.left = -5; key.shadow.camera.right = 5; key.shadow.camera.top = 5; key.shadow.camera.bottom = -5;
        const fill = new THREE.DirectionalLight(0xd4eaff, 1.1); fill.position.set(5, 2, -4); scene.add(fill);
        const gltf = await new GLTFLoader().loadAsync("/study-universe.glb");
        const model = gltf.scene;
        function release() {
          const geometries = new Set(), materials = new Set(), textures = new Set();
          model.traverse(o => { if (o.geometry) geometries.add(o.geometry); if (o.material) for (const m of [].concat(o.material)) materials.add(m); });
          materials.forEach(m => { Object.values(m).forEach(v => { if (v?.isTexture) textures.add(v); }); m.dispose(); });
          geometries.forEach(g => g.dispose()); textures.forEach(t => t.dispose());
        }
        if (disposed) { release(); return; }
        scene.add(model);
        model.updateMatrixWorld(true);
        const bounds = new THREE.Box3().setFromObject(model);
        const modelSize = bounds.getSize(new THREE.Vector3());
        const center = bounds.getCenter(new THREE.Vector3());
        const fit = 3.65 / Math.max(modelSize.x, modelSize.y, modelSize.z, 0.001);
        model.scale.setScalar(fit);
        model.position.set(-center.x * fit, -center.y * fit, -center.z * fit);
        model.updateMatrixWorld(true);
        let groundShadow;
        const floating = ["Book0", "Book1", "Book2", "Cap", "Document", "Brand", "Star", "Bubble1", "Bubble2", "Bubble3", "Ring"].map(name => model.getObjectByName(name)).filter(Boolean).map((node, i) => ({ node, i, base: node.position.clone(), rotation: node.rotation.clone(), velocity: new THREE.Vector3(), target: new THREE.Vector3(), projectedBase: new THREE.Vector3() }));
        let active = false, visible = true, last = 0, px = 0, py = 0;
        const pointer = new THREE.Vector2(), projected = new THREE.Vector3(), world = new THREE.Vector3();
        function render() { renderer.render(scene, camera); }
        function size() { const { width, height } = el.getBoundingClientRect(); if (!width || !height) return; renderer.setSize(width, height, false); camera.aspect = width / height; const vertical = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(34 / 2)) / Math.max(camera.aspect, .65)); const fov = Math.max(THREE.MathUtils.degToRad(34), vertical); camera.fov = THREE.MathUtils.radToDeg(fov); camera.position.set(0, 0, Math.max(7.2, 2.7 / Math.tan(fov / 2))); camera.lookAt(0, 0, 0); camera.updateProjectionMatrix(); render(); }
        function wake() { if (!frame && visible && !disposed && !document.hidden && !motion.matches) frame = window.requestAnimationFrame(tick); }
        function tick(now) {
          frame = 0;
          if (disposed || !visible || document.hidden || motion.matches) return;
          const dt = Math.min(2, last ? (now - last) / 16.667 : 1); last = now;
          let moving = false;
          model.rotation.y += ((active ? px * .13 : 0) - model.rotation.y) * Math.min(1, .10 * dt);
          model.rotation.x += ((active ? -py * .09 : 0) - model.rotation.x) * Math.min(1, .10 * dt);
          model.updateMatrixWorld(true);
          for (const p of floating) {
            p.target.copy(p.base);
            if (active) {
              // Project the resting location, not the moving mesh, for stable repulsion.
              world.copy(p.base); p.node.parent.localToWorld(world); projected.copy(world).project(camera);
              let dx = projected.x - pointer.x, dy = projected.y - pointer.y;
              const distance = Math.hypot(dx, dy); if (distance < .01) { dx = p.i % 2 ? .01 : -.01; dy = .01; }
              const norm = Math.hypot(dx, dy), force = Math.max(0, 1 - distance / .58) ** 2;
            p.target.x = THREE.MathUtils.clamp(p.target.x + dx / norm * force * .42, p.base.x - .28, p.base.x + .28);
            p.target.y = THREE.MathUtils.clamp(p.target.y + dy / norm * force * .34, p.base.y - .24, p.base.y + .24);
            p.target.z = THREE.MathUtils.clamp(p.target.z + force * .22, p.base.z - .18, p.base.z + .18);
            }
            p.velocity.x += (p.target.x - p.node.position.x) * .095 * dt;
            p.velocity.y += (p.target.y - p.node.position.y) * .095 * dt;
            p.velocity.z += (p.target.z - p.node.position.z) * .095 * dt;
            p.velocity.multiplyScalar(Math.pow(.82, dt)); p.node.position.addScaledVector(p.velocity, dt);
            p.node.rotation.z = p.rotation.z + (p.node.position.x - p.base.x) * .34;
            if (p.velocity.lengthSq() > 1e-6 || p.node.position.distanceToSquared(p.target) > 1e-6) moving = true;
          }
          render();
          const tilt = Math.abs(model.rotation.y - (active ? px * .13 : 0)) + Math.abs(model.rotation.x - (active ? -py * .09 : 0));
          if (moving || tilt > .001) wake(); else last = 0;
        }
        const move = e => { if (e.pointerType !== "mouse") return; const r = el.getBoundingClientRect(); px = (e.clientX - r.left) / r.width * 2 - 1; py = (e.clientY - r.top) / r.height * 2 - 1; pointer.set(px, -py); active = true; wake(); };
        const leave = () => { active = false; wake(); };
        const reset = () => { active = false; window.cancelAnimationFrame(frame); frame = 0; last = 0; model.rotation.set(0, 0, 0); for (const p of floating) { p.node.position.copy(p.base); p.node.rotation.copy(p.rotation); p.velocity.set(0, 0, 0); } render(); };
        const visibility = () => { if (document.hidden) { window.cancelAnimationFrame(frame); frame = 0; last = 0; } else wake(); };
        const contextLost = e => { e.preventDefault(); window.cancelAnimationFrame(frame); frame = 0; visible = false; setReady(false); };
        const mediaChange = () => { if (motion.matches) reset(); if (!desktop.matches) { visible = false; setReady(false); window.cancelAnimationFrame(frame); frame = 0; } else { visible = true; setReady(true); wake(); } };
        const floor = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 5.5), new THREE.ShadowMaterial({ opacity: .12 }));
        floor.position.z = -1.8; floor.receiveShadow = true; scene.add(floor); groundShadow = floor;
        model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        resize = new window.ResizeObserver(size); resize.observe(el);
        const view = new window.IntersectionObserver(([entry]) => { visible = entry.isIntersecting && desktop.matches; if (visible) wake(); else { window.cancelAnimationFrame(frame); frame = 0; last = 0; active = false; } }); view.observe(el);
        el.addEventListener("pointermove", move, { passive: true }); el.addEventListener("pointerleave", leave);
        document.addEventListener("visibilitychange", visibility); motion.addEventListener("change", mediaChange); desktop.addEventListener("change", mediaChange);
        renderer.domElement.addEventListener("webglcontextlost", contextLost);
        cleanup = () => { view.disconnect(); resize.disconnect(); el.removeEventListener("pointermove", move); el.removeEventListener("pointerleave", leave); document.removeEventListener("visibilitychange", visibility); motion.removeEventListener("change", mediaChange); desktop.removeEventListener("change", mediaChange); renderer.domElement.removeEventListener("webglcontextlost", contextLost); if (groundShadow) { groundShadow.geometry.dispose(); groundShadow.material.dispose(); } release(); };
        size(); setReady(true);
      } catch { if (!disposed) setReady(false); renderer?.dispose(); if (host) host.replaceChildren(); }
    }
    observer = new window.IntersectionObserver(([entry]) => { if (entry.isIntersecting) { observer.disconnect(); void init(); } }, { rootMargin: "100px" }); observer.observe(el);
    return () => { disposed = true; observer?.disconnect(); resize?.disconnect(); window.cancelAnimationFrame(frame); cleanup(); renderer?.dispose(); host.replaceChildren(); };
  }, []);
  return (
    <div className="lnxh-universe" ref={stage} aria-hidden="true">
      <div className="lnxh-art-halo" />
      <div className="lnxh-art-shadow" />
      <img className={`lnxh-art-poster ${ready ? "lnxh-art-hidden" : ""}`} src="/study-universe.webp" width="720" height="660" alt="" decoding="async" fetchPriority="high" />
      <div ref={mount} className={`lnxh-webgl ${ready ? "lnxh-webgl-ready" : ""}`} />
      <span className="lnxh-art-label lnxh-art-label-top"><span>✦</span> A little progress every day.</span>
      <span className="lnxh-art-label lnxh-art-label-bottom"><span>↗</span> Learn. Share. Grow.</span>
    </div>
  );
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
  const [auto, setAuto] = useState(true);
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
  const paused = !auto || hovered || focused || hidden || reduced;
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
                  {!reduced && <button type="button" className="lnxh-pause" aria-label={auto ? "Pause automatic cycling" : "Resume automatic cycling"} onClick={() => setAuto(v => !v)}>{auto ? "Ⅱ" : "▶"}</button>}
                </div>
              </div>
              <Link className="lnxh-secondary" href={loggedIn ? "/learn" : "/login"}>{loggedIn ? "Start Learning" : "Login / Register"}<span aria-hidden="true">↗</span></Link>
            </div>
            <p className="lnxh-disclaimer" onMouseEnter={() => { if (!reduced) shieldRef.current?.startAnimation?.(); }} onMouseLeave={() => shieldRef.current?.stopAnimation?.()}><ShieldCheckIcon ref={shieldRef} size={17} aria-hidden="true" /><span>We support original &amp; permitted content. See <Link href="/terms">Terms</Link>, <Link href="/privacy-policy">Privacy</Link>, or <Link href="/report-content">report content</Link>.</span></p>
          </div>
          <div className="lnxh-right"><StudyUniverse /></div>
        </div>
      </div>
    </section>
  );
}
