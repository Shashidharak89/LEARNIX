"use client";

import { useEffect, useRef, useState } from "react";
import "./styles/DownloadAppBanner.css";

const BASE = "/download-app/";
const STORE = "https://play.google.com/store/apps/details?id=com.shashidharak.learnix";
const WIDTH = 320, HEIGHT = 590;
const CAMERA = { position: [1.35, 3.4, 9], target: [0, 1.53, .12], height: 4.15 };
const FALLBACK_CORNERS = [[543.62085, 109.09515], [853.33734, 137.69229], [523.01880, 692.67444]];
const OWNERS = new Set(["Phone", "Books", "Sheet", "Pens", "PlayLogo"]);

function safeStore(value) {
  try {
    const url = new URL(value);
    if (url.protocol === "https:" && url.hostname === "play.google.com" &&
      url.pathname === "/store/apps/details" && url.searchParams.get("id") === "com.shashidharak.learnix") return url.href;
  } catch { /* Official listing remains available. */ }
  return STORE;
}

function PlayMark({ className }) {
  return <svg className={className} viewBox="0 0 32 34" aria-hidden="true" focusable="false">
    <path fill="#4285F4" d="M2 2 2 32 17 17Z" /><path fill="#34A853" d="M2 2 23 13 17 17Z" />
    <path fill="#EA4335" d="M2 32 17 17 23 21Z" /><path fill="#FBBC04" d="M23 13 31 17 23 21 17 17Z" />
  </svg>;
}
function SmallIcon({ type }) {
  return <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {type === "phone" ? <><rect x="6" y="2" width="12" height="20" rx="3" /><path d="M10 18h4" /></> : type === "file" ? <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h6" /></> : <><path d="M7 18h-1a4 4 0 0 1-1-8 7 7 0 0 1 13-2 5 5 0 0 1 0 10h-1M12 19V10M8 14l4-4 4 4" /></>}
  </svg>;
}

// This is a simulated install. The HTML is never baked into a GPU texture.
function PhoneScreen({ screenRef, link, version, onEngage }) {
  const [mode, setMode] = useState("install");
  const timer = useRef(null);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  function install() {
    if (mode !== "install") return;
    onEngage();
    setMode("installing");
    timer.current = window.setTimeout(() => setMode("open"), 2600);
  }
  return <div className="lrx5-screen" ref={screenRef}>
    <div className="lrx5-screen-camera" aria-hidden="true" />
    <div className="lrx5-screen-store"><PlayMark />Google Play</div>
    <div className="lrx5-screen-app"><img src={`${BASE}learnix-icon.png`} alt="" /><div><strong>Learnix</strong><span>Learn smarter</span></div></div>
    <div className="lrx5-screen-demo">Interactive install demo</div>
    <div className="lrx5-screen-action">
      {mode === "open" ? <a href={link} target="_blank" rel="noopener noreferrer" className="lrx5-screen-button lrx5-screen-done" aria-label="Open Learnix on Google Play"><span aria-hidden="true">✓</span> Open ↗</a> :
        <button type="button" className={`lrx5-screen-button ${mode === "installing" ? "is-installing" : ""}`} onClick={install} disabled={mode === "installing"}>
          {mode === "installing" ? <><span className="lrx5-screen-progress" aria-hidden="true" /><span className="lrx5-screen-button-label">Installing demo…</span></> : "Install"}
        </button>}
      <span className="lrx5-screen-status" role="status" aria-live="polite">{mode === "open" ? "Preview complete · open Play Store" : mode === "installing" ? "Simulating installation…" : "Preview only · opens Play Store"}</span>
    </div>
    <div className="lrx5-screen-list"><span>Study notes</span><span>Question papers</span><span>Practice tools</span></div>
    {version && <span className="lrx5-screen-version">v{version}</span>}
    <div className="lrx5-screen-home" aria-hidden="true" />
  </div>;
}

function PocketScene({ link, version }) {
  const host = useRef(null), screen = useRef(null), motion = useRef(null);
  const [state, setState] = useState("loading");
  useEffect(() => {
    const mount = host.current, overlay = screen.current;
    if (!mount || !overlay) return;
    let dead = false, failed = false, started = false, renderer, scene, camera, gltfRoot, frame = 0, loadObserver, viewObserver, resizeObserver;
    let visible = true, loaded = false, active = false, hovered = null, last = 0, elapsed = 0, ambientUntil = 0;
    let size = { w: 0, h: 0 }, remove = [], items = {}, poses = {}, clicks = {}, hoverValues = {};
    let T, ray, pointer, meshes = [], phone, reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const resources = new Set();
    const abort = new AbortController();
    const listen = (el, name, fn, opts) => { el.addEventListener(name, fn, opts); remove.push(() => el.removeEventListener(name, fn, opts)); };
    function applyOverlay(p0, p1, p2) {
      overlay.style.transform = `matrix(${(p1[0] - p0[0]) / WIDTH},${(p1[1] - p0[1]) / WIDTH},${(p2[0] - p0[0]) / HEIGHT},${(p2[1] - p0[1]) / HEIGHT},${p0[0]},${p0[1]})`;
      overlay.style.visibility = "visible";
    }
    function fallbackOverlay() {
      if (!size.w || !size.h) return;
      applyOverlay(...FALLBACK_CORNERS.map(([x, y]) => [x * size.w / 1080, y * size.h / 840]));
    }
    function projectScreen() {
      if (!phone || !camera) return;
      phone.updateWorldMatrix(true, false);
      const pts = [[-.795, 1.475, .164], [.795, 1.475, .164], [-.795, -1.475, .164]].map(v => {
        const p = new T.Vector3(...v).applyMatrix4(phone.matrixWorld).project(camera);
        return [(p.x + 1) * size.w / 2, (1 - p.y) * size.h / 2];
      });
      applyOverlay(...pts);
    }
    function disposeRoot(root) {
      root?.traverse(o => {
        if (!o.isMesh) return;
        resources.add(o.geometry);
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
          if (!m) continue; resources.add(m);
          Object.values(m).forEach(v => { if (v?.isTexture) resources.add(v); });
        }
      });
    }
    function dispose() {
      cancelAnimationFrame(frame); frame = 0; active = false;
      disposeRoot(scene); for (const r of resources) r.dispose?.(); resources.clear();
      if (renderer) { renderer.domElement.removeEventListener("webglcontextlost", contextLost); renderer.dispose(); renderer.domElement.remove(); renderer = undefined; }
    }
    function fallback(error) {
      if (dead || failed) return;
      failed = true; loaded = false; abort.abort(); dispose(); fallbackOverlay(); setState("fallback");
      console.warn("[Learnix Pocket Studio] 3D unavailable; using fallback.", error);
    }
    function contextLost(e) { e.preventDefault(); fallback(new Error("WebGL context lost")); }
    function resize() {
      const r = mount.getBoundingClientRect(); size = { w: r.width, h: r.height };
      if (!size.w || !size.h) return;
      if (!loaded || !renderer) { fallbackOverlay(); return; }
      const aspect = size.w / size.h, h = CAMERA.height / 2;
      camera.left = -h * aspect; camera.right = h * aspect; camera.top = h; camera.bottom = -h; camera.updateProjectionMatrix();
      renderer.setSize(size.w, size.h, false); draw();
    }
    let lastShadowUpdate = -Infinity;
    function draw() {
      if (dead || !loaded || !renderer || !size.w || !size.h) return;
      const now = window.performance.now();
      if (!active || now - lastShadowUpdate >= 100) {
        renderer.shadowMap.needsUpdate = true;
        lastShadowUpdate = now;
      }
      renderer.render(scene, camera); projectScreen();
    }
    function save(name) {
      const o = gltfRoot.getObjectByName(name);
      if (!o) throw new Error(`Missing model node: ${name}`);
      items[name] = o; poses[name] = { p: o.position.clone(), r: o.rotation.clone(), s: o.scale.clone() };
    }
    function pose(name, dx = 0, dy = 0, dz = 0, rx = 0, ry = 0, rz = 0, scale = 1) {
      const o = items[name], b = poses[name]; if (!o || !b) return;
      o.position.set(b.p.x + dx, b.p.y + dy, b.p.z + dz); o.rotation.set(b.r.x + rx, b.r.y + ry, b.r.z + rz, b.r.order); o.scale.copy(b.s).multiplyScalar(scale);
    }
    function wake(duration = 1600) {
      if (!loaded || dead || failed || reduced.matches || !visible || document.hidden) return;
      ambientUntil = Math.max(ambientUntil, performance.now() + duration);
      if (!active) { active = true; last = 0; frame = requestAnimationFrame(tick); }
    }
    function clickOwner(owner) {
      if (!loaded || reduced.matches || !owner) return;
      clicks[owner] = performance.now(); wake(2200);
    }
    function tick(now) {
      frame = 0;
      if (dead || failed || !loaded || !visible || document.hidden || reduced.matches) { active = false; return; }
      if (last && now - last < 1000 / 30) { frame = requestAnimationFrame(tick); return; }
      const dt = last ? Math.min(.065, (now - last) / 1000) : .033; last = now; elapsed += dt;
      const fade = Math.min(1, Math.max(0, (ambientUntil - now) / 450));
      for (const name of OWNERS) hoverValues[name] = T.MathUtils.damp(hoverValues[name] || 0, hovered === name ? 1 : 0, 6, dt);
      const h = n => hoverValues[n] || 0;
      const pulse = n => { const t = (now - (clicks[n] ?? -1e8)) / 1450; return t >= 0 && t <= 1 ? Math.sin(Math.PI * t) ** 2 : 0; };
      const t = elapsed; const phonePulse = pulse("Phone");
      // Only the selected object's group or descendants move. Phone overlay follows its world transform.
      pose("Phone", 0, .018 * Math.sin(t * 1.7) * fade + .035 * phonePulse, 0, .025 * h("Phone"), .055 * h("Phone") + .055 * phonePulse, -.035 * phonePulse);
      const b = pulse("Books"), bh = h("Books");
      // Top sheet rests on the top book: fan horizontally instead of lifting the cover through it.
      pose("Book0", -.09 * b, 0, .04 * b, 0, -.06 * b, 0);
      pose("Book1", .10 * b, 0, -.025 * b, 0, .10 * b, 0);
      pose("Book2", 0, 0, .06 * bh + .10 * b, 0, -.035 * bh - .055 * b, 0);
      const sheet = pulse("Sheet"); pose("Sheet", 0, .025 * h("Sheet") + .07 * sheet, 0, -.05 * h("Sheet") - .065 * sheet, 0, .025 * sheet);
      for (let i = 0; i < 3; i++) { const u = (now - (clicks.Sheet ?? -1e8) - i * 130) / 720; const p = u >= 0 && u <= 1 ? Math.sin(Math.PI * u) : 0; pose(`Check${i}`, 0, 0, .018 * p, 0, 0, 0, 1 + .20 * p); }
      const pp = pulse("Pens"); for (let i = 0; i < 3; i++)pose(`Pen${i}`, 0, .025 * Math.sin(t * 1.8 + i) * fade + .035 * h("Pens") + .10 * pp, 0, 0, 0, .035 * h("Pens") * Math.sin(t * 2 + i) + .085 * pp * Math.sin(t * 8 + i));
      const l = pulse("PlayLogo"), lh = h("PlayLogo"); pose("PlayLogo", 0, .035 * Math.sin(t * 1.65) * fade + .055 * lh + .12 * l, 0, 0, .065 * lh + .22 * l, .045 * l);
      const spread = .035 * lh + .12 * l; pose("PlayBlue", -spread, 0, 0); pose("PlayGreen", 0, spread, 0); pose("PlayRed", 0, -spread, 0); pose("PlayYellow", spread, 0, 0);
      // Soft contact shadows move only in opacity, not expensive shadow maps.
      if (items.PlayShadow) items.PlayShadow.material.opacity = .28 * (1 - .35 * l - .20 * lh);
      draw();
      const settling = Object.values(hoverValues).some(v => v > .005);
      if (now < ambientUntil || hovered || settling || Object.values(clicks).some(v => now - v < 1600)) frame = requestAnimationFrame(tick);
      else { active = false; for (const n of Object.keys(poses)) pose(n); if (items.PlayShadow) items.PlayShadow.material.opacity = .28; draw(); }
    }
    function pick(e) {
      if (!loaded || !renderer || !camera) return null;
      const r = renderer.domElement.getBoundingClientRect(); if (!r.width || !r.height) return null;
      pointer.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(pointer, camera);
      for (const hit of ray.intersectObjects(meshes, false)) { let o = hit.object; while (o && !OWNERS.has(o.name)) o = o.parent; if (o) return o.name; }
      return null;
    }
    function installShadows() {
      const c = document.createElement("canvas"); c.width = c.height = 96; const ctx = c.getContext("2d");
      const g = ctx.createRadialGradient(48, 48, 3, 48, 48, 48); g.addColorStop(0, "rgba(35,52,82,0.8)"); g.addColorStop(.45, "rgba(35,52,82,0.42)"); g.addColorStop(1, "rgba(35,52,82,0)"); ctx.fillStyle = g; ctx.fillRect(0, 0, 96, 96);
      const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; resources.add(tex);
      for (const [name, x, z, w, h, opacity] of [["BookShadow", -1.14, .06, 2.7, 1.65, .40], ["PhoneShadow", .77, .02, 2.0, .75, .36], ["PensShadow", 1.95, .50, 1.1, .95, .34], ["PlayShadow", -1.88, 1.03, 1.4, .9, .28]]) {
        const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex, transparent: true, opacity, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, .004, z); scene.add(m); items[name] = m;
      }
    }
    async function init() {
      if (dead || failed || started) return;
      started = true; loadObserver?.disconnect();
      try {
        const modules = await Promise.all([import("three"), import("three/addons/loaders/GLTFLoader.js")]); T = modules[0]; const { GLTFLoader } = modules[1];
        if (dead) return;
        // No mobile/device-memory heuristic. Try the actual WebGL renderer first.
        renderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = T.PCFShadowMap;
        renderer.shadowMap.autoUpdate = false;
        renderer.setClearColor(0xffffff, 0); renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5)); renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.NoToneMapping;
        renderer.domElement.className = "lrx5-canvas"; renderer.domElement.setAttribute("aria-hidden", "true"); renderer.domElement.addEventListener("webglcontextlost", contextLost); mount.appendChild(renderer.domElement);
        scene = new T.Scene(); camera = new T.OrthographicCamera(-2.67, 2.67, 2.075, -2.075, .1, 50); camera.position.set(...CAMERA.position); camera.lookAt(...CAMERA.target);
        scene.add(new T.HemisphereLight(0xffffff, 0xc4d5eb, 1.25));
        const key = new T.DirectionalLight(0xffffff, 1.85); key.position.set(-3, 6, 5); key.castShadow = true;
        key.shadow.mapSize.set(1024, 1024);
        Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: .1, far: 17 });
        key.shadow.camera.updateProjectionMatrix();
        key.shadow.normalBias = .009;
        key.shadow.bias = -.00015;
        resources.add(key.shadow);
        scene.add(key);
        const ground = new T.Mesh(new T.PlaneGeometry(18, 18),
          new T.ShadowMaterial({ color: 0x36475e, opacity: .23, depthWrite: false }));
        ground.rotation.x = -Math.PI / 2;
        ground.position.y = -.005;
        ground.receiveShadow = true;
        scene.add(ground);
        const fill = new T.DirectionalLight(0xe3efff, .45); fill.position.set(5, 2, -3); scene.add(fill);
        const res = await fetch(`${BASE}pocket-study.glb`, { signal: abort.signal }); if (!res.ok) throw new Error(`GLB HTTP ${res.status}: ${res.url}`);
        const bytes = await res.arrayBuffer(); if (dead || failed) return;
        const gltf = await new GLTFLoader().parseAsync(bytes, BASE); gltfRoot = gltf.scene;
        if (dead || failed) { disposeRoot(gltfRoot); for (const r of resources) r.dispose?.(); resources.clear(); return; }
        scene.add(gltfRoot);
        gltfRoot.traverse(object => {
          if (!object.isMesh) return;
          object.castShadow = true;
          object.receiveShadow = true;
          meshes.push(object);
        });
        for (const n of [...OWNERS, "Book0", "Book1", "Book2", "Check0", "Check1", "Check2", "Pen0", "Pen1", "Pen2", "PlayBlue", "PlayGreen", "PlayRed", "PlayYellow"]) save(n);
        phone = items.Phone; ray = new T.Raycaster(); pointer = new T.Vector2(); installShadows();
        let lastPick = 0; const canvas = renderer.domElement;
        listen(canvas, "pointermove", e => { if (e.pointerType === "touch" || performance.now() - lastPick < 65) return; lastPick = performance.now(); hovered = pick(e); canvas.style.cursor = hovered ? "pointer" : "default"; wake(900); });
        listen(canvas, "pointerleave", () => { hovered = null; wake(800); });
        listen(canvas, "click", e => clickOwner(pick(e)));
        loaded = true; resize(); if (!size.w || !size.h) throw new Error("3D container has zero dimensions");
        setState("ready"); wake(4600);
      } catch (e) { if (!dead && !failed) fallback(e); }
    }
    motion.current = () => { hovered = null; clickOwner("Phone"); };
    resizeObserver = new ResizeObserver(resize); resizeObserver.observe(mount); resize();
    viewObserver = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (!visible) { cancelAnimationFrame(frame); frame = 0; active = false; hovered = null; } else wake(1100); }); viewObserver.observe(mount);
    loadObserver = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) init(); }, { rootMargin: "220px" }); loadObserver.observe(mount);
    listen(document, "visibilitychange", () => { if (document.hidden) { cancelAnimationFrame(frame); frame = 0; active = false; hovered = null; } else wake(1100); });
    listen(reduced, "change", () => { if (reduced.matches) { cancelAnimationFrame(frame); frame = 0; active = false; hovered = null; for (const n of Object.keys(poses)) pose(n); if (items.PlayShadow) items.PlayShadow.material.opacity = .28; draw(); } else wake(1800); });
    return () => { dead = true; abort.abort(); motion.current = null; loadObserver?.disconnect(); viewObserver?.disconnect(); resizeObserver?.disconnect(); remove.forEach(f => f()); dispose(); };
  }, []);
  return <div className="lrx5-visual">
    <div className={`lrx5-stage ${state === "ready" ? "is-ready" : ""}`} ref={host}>
      <img className="lrx5-fallback" src={`${BASE}pocket-study.webp`} alt="Study desk with a smartphone, stacked books, checklist, pencils and Google Play logo" loading="lazy" decoding="async" />
      <PhoneScreen screenRef={screen} link={link} version={version} onEngage={() => motion.current?.()} />
    </div>
  </div>;
}

