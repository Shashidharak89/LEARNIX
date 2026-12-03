"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { FaGooglePlay } from "react-icons/fa";
import { FiArrowUpRight, FiSmartphone } from "react-icons/fi";
import "./styles/DownloadAppBanner.css";

const BASE = "/download-app/";
const STORE = "https://play.google.com/store/apps/details?id=com.shashidharak.learnix";

function safeStore(value) {
  try {
    const url = new URL(value);
    if (url.protocol === "https:" && url.hostname === "play.google.com" &&
      url.pathname === "/store/apps/details" &&
      url.searchParams.get("id") === "com.shashidharak.learnix") return url.href;
  } catch { /* Keep the official listing available. */ }
  return STORE;
}

function StudyScene({ storeLink }) {
  const install = useRef(null);
  const checklist = useRef(null);
  const timer = useRef(null);
  const [phase, setPhase] = useState("install");
  useEffect(() => () => clearTimeout(timer.current), []);
  function activate() {
    if (phase === "open") {
      window.open(storeLink, "_blank", "noopener,noreferrer");
    } else if (phase === "install") {
      setPhase("progress");
      timer.current = setTimeout(() => {
        setPhase("done");
        timer.current = setTimeout(() => setPhase("open"), 550);
      }, 2400);
    }
  }
  const host = useRef(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const mount = host.current;
    if (!mount) return;
    let dead = false, started = false, failed = false, renderer, scene, resizeObserver, observer;
    const abort = new window.AbortController();
    const resources = new Set();
    let visible = false, lost = false, wake = () => {}, stop = () => {};
    const signal = abort.signal;
    function collect(root) {
      root?.traverse(object => {
        if (!object.isMesh) return;
        resources.add(object.geometry);
        for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
          if (!material) continue;
          resources.add(material);
          for (const value of Object.values(material)) if (value?.isTexture) resources.add(value);
        }
      });
    }
    function disposeResources() {
      const images = new Set();
      for (const resource of resources) {
        if (resource.isTexture && resource.source.data?.close) images.add(resource.source.data);
        resource.dispose?.();
      }
      for (const image of images) image.close();
      resources.clear();
    }
    function cleanup() {
      stop();
      abort.abort();
      resizeObserver?.disconnect();
      observer?.disconnect();
      collect(scene);
      disposeResources();
      if (renderer) {
        renderer.domElement.removeEventListener("webglcontextlost", onLost);
        renderer.dispose();
        renderer.forceContextLoss();
        renderer.domElement.remove();
        renderer = undefined;
      }
    }
    function onLost(event) {
      event.preventDefault();
      lost = true;
      stop();
      setReady(false);
    }
    async function init() {
      if (started || dead) return;
      started = true;
      try {
        const [T, { GLTFLoader }, layoutResponse] = await Promise.all([
          import("three"), import("three/addons/loaders/GLTFLoader.js"),
          fetch(`${BASE}scene-layout.json`, { signal: abort.signal }),
        ]);
        if (!layoutResponse.ok) throw new Error("Scene layout unavailable");
        const layout = await layoutResponse.json();
        const modelNames = Object.keys(layout.models);
        if (dead) return;
        renderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
        const modest = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;
        renderer.setClearColor(0xffffff, 0);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, modest ? 1 : 1.5));
        renderer.outputColorSpace = T.SRGBColorSpace;
        renderer.toneMapping = T.NoToneMapping;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = T.PCFShadowMap;
        renderer.domElement.setAttribute("aria-hidden", "true");
        renderer.domElement.addEventListener("webglcontextlost", onLost);
        renderer.domElement.addEventListener("webglcontextrestored", () => { lost = false; renderer.shadowMap.needsUpdate = true; wake(); }, { signal });
        mount.appendChild(renderer.domElement);
        scene = new T.Scene();
        const camera = new T.OrthographicCamera(-2.4, 2.4, 1.8, -1.8, .1, 40);
        camera.position.set(...layout.camera.position);
        camera.lookAt(...layout.camera.target);
        scene.add(new T.HemisphereLight(0xffffff, 0xe4e9f0, 1.5));
        const key = new T.DirectionalLight(0xffffff, 2.0);
        key.position.set(-2.4, 10, 3.6);
        key.target.position.set(0, 0, .15);
        scene.add(key, key.target);
        key.castShadow = true;
        const resolution = modest ? 512 : 1024;
        key.shadow.mapSize.set(resolution, resolution);
        resources.add(key.shadow);
        Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: .1, far: 22 });
        key.shadow.camera.updateProjectionMatrix();
        key.shadow.bias = -.00015;
        key.shadow.normalBias = .012;
        const fill = new T.DirectionalLight(0xe8f1ff, .65);
        fill.position.set(4, 4, -3); scene.add(fill);

        const loader = new GLTFLoader();
        const results = await Promise.allSettled(modelNames.map(name => loader.loadAsync(`${BASE}${name}.glb`)));
        for (const result of results) if (result.status === "fulfilled") collect(result.value.scene);
        if (dead || failed) { disposeResources(); return; }
        const failedIndex = results.findIndex(result => result.status === "rejected");
        if (failedIndex !== -1) {
          throw new Error(`Could not load ${modelNames[failedIndex]}.glb`, { cause: results[failedIndex].reason });
        }
        const shadowCanvas = document.createElement("canvas");
        shadowCanvas.width = shadowCanvas.height = 64;
        const ctx = shadowCanvas.getContext("2d");
        if (!ctx) throw new Error("Contact shadow unavailable");
        const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
        gradient.addColorStop(0, "rgba(26,38,57,.28)");
        gradient.addColorStop(.5, "rgba(26,38,57,.13)");
        gradient.addColorStop(1, "rgba(26,38,57,0)");
        ctx.fillStyle = gradient; ctx.fillRect(0, 0, 64, 64);
        const shadowTexture = new T.CanvasTexture(shadowCanvas);
        resources.add(shadowTexture);
        const shadowGeometry = new T.PlaneGeometry(1, 1);
        resources.add(shadowGeometry);

        const models = {};
        let screen;
        modelNames.forEach((name, index) => {
          const asset = results[index].value.scene;
          const cfg = layout.models[name];
          const oriented = new T.Group();
          const source = new T.Group();
          source.add(asset);
          source.rotation.set(...cfg.rotation, "XYZ");
          oriented.add(source);
          oriented.updateMatrixWorld(true);
          const bounds = new T.Box3().setFromObject(oriented, true);
          const size = bounds.getSize(new T.Vector3());
          const center = bounds.getCenter(new T.Vector3());
          const scale = cfg.height / Math.max(size.y, .0001);
          oriented.scale.setScalar(scale);
          // Align each model to the exact support height, not its source origin.
          oriented.position.set(cfg.position[0] - center.x * scale,
            cfg.position[1] - bounds.min.y * scale, cfg.position[2] - center.z * scale);
          asset.traverse(object => {
            if (!object.isMesh) return;
            object.castShadow = true;
            object.receiveShadow = true;
            const material = object.material;
            if (material?.name === "LearnixStaticScreen" && material.map) {
              screen = object;
              object.material = new T.MeshBasicMaterial({ map: material.map, toneMapped: false, side: material.side });
              resources.add(object.material);
              object.receiveShadow = false;
            } else {
              for (const mat of Array.isArray(material) ? material : [material]) {
                if (mat?.isMeshStandardMaterial && !mat.envMap) mat.metalness = Math.min(mat.metalness, .32);
              }
            }
          });
          const pivot = new T.Group();
          pivot.position.set(...cfg.position);
          oriented.position.sub(pivot.position);
          pivot.add(oriented);
          pivot.userData.model = name;
          scene.add(pivot);
          models[name] = { pivot, y: pivot.position.y, asset, pulse: 0 };
          // Sheet sits on the books; its contact shadow is supplied by the real shadow map.
          if (name !== "tablet") {
            const material = new T.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false, toneMapped: false, opacity: .85 });
            resources.add(material);
            const shadow = new T.Mesh(shadowGeometry, material);
            shadow.rotation.x = -Math.PI / 2;
            shadow.position.set(cfg.position[0], .001 + index * .0003, cfg.position[2]);
            shadow.scale.set(Math.max(size.x * scale * 1.34, .4), Math.max(size.z * scale * 1.55, .34), 1);
            scene.add(shadow);
            models[name].shadow = shadow;
          }
        });
        const ground = new T.Mesh(new T.PlaneGeometry(14, 14), new T.ShadowMaterial({ color: 0x354255, opacity: .16, depthWrite: false }));
        ground.rotation.x = -Math.PI / 2;
        ground.position.y = -.004;
        ground.receiveShadow = true;
        scene.add(ground);
        collect(scene);
        renderer.shadowMap.autoUpdate = false;
        renderer.shadowMap.needsUpdate = true;
        const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
        const pointer = new T.Vector2();
        const ray = new T.Raycaster();
        const records = Object.values(models);
        const targets = records.map(model => model.pivot);
        const { phone, books, pens, tablet, "google-play": play } = models;
        const bookParts = ["Book1", "Book2", "Book2Top"].map(name => {
          const node = books.asset.getObjectByName(name);
          return { node, y: node.position.y };
        });
        const pieces = ["PlayCyan", "PlayRed", "PlayYellow", "PlayGreen"].map(name => {
          const node = play.asset.getObjectByName(name);
          return { node, position: node.position.clone() };
        });
        // Three corners of the printed Install button in screen-texture coordinates.
        screen.geometry.computeBoundingBox();
        const { min, max } = screen.geometry.boundingBox;
        const corner = (u, v) => new T.Vector3(T.MathUtils.lerp(min.x, max.x, u), max.y,
          T.MathUtils.lerp(min.z, max.z, v));
        const corners = [corner(.054, .309), corner(.946, .309), corner(.054, .379)];
        const projected = corners.map(() => new T.Vector3());
        const paperPoint = new T.Vector3();
        let width = 0, height = 0;
        function alignControls() {
          corners.forEach((point, i) => {
            const p = projected[i].copy(point).applyMatrix4(screen.matrixWorld).project(camera);
            p.set((1 + p.x) * width / 2, (1 - p.y) * height / 2, 0);
          });
          const [a, b, c] = projected;
          install.current.style.transform = `matrix(${(b.x-a.x)/120},${(b.y-a.y)/120},${(c.x-a.x)/24},${(c.y-a.y)/24},${a.x},${a.y})`;
          paperPoint.set(0, .94, .10).applyMatrix4(tablet.pivot.matrixWorld).project(camera);
          checklist.current.style.left = `${(1 + paperPoint.x) * 50}%`;
          checklist.current.style.top = `${(1 - paperPoint.y) * 50}%`;
        }

        let hovered = "", proximity = 0, last = 0, shadowTime = 0, elapsed = 0, timeout = 0, frame = 0;
        let aimedX = 0, aimedY = 0, shown = false, pressing;
        const springs = new Map();
        function spring(name, target, dt) {
          let state = springs.get(name);
          if (!state) { state = { x: 0, v: 0 }; springs.set(name, state); }
          if (motion.matches) { state.x = target; state.v = 0; return target; }
          // Exact critically damped spring, stable even at the idle frame rate.
          const offset = state.x - target, velocity = state.v + 10 * offset;
          const decay = Math.exp(-10 * dt);
          state.x = target + (offset + velocity * dt) * decay;
          state.v = (state.v - 10 * velocity * dt) * decay;
          return state.x;
        }
        function hit(event) {
          const rect = mount.getBoundingClientRect();
          pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, 1 - (event.clientY - rect.top) / rect.height * 2);
          ray.setFromCamera(pointer, camera);
          let node = ray.intersectObjects(targets, true)[0]?.object;
          while (node && !node.userData.model) node = node.parent;
          return node?.userData.model || "";
        }
        function move(event) {
          hovered = hit(event);
          aimedX = pointer.x; aimedY = pointer.y;
          paperPoint.copy(pens.pivot.position); paperPoint.y += .8; paperPoint.project(camera);
          proximity = Math.max(0, 1 - pointer.distanceTo(paperPoint) * 2.4);
          mount.style.cursor = hovered ? "pointer" : "";
          wake();
        }
        function leave() { hovered = ""; aimedX = aimedY = proximity = 0; wake(); }
        mount.addEventListener("pointermove", move, { signal });
        mount.addEventListener("pointerleave", leave, { signal });
        mount.addEventListener("pointercancel", () => { pressing = null; leave(); }, { signal });
        mount.addEventListener("pointerdown", e => { pressing = [e.clientX, e.clientY]; move(e); }, { signal });
        mount.addEventListener("pointerup", e => {
          const name = hit(e);
          if (pressing && Math.hypot(e.clientX-pressing[0], e.clientY-pressing[1]) < 8 && name) {
            models[name].pulse = elapsed + 1.4;
          }
          pressing = null;
          if (e.pointerType !== "mouse") leave();
          wake();
        }, { signal });
        function pulse(model) {
          const remaining = model.pulse - elapsed;
          if (remaining <= 0) return 0;
          if (motion.matches) return .45;
          const t = 1 - remaining / 1.4;
          return t < .13 ? -.08 * Math.sin(Math.PI*t/.13) : Math.sin(Math.PI*(t-.13)/.87) ** 2;
        }
        function renderFrame(now) {
          frame = 0;
          if (!visible || document.hidden || dead || lost) return;
          const w = mount.clientWidth, h = mount.clientHeight;
          if (!w || !h) return;
          if (width !== w || height !== h) {
            width = w; height = h;
            const aspect = w / h;
            const half = Math.max(layout.camera.halfHeight, layout.camera.halfHeight * layout.camera.aspect / aspect);
            camera.left = -half * aspect; camera.right = half * aspect;
            camera.top = half; camera.bottom = -half;
            camera.updateProjectionMatrix();
            renderer.setSize(w, h, false);
          }
          const dt = Math.min((now - (last || now)) / 1000, .1);
          elapsed += dt; last = now;
          const time = motion.matches ? 0 : elapsed;
          const lift = spring("books", .0015 * (1 - Math.cos(time * .55)) + (hovered === "books" ? .033 : 0) + pulse(books)*.105, dt);
          bookParts[0].node.position.y = bookParts[0].y + lift*.4;
          bookParts[1].node.position.y = bookParts[1].y + lift;
          bookParts[2].node.rotation.z = lift*.12;
          bookParts[2].node.position.y = bookParts[2].y + lift*.12;
          // Carry the sheet with its support so the top book cannot pass through it.
          tablet.pivot.position.y = tablet.y + lift * books.pivot.children[0].scale.y;
          tablet.pivot.rotation.x = spring("tablet", hovered === "tablet" ? .055 : 0, dt) + Math.sin(time*.68)*.006;
          const checking = tablet.pulse > elapsed;
          if (checklist.current.dataset.checking !== String(checking)) checklist.current.dataset.checking = String(checking);
          phone.pivot.position.y = .01*(1-Math.cos(time*.85));
          phone.pivot.rotation.y = spring("yaw", aimedX*.045 + pulse(phone)*.04, dt);
          phone.pivot.rotation.x = spring("pitch", -aimedY*.022, dt);
          pens.pivot.rotation.z = spring("pens", proximity*.027 + pulse(pens)*.022, dt) + Math.sin(time*.93)*.003;
          const spread = spring("play", (hovered === "google-play" ? .09 : 0) + pulse(play)*.33, dt);
          play.pivot.position.y = .045 + Math.sin(time*1.12)*.028;
          play.pivot.rotation.y = Math.sin(time*.71)*.052;
          pieces.forEach(({node, position}) => {
            node.position.copy(position);
            node.position.x += position.x * spread; node.position.y += position.y * spread;
            node.position.z += spread*.07;
          });
          play.shadow.material.opacity = .85 - play.pivot.position.y*2;
          phone.shadow.material.opacity = .85 - phone.pivot.position.y*3;
          const active = records.some(m => m.pulse > elapsed);
          if (now-shadowTime > (active || hovered ? 150 : 450)) {
            renderer.shadowMap.needsUpdate = true; shadowTime = now;
          }
          renderer.render(scene, camera);
          alignControls();
          if (!shown) { shown = true; setReady(true); }
          if (!motion.matches || active) {
            const fps = active || hovered ? (modest ? 24 : 40) : (modest ? 12 : 20);
            timeout = window.setTimeout(() => { timeout = 0; wake(); }, 1000 / fps);
          }
        }
        stop = () => { window.cancelAnimationFrame(frame); clearTimeout(timeout); frame = timeout = last = 0; shown = false; };
        wake = () => {
          if (!visible || document.hidden || lost || dead || frame) return;
          if (timeout) return;
          frame = window.requestAnimationFrame(now => {
            try { renderFrame(now); } catch (error) { fail(error); }
          });
        };
        document.addEventListener("visibilitychange", () => document.hidden ? stop() : wake(), { signal });
        motion.addEventListener("change", wake, { signal });
        resizeObserver = new window.ResizeObserver(wake);
        resizeObserver.observe(mount);
        wake();
      } catch (error) { fail(error); }
    }
    function fail(error) {
      if (dead || failed) return;
      failed = true;
      setReady(false);
      console.warn("Learnix download banner: using static fallback.", error);
      cleanup();
    }
    if ("IntersectionObserver" in window) {
      observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) { void init(); wake(); } else stop(); }, { threshold: 0 });
      observer.observe(mount);
    } else { visible = true; void init(); }
    return () => { dead = true; cleanup(); };
  }, []);
  return (
    <div className="lrx-dlb4-visual">
      <div className="lrx-dlb4-stage" data-ready={ready}>
        <Image unoptimized className="lrx-dlb4-poster" src={`${BASE}pocket-study.webp`} width={1200} height={900} alt="" loading="lazy" decoding="async" />
        <div className="lrx-dlb4-canvas" ref={host} aria-hidden="true" />
        <button ref={install} type="button" className="lrx-dlb4-install" data-phase={phase}
          hidden={!ready} aria-disabled={phase === "progress" || phase === "done"}
          aria-label={phase === "open" ? "Open Learnix on Google Play in a new tab" : "Try the Learnix installation demo"}
          onClick={activate}><span>{({ install: "Install", progress: "Installing…", done: "✓", open: "Open" })[phase]}</span></button>
        <span ref={checklist} className="lrx-dlb4-checklist" aria-hidden="true"><i>✓</i><i>✓</i><i>✓</i></span>
      </div>
      <div className="lrx-dlb4-caption">
        {ready && <span>Installation demo · Try the phone</span>}
        <a href={`${BASE}CREDITS.txt`} target="_blank" rel="noopener noreferrer">Model credits</a>
      </div>
      <span className="lrx-dlb4-sr" role="status">{phase === "open" ? "Demo complete. Open takes you to Google Play." : phase === "progress" ? "Simulating installation." : ""}</span>
    </div>
  );
}

