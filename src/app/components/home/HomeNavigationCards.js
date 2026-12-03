"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import "./styles/HomeNavigationCards.css";

const ITEMS = [
  { id: "learn", href: "/learn", label: "Learn", description: "Study modules, concept cards and daily quizzes.", color: "#EDF5FF" },
  { id: "materials", href: "/materials", label: "Materials", description: "Notes, summaries and study guides.", color: "#FFF8E8" },
  { id: "resources", href: "/resources", label: "Resources", description: "Academic projects, notes and solutions.", color: "#FFF7E2" },
  { id: "qp", href: "/qp", label: "Question Papers", description: "Practice with previous exam papers.", color: "#EFF6FF" },
  { id: "tools", href: "/tools", label: "Tools", description: "Document converters, quizzes and utilities.", color: "#F1F5FA" },
  { id: "help", href: "/help", label: "Help", description: "Guides and platform support.", color: "#E8FBF7" },
  { id: "workspace", href: "/workspace", label: "Workspace", description: "Saved materials and learning progress.", color: "#F3EFFF" },
  { id: "updates", href: "/updates", label: "Updates", description: "Academic announcements and updates.", color: "#FFF7DF" },
  { id: "keep", href: "/keep", label: "Keep", description: "Private notes, links and files.", color: "#EAF3FF", authRequired: true },
];
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