export default function DownloadAppBanner() {
  const [appInfo, setAppInfo] = useState({ link: STORE, version: "" });
  useEffect(() => {
    const ctrl = new AbortController(); let alive = true;
    fetch("/api/app-info", { signal: ctrl.signal }).then(r => { if (!r.ok) throw new Error(`App info HTTP ${r.status}`); return r.json(); }).then(d => { if (alive) setAppInfo({ link: safeStore(d?.link), version: typeof d?.version === "string" ? d.version.replace(/^v/i, "").slice(0, 24) : "" }); }).catch(e => { if (e.name !== "AbortError") console.warn("[Learnix] Using official Play Store fallback", e); });
    return () => { alive = false; ctrl.abort(); };
  }, []);
  return <section className="lrx5-banner" aria-label="Download Learnix Android app">
    <div className="lrx5-content">
      <div className="lrx5-eyebrow"><SmallIcon type="phone" /> Learnix for Android</div>
      <h2>Take learning <span>with you.</span></h2>
      <p className="lrx5-description">Your notes, question papers and study tools, right in your pocket.</p>
      <div className="lrx5-features"><span><SmallIcon type="file" /> Notes &amp; papers</span><span><SmallIcon type="upload" /> Instant uploads</span></div>
      <a className="lrx5-cta" href={appInfo.link} target="_blank" rel="noopener noreferrer"><PlayMark /><span><small>Get it on</small><strong>Google Play</strong>{appInfo.version && <small className="lrx5-version">Version · v{appInfo.version}</small>}</span><span className="lrx5-arrow" aria-hidden="true">↗</span></a>
    </div>
    <PocketScene link={appInfo.link} version={appInfo.version} />
  </section>;
}
