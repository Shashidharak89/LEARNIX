"use client";

import { useEffect, useRef, useState } from "react";
import { FaGooglePlay } from "react-icons/fa";
import { FiArrowUpRight, FiFileText, FiUploadCloud, FiSmartphone } from "react-icons/fi";
import "./styles/DownloadAppBanner.css";

const BASE = "/download-app/";
const STORE = "https://play.google.com/store/apps/details?id=com.shashidharak.learnix";
const MODEL_NAMES = ["phone", "books", "tablet", "pens", "google-play"];

function safeStore(value) {
  try {
    const url = new URL(value);
    if (url.protocol === "https:" && url.hostname === "play.google.com" &&
      url.pathname === "/store/apps/details" &&
      url.searchParams.get("id") === "com.shashidharak.learnix") return url.href;
  } catch { /* Keep the official listing available. */ }
  return STORE;
}

// Decorative, fixed 3D composition. No animation loop, raycasting or screen updates.
function StudyScene() {
  const host = useRef(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const mount = host.current;
    if (!mount) return;
    const constrained = navigator.connection?.saveData ||
      (navigator.deviceMemory && navigator.deviceMemory <= 2);
    if (constrained) return;
    let dead = false, started = false, failed = false, renderer, scene, resizeObserver, observer;
    const abort = new AbortController();
    const resources = new Set();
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
      for (const resource of resources) resource.dispose?.();
      resources.clear();
    }
    function cleanup() {
      resizeObserver?.disconnect();
      observer?.disconnect();
      collect(scene);
      disposeResources();
      if (renderer) {
        renderer.domElement.removeEventListener("webglcontextlost", onLost);
        renderer.dispose();
        renderer.domElement.remove();
        renderer = undefined;
      }
    }
    function onLost(event) {
      event.preventDefault();
      failed = true;
      setReady(false);
      cleanup();
    }
    async function init() {
      if (started || dead) return;
      started = true;
      observer?.disconnect();
      try {
        const [T, { GLTFLoader }, layoutResponse] = await Promise.all([
          import("three"), import("three/addons/loaders/GLTFLoader.js"),
          fetch(`${BASE}scene-layout.json`, { signal: abort.signal }),
        ]);
        if (!layoutResponse.ok) throw new Error("Scene layout unavailable");
        const layout = await layoutResponse.json();
        if (dead) return;
        renderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
        renderer.setClearColor(0xffffff, 0);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        renderer.outputColorSpace = T.SRGBColorSpace;
        renderer.toneMapping = T.NoToneMapping;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = T.PCFSoftShadowMap;
        renderer.domElement.setAttribute("aria-hidden", "true");
        renderer.domElement.addEventListener("webglcontextlost", onLost);
        mount.appendChild(renderer.domElement);
        scene = new T.Scene();
        const camera = new T.OrthographicCamera(-2.4, 2.4, 1.8, -1.8, .1, 40);
        camera.position.set(...layout.camera.position);
        camera.lookAt(...layout.camera.target);
        scene.add(new T.HemisphereLight(0xffffff, 0xe4e9f0, 1.5));
        const key = new T.DirectionalLight(0xffffff, 2.0);
        key.position.set(-3.1, 8, 5.1);
        key.target.position.set(0, 0, .15);
        scene.add(key, key.target);
        key.castShadow = true;
        key.shadow.mapSize.set(1024, 1024);
        Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: .1, far: 22 });
        key.shadow.camera.updateProjectionMatrix();
        key.shadow.bias = -.00015;
        key.shadow.normalBias = .012;
        const fill = new T.DirectionalLight(0xe8f1ff, .65);
        fill.position.set(4, 4, -3); scene.add(fill);

        const loader = new GLTFLoader();
        const results = await Promise.allSettled(MODEL_NAMES.map(name => loader.loadAsync(`${BASE}${name}.glb`)));
        for (const result of results) if (result.status === "fulfilled") collect(result.value.scene);
        if (dead || failed) { disposeResources(); return; }
        if (results.some(result => result.status === "rejected")) throw new Error("A study model could not load");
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

        MODEL_NAMES.forEach((name, index) => {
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
              object.material = new T.MeshBasicMaterial({ map: material.map, toneMapped: false, side: material.side });
              resources.add(object.material);
              object.receiveShadow = false;
            } else {
              for (const mat of Array.isArray(material) ? material : [material]) {
                if (mat?.isMeshStandardMaterial && !mat.envMap) mat.metalness = Math.min(mat.metalness, .32);
              }
            }
          });
          scene.add(oriented);
          // Sheet sits on the books; its contact shadow is supplied by the real shadow map.
          if (name !== "tablet") {
            const material = new T.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false, toneMapped: false, opacity: .85 });
            resources.add(material);
            const shadow = new T.Mesh(shadowGeometry, material);
            shadow.rotation.x = -Math.PI / 2;
            shadow.position.set(cfg.position[0], .001 + index * .0003, cfg.position[2]);
            shadow.scale.set(Math.max(size.x * scale * 1.34, .4), Math.max(size.z * scale * 1.55, .34), 1);
            scene.add(shadow);
          }
        });
        const ground = new T.Mesh(new T.PlaneGeometry(14, 14), new T.ShadowMaterial({ color: 0x354255, opacity: .19, depthWrite: false }));
        ground.rotation.x = -Math.PI / 2;
        ground.position.y = -.004;
        ground.receiveShadow = true;
        scene.add(ground);
        collect(scene);
        let lastWidth = 0, lastHeight = 0;
        function draw() {
          if (dead || failed || !renderer) return;
          const width = mount.clientWidth, height = mount.clientHeight;
          if (!width || !height || (width === lastWidth && height === lastHeight)) return;
          lastWidth = width; lastHeight = height;
          const aspect = width / height;
          const half = Math.max(layout.camera.halfHeight, layout.camera.halfHeight * layout.camera.aspect / aspect);
          camera.left = -half * aspect; camera.right = half * aspect;
          camera.top = half; camera.bottom = -half;
          camera.updateProjectionMatrix();
          renderer.setSize(width, height, false);
          renderer.render(scene, camera);
          // Geometry and lights never move. Cache the shadow map after the first render.
          renderer.shadowMap.autoUpdate = false;
          setReady(true);
        }
        resizeObserver = new ResizeObserver(draw);
        resizeObserver.observe(mount);
        draw();
      } catch (error) {
        if (!dead && !failed) {
          failed = true;
          setReady(false);
          console.warn("Learnix download banner: using static fallback.", error);
          cleanup();
        }
      }
    }
    if ("IntersectionObserver" in window) {
      observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) void init(); }, { rootMargin: "100px" });
      observer.observe(mount);
    } else void init();
    return () => { dead = true; abort.abort(); cleanup(); };
  }, []);
  return (
    <div className="lrx-dlb4-visual" aria-hidden="true">
      <div className="lrx-dlb4-stage" data-ready={ready}>
        <img className="lrx-dlb4-poster" src={`${BASE}pocket-study.webp`} width={1200} height={900} alt="" loading="lazy" decoding="async" />
        <div className="lrx-dlb4-canvas" ref={host} />
      </div>
    </div>
  );
}

export default function DownloadAppBanner() {
  const [info, setInfo] = useState({ link: STORE, version: "" });
  useEffect(() => {
    const controller = new AbortController();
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
        <div className="lrx-dlb4-features">
          <span><FiFileText aria-hidden="true" /> Notes &amp; papers</span>
          <span><FiUploadCloud aria-hidden="true" /> Instant uploads</span>
        </div>
        <div className="lrx-dlb4-actions">
          <a href={info.link} target="_blank" rel="noopener noreferrer" className="lrx-dlb4-cta">
            <FaGooglePlay aria-hidden="true" />
            <span><small>Get it on</small><strong>Google Play</strong></span>
            <FiArrowUpRight aria-hidden="true" />
          </a>
          {info.version && <small className="lrx-dlb4-version">v{info.version}</small>}
        </div>
        <a className="lrx-dlb4-credits" href={`${BASE}CREDITS.txt`} target="_blank" rel="noopener noreferrer">3D model credits</a>
      </div>
      <StudyScene />
    </section>
  );
}
