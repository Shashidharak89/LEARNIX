"use client";

import { useEffect, useRef, useState } from "react";
import { FaGooglePlay } from "react-icons/fa";
import { FiFileText as FileText, FiUploadCloud as CloudUpload, FiSmartphone as Smartphone, FiPause as Pause, FiPlay as Play, FiArrowUpRight as ArrowUpRight, FiRotateCw as RotateCw } from "react-icons/fi";
import "./styles/DownloadAppBanner.css";

const ASSETS = "/download-app/";
const STORE = "https://play.google.com/store/apps/details?id=com.shashidharak.learnix";

// Accept only HTTPS Google Play destinations from the existing app-info API.
function storeLink(value) {
  try {
    const url = new URL(value);
    if (url.protocol === "https:" && url.hostname === "play.google.com" &&
      url.pathname === "/store/apps/details" &&
      url.searchParams.get("id") === "com.shashidharak.learnix") return url.href;
  } catch { /* API unavailable: use the official listing */ }
  return STORE;
}

function PocketStudy() {
  const stage = useRef(null);
  const mount = useRef(null);
  const motion = useRef({ x: 0, y: 0, hover: false, paused: false, action: 0 });
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [quiz, setQuiz] = useState(false);
  const [visible, setVisible] = useState(false);
  const quizRef = useRef(false);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => { setReduced(media.matches); motion.current.paused = media.matches || paused; };
    sync(); media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, [paused]);

  useEffect(() => {
    const node = stage.current;
    if (!node) return;
    if (!("IntersectionObserver" in window)) { setVisible(true); return; }
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { rootMargin: "160px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // Lazily create exactly one renderer; retain it while off-screen, but stop its loop.
  const visibleRef = useRef(false);
  const redraw = useRef(null);
  useEffect(() => { visibleRef.current = visible; redraw.current?.(); }, [visible]);
  const [started, setStarted] = useState(false);
  useEffect(() => { if (visible) setStarted(true); }, [visible]);

  useEffect(() => {
    if (!started || reduced) return;
    const host = mount.current;
    if (!host) return;
    let disposed = false, renderer, scene, camera, model, ground, texture, originalMap;
    let resizeObserver, frame = 0, gltfLoader, onLost, onVisibility;
    const resources = new Set();
    const collect = (root) => root?.traverse((object) => {
      if (!object.isMesh) return;
      resources.add(object.geometry);
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
        if (!material) continue;
        resources.add(material);
        for (const value of Object.values(material)) if (value?.isTexture) resources.add(value);
      }
    });
    const cleanup = () => {
      cancelAnimationFrame(frame); frame = 0;
      resizeObserver?.disconnect();
      if (onVisibility) document.removeEventListener("visibilitychange", onVisibility);
      if (renderer && onLost) renderer.domElement.removeEventListener("webglcontextlost", onLost);
      collect(scene);
      resources.forEach((r) => r.dispose?.()); resources.clear();
      renderer?.dispose(); renderer?.domElement.remove();
      redraw.current = null;
    };

    async function init() {
      try {
        const THREE = await import("three");
        const { GLTFLoader } = await import("three/addons/loaders/GLTFLoader.js");
        if (disposed) return;
        renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65));
        renderer.setClearColor(0xffffff, 0);
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.NoToneMapping;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.domElement.setAttribute("aria-hidden", "true");
        host.appendChild(renderer.domElement);
        onLost = (event) => { event.preventDefault(); if (!disposed) { setFailed(true); setReady(false); cancelAnimationFrame(frame); frame = 0; } };
        renderer.domElement.addEventListener("webglcontextlost", onLost);
        scene = new THREE.Scene();
        camera = new THREE.OrthographicCamera(-2, 2, 1.7, -1.7, .1, 50);
        camera.position.set(2.65, 3.05, 7.4);
        camera.lookAt(0, 1.18, .05);
        scene.add(new THREE.HemisphereLight(0xffffff, 0xB9CDEA, 1.15));
        const key = new THREE.DirectionalLight(0xfff4dd, 1.75);
        key.position.set(-3.2, 5.5, 4.0); key.castShadow = true;
        key.shadow.mapSize.set(1024, 1024);
        Object.assign(key.shadow.camera, { left: -3.2, right: 3.2, top: 3.2, bottom: -3.2, near: .1, far: 15 });
        key.shadow.normalBias = .025; key.shadow.bias = -.0001; key.shadow.radius = 3;
        key.target.position.set(0, .7, 0); scene.add(key, key.target);
        const fill = new THREE.DirectionalLight(0xDCEBFF, .6); fill.position.set(3, 2, -2); scene.add(fill);
        ground = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.ShadowMaterial({ color: 0x395878, opacity: .17 }));
        ground.rotation.x = -Math.PI / 2; ground.position.y = -.012; ground.receiveShadow = true; scene.add(ground);
        gltfLoader = new GLTFLoader();
        const gltf = await gltfLoader.loadAsync(`${ASSETS}pocket-study.glb`);
        if (disposed) { collect(gltf.scene); resources.forEach((r) => r.dispose?.()); resources.clear(); return; }
        model = gltf.scene; scene.add(model); collect(model);
        model.traverse((o) => { if (o.isMesh) { o.castShadow = !o.name.startsWith("Screen"); o.receiveShadow = !o.name.startsWith("Screen"); } });
        const names = ["Phone", "BookBlue", "BookGold", "NoteCard", "Pencil", "DownloadBadge", "PlayCyan", "PlayRed", "PlayYellow", "PlayGreen", "Spark0", "Spark1", "Spark2"];
        const nodes = Object.fromEntries(names.map((name) => {
          const object = model.getObjectByName(name);
          if (!object) throw new Error(`Missing model node: ${name}`);
          return [name, { object, p: object.position.clone(), r: object.rotation.clone(), s: object.scale.clone() }];
        }));
        const screen = model.getObjectByName("ScreenNotes");
        if (!screen?.isMesh) throw new Error("Missing phone screen mesh");
        // The screen is an illustrative texture, not a screenshot or live app.
        originalMap = screen.material.map;
        const quizTexture = new THREE.TextureLoader().load(`${ASSETS}screen-quiz.webp`, (loaded) => {
          if (disposed) { loaded.dispose(); return; }
          loaded.colorSpace = THREE.SRGBColorSpace; loaded.flipY = false; loaded.needsUpdate = true;
          texture = loaded; resources.add(loaded); redraw.current?.();
        }, undefined, () => { /* keep original screen if alternate image fails */ });
        resources.add(quizTexture);
        const screenMaterial = new THREE.MeshBasicMaterial({ map: originalMap, toneMapped: false });
        resources.add(screenMaterial); screen.material = screenMaterial;

        function resize() {
          const w = host.clientWidth, h = host.clientHeight;
          if (!w || !h || disposed) return;
          const aspect = w / h;
          const halfH = Math.max(1.64, 1.94 / aspect);
          camera.left = -halfH * aspect; camera.right = halfH * aspect;
          camera.top = halfH; camera.bottom = -halfH; camera.updateProjectionMatrix();
          renderer.setSize(w, h, false);
        }
        resizeObserver = new ResizeObserver(() => { resize(); if (!frame) render(performance.now()); });
        resizeObserver.observe(host); resize();
        let last = 0, lastFrame = 0, elapsed = 0, hover = 0, px = 0, py = 0, quizBlend = 0;
        let lastAction = motion.current.action, actionAge = 9;
        const damp = (from, to, speed, dt) => from + (to - from) * (1 - Math.exp(-speed * dt));
        const pose = (name, dy = 0, dx = 0, dz = 0, rx = 0, ry = 0, rz = 0, s = 1) => {
          const { object, p, r, s: baseScale } = nodes[name];
          object.position.set(p.x + dx, p.y + dy, p.z + dz);
          object.rotation.set(r.x + rx, r.y + ry, r.z + rz, r.order);
          object.scale.copy(baseScale).multiplyScalar(s);
        };
        function render(now) {
          if (disposed || !renderer || !model || renderer.getContext().isContextLost()) return;
          const dt = Math.min(.05, last ? (now - last) / 1000 : .016); last = now;
          const m = motion.current, moving = !m.paused;
          if (moving) elapsed += dt;
          const t = elapsed;
          if (lastAction !== m.action) { lastAction = m.action; actionAge = 0; }
          actionAge += dt;
          hover = damp(hover, moving && m.hover ? 1 : 0, 5, dt);
          px = damp(px, moving && m.hover ? m.x : 0, 5, dt);
          py = damp(py, moving && m.hover ? m.y : 0, 5, dt);
          quizBlend = damp(quizBlend, quizRef.current ? 1 : 0, 5, dt);
          const burst = moving && actionAge < 1.6 ? Math.sin(Math.PI * actionAge / 1.6) ** 2 : 0;
          const q = quizBlend, idle = moving ? 1 : 0;
          // Grounded hero: phone and lower book do not float off the floor.
          pose("Phone", .022 * hover, 0, 0, .035 * py, .14 * px + .15 * burst, .025 * px, 1);
          pose("BookBlue", 0, -.025 * q, 0, 0, -.05 * hover, 0);
          pose("BookGold", .035 * hover + .095 * burst, -.10 * q, .035 * hover, .04 * burst, -.14 * q, -.045 * burst);
          pose("NoteCard", .045 * Math.sin(t * 1.55) * idle + .11 * hover + .25 * q + .07 * burst, -.16 * q, .05 * hover, .10 * py, .18 * px, -.07 * hover + .13 * q);
          pose("Pencil", .028 * Math.sin(t * 1.4 + 1.2) * idle + .06 * hover + .10 * burst, .06 * q, .04 * hover, .07 * py, .12 * px, -.10 * hover - .18 * q + .12 * Math.sin(actionAge * 8) * burst);
          pose("DownloadBadge", .04 * Math.sin(t * 1.8 + 1) * idle + .12 * hover + .17 * burst, .04 * q, .04 * hover, .08 * py, .23 * px + .35 * burst, -.12 * burst, 1 + .06 * hover + .09 * burst);
          // Four independent extruded segments from the supplied Google Play SVG.
          // They separate only slightly, then reunite, preserving the familiar mark.
          const split = moving ? .014 * hover + .042 * burst : 0;
          for (const [name, dx, dy] of [
            ["PlayCyan", -1, 0], ["PlayRed", 0, -1],
            ["PlayYellow", 1, 0], ["PlayGreen", 0, 1]
          ]) {
            pose(name, dy * split, dx * split, .023 * burst, 0, 0, 0);
          }
          for (let i = 0; i < 3; i++) {
            const a = i * 2.1;
            pose(`Spark${i}`, .055 * Math.sin(t * 1.5 + a) * idle + .19 * burst, Math.cos(a) * .13 * burst, Math.sin(a) * .09 * burst, 0, 0, 0, 1 + .13 * burst);
          }
          screenMaterial.map = quizRef.current && texture ? texture : originalMap;
          renderer.render(scene, camera);
        }
        function tick(now) {
          frame = 0;
          if (disposed || !visibleRef.current || document.hidden) return;
          if (now - lastFrame >= 1000 / 30 - 1) { lastFrame = now; render(now); }
          frame = requestAnimationFrame(tick);
        }
        function wake() {
          if (disposed) return;
          if (!visibleRef.current || document.hidden) { cancelAnimationFrame(frame); frame = 0; last = 0; return; }
          if (!frame) frame = requestAnimationFrame(tick);
        }
        redraw.current = wake;
        onVisibility = wake; document.addEventListener("visibilitychange", onVisibility);
        render(performance.now()); setReady(true); setFailed(false); wake();
      } catch (error) {
        if (!disposed) { console.warn("Learnix 3D banner using fallback:", error); setFailed(true); setReady(false); cleanup(); }
      }
    }
    setReady(false); setFailed(false); init();
    return () => { disposed = true; cleanup(); };
  }, [started, reduced]);

  function move(event) {
    if (event.pointerType !== "mouse" || reduced || paused) return;
    const rect = event.currentTarget.getBoundingClientRect();
    motion.current.x = ((event.clientX - rect.left) / rect.width - .5) * 2;
    motion.current.y = ((event.clientY - rect.top) / rect.height - .5) * 2;
    motion.current.hover = true; redraw.current?.();
  }
  function leave() { motion.current.hover = false; motion.current.x = 0; motion.current.y = 0; }
  function interact() {
    quizRef.current = !quizRef.current; setQuiz(quizRef.current);
    motion.current.action++; redraw.current?.();
  }
  const active = ready && !failed && !reduced;

  return (
    <div className="lrx-dlb-visual" ref={stage}>
      <div className="lrx-dlb-scene" data-ready={active}>
        <img className="lrx-dlb-poster" src={`${ASSETS}pocket-study.webp`} alt="" width="1000" height="820" loading="lazy" decoding="async" />
        <div className="lrx-dlb-canvas" ref={mount} aria-hidden="true" />
        {active && <button type="button" className="lrx-dlb-hit" aria-label={quiz ? "Show study notes preview" : "Show practice quiz preview"} aria-pressed={quiz}
          onPointerMove={move} onPointerLeave={leave} onBlur={leave} onFocus={() => { motion.current.hover = true; }} onClick={interact} />}
      </div>
      {active && <div className="lrx-dlb-scene-controls">
        <button className="lrx-dlb-preview-action" type="button" onClick={interact} aria-pressed={quiz}>
          <RotateCw size={13} aria-hidden="true" /> {quiz ? "Back to notes" : "Tap to explore"}
        </button>
        <button className="lrx-dlb-pause" type="button" aria-label={paused ? "Resume 3D animation" : "Pause 3D animation"} aria-pressed={paused}
          onClick={() => { motion.current.paused = !paused; setPaused(!paused); }}>
          {paused ? <Play size={14} aria-hidden="true" /> : <Pause size={14} aria-hidden="true" />}
        </button>
      </div>}
    </div>
  );
}