export default function DownloadAppBanner() {
  const [info, setInfo] = useState({ link: STORE, version: "" });
  useEffect(() => {
    const controller = new window.AbortController();
    async function load() {
      try {
        const response = await fetch("/api/app-info", { signal: controller.signal });
        if (!response.ok) return;
        const data = await response.json();
        if (!controller.signal.aborted) setInfo({ link: safeStore(data.link), version: typeof data.version === "string" ? data.version.replace(/^v/i, "") : "" });
      } catch { /* The official Play Store link remains usable. */ }
    }
    void load();
    return () => controller.abort();
  }, []);
  return (
    <section className="lrx-dlb4" aria-label="Download Learnix Android app">
      <div className="lrx-dlb4-content">
        <span className="lrx-dlb4-badge"><FiSmartphone aria-hidden="true" /> Learnix for Android</span>
        <h2>Take learning <span>with you.</span></h2>
        <p>Your notes, question papers and study tools, right in your pocket.</p>
        <div className="lrx-dlb4-actions">
          <a href={info.link} target="_blank" rel="noopener noreferrer" className="lrx-dlb4-cta">
            <FaGooglePlay aria-hidden="true" />
            <span>
              <small>Get it on</small>
              <strong>Google Play</strong>
              {info.version && <small className="lrx-dlb4-version">v{info.version}</small>}
            </span>
            <FiArrowUpRight aria-hidden="true" />
          </a>
        </div>
      </div>
      <StudyScene storeLink={info.link} />
    </section>
  );
}