// Each model has a separate scene, but all share one WebGL context.
// Render into a small reusable buffer and copy to each icon's 2D canvas.
// React never re-renders on animation frames.
export default function HomeNavigationCards({ loggedIn }) {
  const rootRef = useRef(null);
  const canvases = useRef(new Map());
  const uid = useId();
  const input = useRef(new Map());
  const [escaped, setEscaped] = useState(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let dead = false, visible = false, running = false, contextLost = false, raf = 0;
    let renderer, THREE, resize, last = 0, clock = 0;
    const records = new Map();
    const release = (object) => {
      const geometries = new Set(), materials = new Set(), textures = new Set();
      object?.traverse((n) => {
        if (!n.isMesh) return;
        if (n.geometry) geometries.add(n.geometry);
        for (const m of (Array.isArray(n.material) ? n.material : [n.material])) {
          if (!m) continue;
          materials.add(m);
          for (const v of Object.values(m)) if (v?.isTexture) textures.add(v);
        }
      });
      textures.forEach(t => t.dispose()); materials.forEach(m => m.dispose()); geometries.forEach(g => g.dispose());
    };
    const size = () => {
      for (const r of records.values()) {
        const w = r.canvas.clientWidth || 96;
        const h = r.canvas.clientHeight || 96;
        const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
        r.canvas.width = Math.round(w * ratio);
        r.canvas.height = Math.round(h * ratio);
      }
    };
    function pose(r, t, dt, staticMode) {
      const state = input.current.get(r.id) || {};
      const active = !staticMode && (state.hover || state.focus);
      r.hover += ((active ? 1 : 0) - r.hover) * (1 - Math.exp(-5.2 * dt));
      const h = staticMode ? 0 : r.hover;
      if (active && !r.wasActive && t - r.enter >= 2.3) r.enter = t;
      r.wasActive = active;
      // A slow one-shot performance, blended into and out of the resting pose.
      const progress = clamp((t - r.enter) / 2.3, 0, 1);
      const flourish = Math.sin(Math.PI * progress);
      const wave = Math.sin(progress * Math.PI * 2);
      const idle = staticMode ? 0 : Math.sin(t * 1.35 + r.phase);
      const sway = staticMode ? 0 : Math.sin(t * 1.05 + r.phase);
      const px = staticMode ? 0 : (state.x || 0), py = staticMode ? 0 : (state.y || 0);
      r.root.position.set(0, .035 * idle + .13 * h, 0);
      r.root.rotation.set(.018 * sway - py * .07 * h, .05 * sway + px * .16 * h, .025 * idle);
      r.root.scale.setScalar(r.baseScale * (1 + .045 * h));
      // Reset named moving parts to their authored transform before composing motion.
      for (const p of r.parts) {
        const n = p.node;
        n.position.copy(p.position); n.rotation.copy(p.rotation); n.scale.copy(p.scale);
      }
      const part = (name, fn) => { for (const p of r.parts) if (p.node.name.startsWith(name)) fn(p.node, p); };
      switch (r.id) {
        case "learn":
          r.root.rotation.z += -.22 * flourish * h;
          r.root.rotation.y += .75 * flourish * h;
          part("tassel", (n) => { n.rotation.z += .22 * wave * h; n.position.x += .065 * wave * h; });
          part("spark", n => { n.rotation.z += .55 * flourish * h; n.position.y += .10 * flourish * h; });
          break;
        case "materials":
          // The entire top/middle book lifts; only the top cover hinges open.
          part("book1_", n => { n.position.y += .09 * flourish * h; });
          part("book2_", n => { n.position.y += .24 * flourish * h; n.position.x += .07 * flourish * h; });
          part("book2_cover1", n => { n.rotation.z += .30 * flourish * h; n.position.y += .085 * flourish * h; });
          r.root.rotation.y += .22 * wave * h;
          break;
        case "resources":
          part("paper_left", n => { n.position.y += .27 * flourish * h; n.rotation.z += .17 * flourish * h; });
          part("paper_right", n => { n.position.y += .20 * flourish * h; n.rotation.z -= .16 * flourish * h; });
          part("folder_front", n => { n.rotation.x -= .15 * flourish * h; });
          part("folder_label", n => { n.position.z += .04 * flourish * h; });
          r.root.rotation.y += .25 * wave * h;
          break;
        case "qp":
          if (!staticMode && r.enter >= 0 && progress < 1) r.root.rotation.y += Math.PI * 2 * (.5 - .5 * Math.cos(Math.PI * progress));
          part("back", n => { n.position.x -= .22 * flourish * h; n.rotation.z += .15 * flourish * h; });
          break;
        case "tools":
          r.root.rotation.z += .35 * wave * h;
          r.root.rotation.y += .40 * flourish * h;
          part("spark", n => { n.rotation.z += .8 * flourish * h; n.position.y += .11 * flourish * h; });
          break;
        case "help":
          r.root.rotation.y += .62 * wave * h;
          part("question", n => { n.position.z += .13 * flourish * h; });
          part("dot", n => { n.position.z += .13 * flourish * h; });
          part("spark", n => { n.rotation.z += .9 * flourish * h; });
          break;
        case "workspace":
          for (let j = 0; j < 3; j++) part(`bar${j}`, (n, p) => { const gain = .18 * Math.sin(Math.PI * clamp((progress - j * .09) / .75, 0, 1)) * h; n.scale.y = 1 + gain; n.position.y += (n.geometry.boundingBox?.getSize(r.temp).y || .4) * gain / 2; });
          r.root.rotation.y += .30 * flourish * h;
          break;
        case "updates":
          r.root.rotation.z += .32 * Math.sin(progress * Math.PI * 4) * flourish * h;
          part("clapper", n => { n.position.x += .13 * wave * h; });
          part("spark", n => { n.rotation.z += .8 * flourish * h; });
          break;
        case "keep":
          part("shackle", n => { n.position.y += .19 * flourish * h; n.position.x += .055 * flourish * h; });
          r.root.rotation.y += .55 * flourish * h;
          break;
      }
      r.shadow.scale.set(1 + .12 * h, 1 + .12 * h, 1);
      r.shadow.material.opacity = .18 - .055 * h;
    }
    function draw(now) {
      raf = 0;
      if (dead || contextLost || !renderer || !visible || document.hidden) { running = false; return; }
      const staticMode = motion.matches;
      const delta = last ? (now - last) / 1000 : 1 / 30;
      // 30 FPS cap; 2D surfaces remain small (typically 96 CSS px).
      if (last && delta < 1 / 31 && !staticMode) { raf = requestAnimationFrame(draw); return; }
      last = now;
      const dt = Math.min(delta, .08); if (!staticMode) clock += dt;
      for (const r of records.values()) {
        if (!r.canvas.isConnected) continue;
        pose(r, clock, dt, staticMode);
        const w = r.canvas.width, h = r.canvas.height;
        if (!w || !h) continue;
        const aspect = w / h, f = 1.63;
        r.camera.left = -f * aspect; r.camera.right = f * aspect;
        r.camera.top = f; r.camera.bottom = -f; r.camera.updateProjectionMatrix();
        if (renderer.domElement.width !== w || renderer.domElement.height !== h) renderer.setSize(w, h, false);
        renderer.render(r.scene, r.camera);
        r.ctx.clearRect(0, 0, w, h);
        r.ctx.drawImage(renderer.domElement, 0, 0, w, h);
        r.canvas.dataset.ready = "true";
      }
      if (!staticMode) raf = requestAnimationFrame(draw); else running = false;
    }
    function wake() {
      if (!renderer || dead || contextLost || !visible || document.hidden || running) return;
      running = true; last = 0; raf = requestAnimationFrame(draw);
    }
    function sleep() { cancelAnimationFrame(raf); raf = 0; running = false; }
    function refresh() { size(); sleep(); wake(); }
    const visibility = () => { if (document.hidden) sleep(); else wake(); };
    document.addEventListener("visibilitychange", visibility);
    motion.addEventListener?.("change", refresh);
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) { if (!renderer && !loading) init(); else wake(); } else sleep();
    }, { rootMargin: "80px" });
    let loading = false;
    async function init() {
      if (loading || dead) return; loading = true;
      try {
        const [three, { GLTFLoader }] = await Promise.all([import("three"), import("three/addons/loaders/GLTFLoader.js")]);
        if (dead) return; THREE = three;
        renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power", preserveDrawingBuffer: true });
        renderer.setPixelRatio(1); renderer.setClearColor(0x000000, 0);
        renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping;
        const shadowCanvas = document.createElement("canvas"); shadowCanvas.width = shadowCanvas.height = 64;
        const sx = shadowCanvas.getContext("2d");
        const grad = sx.createRadialGradient(32, 32, 2, 32, 32, 31); grad.addColorStop(0, "rgba(23,47,83,1)"); grad.addColorStop(1, "rgba(23,47,83,0)"); sx.fillStyle = grad; sx.fillRect(0, 0, 64, 64);
        const shadowTexture = new THREE.CanvasTexture(shadowCanvas); shadowTexture.colorSpace = THREE.SRGBColorSpace;
        // Store shared texture for disposal even if all model loads fail.
        renderer.userData = { shadowTexture };
        const loader = new GLTFLoader();
        await Promise.allSettled(ITEMS.map(async (item, i) => {
          const canvas = canvases.current.get(item.id), ctx = canvas?.getContext("2d");
          if (!canvas || !ctx) return;
          const gltf = await loader.loadAsync(`/navigations/${item.id}.glb`);
          if (dead) { release(gltf.scene); return; }
          const scene = new THREE.Scene();
          scene.add(new THREE.HemisphereLight(0xffffff, 0xc5d5e8, 1.25));
          const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(-3, 5, 5); scene.add(key);
          const fill = new THREE.DirectionalLight(0xffffff, .5); fill.position.set(4, 2, -3); scene.add(fill);
          const root = new THREE.Group(); root.add(gltf.scene); scene.add(root);
          const bounds = new THREE.Box3().setFromObject(gltf.scene);
          const center = bounds.getCenter(new THREE.Vector3()); gltf.scene.position.sub(center);
          const scale = 1.9 / Math.max(...bounds.getSize(new THREE.Vector3()).toArray()); root.scale.setScalar(scale);
          const camera = new THREE.OrthographicCamera(-1.63, 1.63, 1.63, -1.63, .1, 30); camera.position.set(2.7, 2, 6.7); camera.lookAt(0, 0, 0);
          const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.95, 1.55), new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, opacity: .18, depthWrite: false })); shadow.rotation.x = -Math.PI / 2; shadow.position.y = bounds.min.y - center.y - .08; scene.add(shadow);
          const parts = []; gltf.scene.traverse(n => { if (n.isMesh) { n.geometry.computeBoundingBox(); parts.push({ node: n, position: n.position.clone(), rotation: n.rotation.clone(), scale: n.scale.clone() }); } });
          records.set(item.id, { id: item.id, canvas, ctx, scene, root, camera, shadow, parts, temp: new THREE.Vector3(), phase: i * .87, baseScale: scale, hover: 0, enter: -3, wasActive: false });
          size(); wake();
        }));
        if (dead) return;
        resize = new ResizeObserver(refresh); resize.observe(root);
        renderer.domElement.addEventListener("webglcontextlost", lost);
        wake();
      } catch { if (!dead) sleep(); }
    }
    function lost(e) { e.preventDefault(); contextLost = true; sleep(); for (const r of records.values()) delete r.canvas.dataset.ready; }
    observer.observe(root);
    return () => {
      dead = true; sleep(); observer.disconnect(); resize?.disconnect();
      document.removeEventListener("visibilitychange", visibility); motion.removeEventListener?.("change", refresh);
      for (const r of records.values()) { release(r.root); r.shadow.geometry.dispose(); r.shadow.material.dispose(); delete r.canvas.dataset.ready; }
      if (renderer) { renderer.domElement.removeEventListener("webglcontextlost", lost); renderer.userData?.shadowTexture?.dispose(); renderer.dispose(); renderer.forceContextLoss(); }
    };
  }, []);

  const update = (id, patch) => input.current.set(id, { ...input.current.get(id), ...patch });
  return (
    <nav ref={rootRef} className="dash-lnx-grid lnxnav-shell" aria-label="Quick navigation">
      <div className="lnxnav-items">
        {ITEMS.map(item => {
          const href = item.authRequired && !loggedIn ? `/login?redirect=${encodeURIComponent(item.href)}` : item.href;
          return (
            <Link key={item.id} href={href}
              className="lnxnav-card" style={{ "--lnxnav-tint": item.color }} aria-describedby={`${uid}-${item.id}`}
              onPointerEnter={e => { if (e.pointerType !== "touch") { update(item.id, { hover: true }); setEscaped(null); } }}
              onPointerMove={e => { if (e.pointerType === "touch") return; const b = e.currentTarget.getBoundingClientRect(); update(item.id, { x: clamp((e.clientX - b.left) / b.width * 2 - 1, -1, 1), y: clamp((e.clientY - b.top) / b.height * 2 - 1, -1, 1) }); }}
              onPointerLeave={() => { update(item.id, { hover: false, x: 0, y: 0 }); setEscaped(null); }}
              onFocus={() => { update(item.id, { focus: true }); setEscaped(null); }} onBlur={() => { update(item.id, { focus: false }); setEscaped(null); }}
              onKeyDown={e => { if (e.key === "Escape") setEscaped(item.id); }}>
              <span className="lnxnav-art" aria-hidden="true">
                <canvas ref={el => { if (el) canvases.current.set(item.id, el); else canvases.current.delete(item.id); }} />
                <img src={`/navigations/${item.id}.webp`} alt="" width="240" height="240" decoding="async" loading="lazy" draggable="false" />
              </span>
              <span className="lnxnav-label">{item.label}</span>
              <span id={`${uid}-${item.id}`} className={`lnxnav-tip${escaped === item.id ? " lnxnav-tip-dismissed" : ""}`} role="tooltip">{item.description}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