export default function DownloadAppBanner() {
  const [appInfo, setAppInfo] = useState({ version: "", link: STORE });
  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      try {
        const res = await fetch("/api/app-info", { signal: controller.signal });
        if (!res.ok) throw new Error(`App info: ${res.status}`);
        const data = await res.json();
        if (!controller.signal.aborted) setAppInfo({ version: typeof data.version === "string" || typeof data.version === "number" ? String(data.version).replace(/^v/i, "").slice(0, 30) : "", link: storeLink(data.link) });
      } catch (e) { if (e.name !== "AbortError") console.warn("Learnix app info unavailable; using Play Store listing."); }
    })();
    return () => controller.abort();
  }, []);
  return (
    <section className="lrx-dlb-section" aria-label="Download Learnix Android app">
      <div className="lrx-dlb-inner">
        <div className="lrx-dlb-content">
          <span className="lrx-dlb-badge"><Smartphone size={14} aria-hidden="true" /> Learnix for Android</span>
          <h2 className="lrx-dlb-title">Take learning <span>with you.<span className="lrx-dlb-underline" aria-hidden="true" /></span></h2>
          <p className="lrx-dlb-subtitle">Your notes, question papers and study tools, right in your pocket.</p>
          <ul className="lrx-dlb-features">
            <li><FileText size={15} aria-hidden="true" /> Notes &amp; papers</li>
            <li><CloudUpload size={15} aria-hidden="true" /> Instant uploads</li>
          </ul>
          <div className="lrx-dlb-download-row">
            <a href={appInfo.link} target="_blank" rel="noopener noreferrer" className="lrx-dlb-cta" aria-label="Get Learnix on Google Play (opens in a new tab)">
              <FaGooglePlay size={23} aria-hidden="true" className="lrx-dlb-cta-icon" />
              <span><small>GET IT ON</small><strong>Google Play</strong></span>
              <ArrowUpRight size={17} aria-hidden="true" className="lrx-dlb-arrow" />
            </a>
            {appInfo.version && <span className="lrx-dlb-version">v{appInfo.version}</span>}
          </div>
        </div>
        <PocketStudy />
      </div>
    </section>
  );
}
