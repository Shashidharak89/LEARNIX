"use client";

import { useEffect, useRef, useState } from "react";
import "./styles/StudyUniverse.css";

const QUOTES = {
    Book0: ["Build your future, one page at a time.", "Small steps make strong foundations.", "Read to understand, not just to remember."],
    Book1: ["Practice turns knowledge into confidence.", "Consistency beats last-minute effort.", "Study a little today. Thank yourself tomorrow."],
    Book2: ["Every page is a new possibility.", "Stay curious. Keep turning pages.", "A question today is knowledge tomorrow."],
    Brand: ["Learn together. Grow together.", "Knowledge grows when you share it.", "Your next breakthrough starts with curiosity."],
    Cap: ["The future belongs to the effort you make today.", "Your degree begins with today's discipline.", "Keep showing up for your own dreams."],
    Document: ["Good notes turn confusion into clarity.", "Write it down. Make it yours.", "Understand first. Revise with purpose."],
    Star: ["Progress matters more than perfection.", "Celebrate effort, not just results.", "Be proud of the little wins."],
    Ring: ["Keep learning. Keep moving forward.", "Make curiosity a daily habit.", "Return to the basics whenever you need to."],
    Bubble1: ["One small step is still a step forward.", "Start before you feel ready."],
    Bubble2: ["Focus on what you can learn today.", "Make time for what matters."],
    Bubble3: ["Ask more questions. Discover more answers.", "Give your ideas room to grow."],
};
const LABELS = { Book0: "Foundations", Book1: "Practice", Book2: "Curiosity", Brand: "Learnix", Cap: "Your future", Document: "Study notes", Star: "Progress", Ring: "Consistency", Bubble1: "Small steps", Bubble2: "Focus", Bubble3: "Discovery" };
const CONTROLS = [["Book2", "Books"], ["Brand", "Learnix"], ["Cap", "Cap"], ["Document", "Notes"], ["Star", "Star"]];
const BOOKS = ["Book0", "Book1", "Book2"];
const ease = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const pulse = (t, rise, hold, fall) => ease(t / rise) * (1 - ease((t - rise - hold) / fall));

export default function StudyUniverse() {
    const stage = useRef(null), mount = useRef(null), playRef = useRef(null), counters = useRef({}), quoteRef = useRef(null);
    const [ready, setReady] = useState(false), [quote, setQuote] = useState(null);
    const [paused, setPaused] = useState(false);
    const pausedRef = useRef(false);
    const nextQuote = name => {
        const pool = QUOTES[name]; if (!pool) return null;
        const i = counters.current[name] || 0; counters.current[name] = i + 1;
        const q = { name, label: LABELS[name], text: pool[i % pool.length], key: `${name}-${i}` };
        quoteRef.current = q; setQuote(q); return q;
    };
    const selectObject = name => { const q = nextQuote(name); if (q) playRef.current?.(name, q); };
    const clear = () => { quoteRef.current = null; setQuote(null); playRef.current?.(null, null); };
    useEffect(() => { if (!quote) return; const t = setTimeout(() => { quoteRef.current = null; setQuote(null); }, 6500); return () => clearTimeout(t); }, [quote]);
    useEffect(() => {
        const el = stage.current, host = mount.current; if (!el || !host) return;
        const reduced = matchMedia("(prefers-reduced-motion: reduce)");
        if (navigator.connection?.saveData || (navigator.deviceMemory && navigator.deviceMemory <= 2)) return;
        let dead = false, renderer, frame = 0, cleanup = () => { }, loaderObserver;
        async function init() {
            try {
                const [T, { GLTFLoader }] = await Promise.all([import("three"), import("three/addons/loaders/GLTFLoader.js")]); if (dead) return;
                const scene = new T.Scene(), camera = new T.PerspectiveCamera(32, 1, .1, 60);
                camera.position.set(4.5, 5.8, 10.5); camera.lookAt(0, .35, 0);
                renderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
                renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5)); renderer.setClearColor(0xffffff, 0); renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.NoToneMapping; renderer.toneMappingExposure = 1;
                renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
                host.appendChild(renderer.domElement);
                scene.add(new T.HemisphereLight(0xffffff, 0xe4e9f0, 1.15));
                const key = new T.DirectionalLight(0xffffff, 2); key.position.set(-3, 6, 7); key.castShadow = true;
                Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: .1, far: 18 }); key.shadow.camera.updateProjectionMatrix(); key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -.0003; key.shadow.normalBias = .025; key.shadow.radius = 3; scene.add(key);
                const fill = new T.DirectionalLight(0xffffff, .45); fill.position.set(5, 2, -4); scene.add(fill);
                const gltf = await new GLTFLoader().loadAsync("/study-universe.glb"); const model = gltf.scene;
                const releaseModel = () => { const g = new Set(), m = new Set(), tex = new Set(); model.traverse(o => { if (o.geometry) g.add(o.geometry); if (o.material) [].concat(o.material).forEach(x => m.add(x)); }); m.forEach(x => { Object.values(x).forEach(v => { if (v?.isTexture) tex.add(v); }); x.dispose(); }); g.forEach(x => x.dispose()); tex.forEach(x => x.dispose()); };
                if (dead) { releaseModel(); return; } scene.add(model);
                const parts = Object.keys(QUOTES).map(name => { const node = model.getObjectByName(name); return node && { name, node, base: node.position.clone(), rot: node.rotation.clone(), scale: node.scale.clone(), goal: new T.Vector3(), vel: new T.Vector3() }; }).filter(Boolean);

                const pickables = []; for (const p of parts) p.node.traverse(o => { if (o.isMesh) { o.userData.studyObject = p.name; pickables.push(o); o.castShadow = BOOKS.includes(p.name) || p.name === "Cap"; o.receiveShadow = false; } });
                // Transparent shadow catcher: no visible floor or rectangular background.
                const floor = new T.Mesh(new T.PlaneGeometry(18, 18), new T.ShadowMaterial({ color: 0x405571, opacity: .16 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -1.32; floor.receiveShadow = true; scene.add(floor);
                // Soft contact occlusion stays beneath the stack, independent of the shadow map.
                const shadowCanvas = document.createElement("canvas"); shadowCanvas.width = shadowCanvas.height = 128; const sc = shadowCanvas.getContext("2d"); const grad = sc.createRadialGradient(64, 64, 8, 64, 64, 64); grad.addColorStop(0, "rgba(35,57,84,.30)"); grad.addColorStop(.45, "rgba(35,57,84,.15)"); grad.addColorStop(1, "rgba(35,57,84,0)"); sc.fillStyle = grad; sc.fillRect(0, 0, 128, 128);
                const shadowTex = new T.CanvasTexture(shadowCanvas), contact = new T.Mesh(new T.PlaneGeometry(4.7, 3.5), new T.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: .75 })); contact.rotation.x = -Math.PI / 2; contact.position.y = -1.315; scene.add(contact);
                // The quote is an actual camera-facing sprite in the WebGL scene, not a DOM popup.
                const quoteCanvas = document.createElement("canvas"); quoteCanvas.width = 1024; quoteCanvas.height = 256; const qc = quoteCanvas.getContext("2d"); const quoteTex = new T.CanvasTexture(quoteCanvas); quoteTex.colorSpace = T.SRGBColorSpace;
                const qm = new T.SpriteMaterial({ map: quoteTex, transparent: true, depthTest: false, depthWrite: false, opacity: 0, toneMapped: false }); const sprite = new T.Sprite(qm); sprite.renderOrder = 20; sprite.visible = false; scene.add(sprite);
                const anchor = new T.Vector3(), ray = new T.Raycaster(), pointer = new T.Vector2(), projected = new T.Vector3(), world = new T.Vector3();
                let hover = null, active = null, started = 0, shownAt = 0, visible = true, lost = false, last = 0, inside = false, quoteActive = false, press = null;
                const render = () => renderer.render(scene, camera);
                function size() { const r = el.getBoundingClientRect(); if (!r.width || !r.height) return; renderer.setSize(r.width, r.height, false); camera.aspect = r.width / r.height; camera.updateProjectionMatrix(); render(); wake(); }
                function drawQuote(q) { qc.clearRect(0, 0, 1024, 256); qc.shadowColor = "#183c6530"; qc.shadowBlur = 22; qc.shadowOffsetY = 10; qc.fillStyle = "#fff"; qc.beginPath(); if (qc.roundRect) qc.roundRect(30, 22, 964, 204, 46); else qc.rect(30, 22, 964, 204); qc.fill(); qc.shadowColor = "transparent"; qc.fillStyle = "#0759df"; qc.font = "700 29px sans-serif"; qc.fillText(q.label.toUpperCase(), 75, 79); qc.fillStyle = "#ffc21c"; qc.beginPath(); qc.arc(944, 65, 11, 0, Math.PI * 2); qc.fill(); qc.fillStyle = "#11223d"; qc.font = "700 39px sans-serif"; let line = "", lines = []; for (const w of q.text.split(" ")) { const test = line ? line + " " + w : w; if (qc.measureText(test).width > 870 && line) { lines.push(line); line = w; } else line = test; } if (line) lines.push(line); lines.slice(0, 2).forEach((s, i) => qc.fillText(s, 75, 133 + i * 47)); quoteTex.needsUpdate = true; }
                function setReaction(name, q) { for (const p of parts) { const delta = p.node.rotation.y - p.rot.y; p.node.rotation.y = p.rot.y + Math.atan2(Math.sin(delta), Math.cos(delta)); } active = name; started = performance.now(); shownAt = started; quoteActive = Boolean(q); if (q) { drawQuote(q); sprite.visible = true; } else { sprite.visible = false; qm.opacity = 0; } wake(); }
                playRef.current = setReaction;
                function wake() { if (!frame && !dead && !lost && visible && !document.hidden) frame = requestAnimationFrame(tick); }
                function updatePointer(e) { const r = el.getBoundingClientRect(); pointer.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); }
                function hit() { scene.updateMatrixWorld(true); ray.setFromCamera(pointer, camera); return ray.intersectObjects(pickables, false)[0]?.object.userData.studyObject || null; }
                const move = e => { if (e.pointerType === "touch") return; updatePointer(e); inside = true; hover = hit(); el.style.cursor = hover ? "pointer" : "default"; wake(); };
                const leave = () => { inside = false; hover = null; el.style.cursor = ""; wake(); };
                const cancel = () => { press = null; };
                const down = e => { if (e.target.closest("button")) return; press = { x: e.clientX, y: e.clientY }; };
                const up = e => { if (!press) return; const start = press; press = null; if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 12) return; updatePointer(e); const name = hit(); if (name) selectObject(name); };
                function tick(now) {
                    frame = 0; if (dead || lost || !visible || document.hidden) return;
                    const dt = Math.min(2, last ? (now - last) / 16.667 : 1); last = now;
                    const staticMotion = reduced.matches || pausedRef.current, t = (now - started) / 1000;
                    const click = active && !staticMotion && t < 2.1, clickedBook = click && BOOKS.includes(active), hoverBook = !staticMotion && BOOKS.includes(hover);
                    const fan = clickedBook ? pulse(t, .42, .65, .75) : hoverBook ? .60 : 0;
                    const capJump = click && active === "Cap" ? pulse(t, .32, .25, .75) : 0;
                    let moving = false;
                    model.updateMatrixWorld(true);
                    for (const p of parts) {
                        p.goal.copy(p.base); let rx = 0, ry = 0, rz = 0, scale = 1;
                        const i = BOOKS.indexOf(p.name);
                        if (i >= 0) {
                            p.goal.y += fan * [0, .40, .96][i]; p.goal.x += fan * [0, -.16, .20][i]; ry += fan * [0, -.16, .22][i];
                            if (clickedBook && p.name === "Book2" && active === "Book2") { const spin = ease((t - .4) / .85); ry += Math.PI * 2 * spin; rx += .12 * pulse(t, .45, .25, .65); }
                            else if (clickedBook && p.name === active) { rz += .13 * pulse(t, .35, .55, .65) * (i === 1 ? -1 : 1); }
                        } else if (p.name === "Cap") { p.goal.y += fan * 1.28 + capJump * .70; p.goal.x += fan * .25; rz += capJump * .23; ry += capJump * .45; }
                        else {
                            if (inside && !staticMotion && hover !== p.name && (!click || active !== p.name)) { world.copy(p.base); p.node.parent.localToWorld(world); projected.copy(world).project(camera); let dx = projected.x - pointer.x, dy = projected.y - pointer.y; const d = Math.hypot(dx, dy); if (d > .015 && d < .42) { const f = (1 - d / .42) ** 2; p.goal.x += dx / d * f * .34; p.goal.y += dy / d * f * .30; } }
                            if (!staticMotion && hover === p.name) { p.goal.y += .13; scale = 1.06; rz = .09; }
                            if (click && active === p.name) { const a = pulse(t, .27, .35, .65); p.goal.y += .36 * a; scale += .10 * a; if (p.name === "Brand" || p.name === "Ring") ry += Math.PI * 2 * ease(t / 1.25); else { rz += .28 * a; ry += .32 * a; } }
                        }
                        // Wrap completed turns to the equivalent rest angle instead of spinning backwards.
                        if (!click && (p.name === "Brand" || p.name === "Ring" || p.name === "Book2")) { while (p.node.rotation.y - p.rot.y > Math.PI) p.node.rotation.y -= Math.PI * 2; }
                        const k = staticMotion ? 1 : 1 - Math.exp(-.19 * dt);
                        if (staticMotion) { p.node.position.copy(p.goal); p.vel.set(0, 0, 0); } else { p.vel.addScaledVector(world.copy(p.goal).sub(p.node.position), .13 * dt); p.vel.multiplyScalar(Math.pow(.73, dt)); p.node.position.addScaledVector(p.vel, dt); }
                        p.node.rotation.x += (p.rot.x + rx - p.node.rotation.x) * k; p.node.rotation.y += (p.rot.y + ry - p.node.rotation.y) * k; p.node.rotation.z += (p.rot.z + rz - p.node.rotation.z) * k;
                        p.node.scale.lerp(world.copy(p.scale).multiplyScalar(scale), k);
                        if (p.node.position.distanceToSquared(p.goal) > 1e-6 || p.vel.lengthSq() > 1e-6 || Math.abs(p.node.rotation.y - p.rot.y - ry) > .003 || Math.abs(p.node.rotation.z - p.rot.z - rz) > .003 || Math.abs(p.node.scale.x - p.scale.x * scale) > .003) moving = true;
                    }
                    // Avoid a sudden reverse spin after a turn; keep animation alive while settling.
                    contact.material.opacity = .75 - .18 * fan; contact.scale.setScalar(1 + .12 * fan);
                    if (quoteActive) { const qtime = (now - shownAt) / 1000; const a = staticMotion ? 1 : ease(qtime / .34); const fade = 1 - ease((qtime - 5.7) / .7); qm.opacity = a * fade; sprite.visible = qtime < 6.4; const distance = 10.2; const height = 2 * distance * Math.tan(T.MathUtils.degToRad(camera.fov / 2)); const w = Math.min(height * camera.aspect * .88, 4.6); sprite.scale.set(w * (.93 + .07 * a), w * .25 * (.93 + .07 * a), 1); anchor.set(0, .77 - (1 - a) * .12, .5).unproject(camera); sprite.position.copy(camera.position).addScaledVector(anchor.sub(camera.position).normalize(), distance); if (qtime >= 6.4) quoteActive = false; }
                    render(); if (click || moving || quoteActive || capJump > 0) wake(); else last = 0;
                }
                const resize = new ResizeObserver(size); resize.observe(el); const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) wake(); else { cancelAnimationFrame(frame); frame = 0; last = 0; hover = null; inside = false; } }); io.observe(el);
                const visibility = () => { if (document.hidden) { cancelAnimationFrame(frame); frame = 0; last = 0; } else wake(); }; const motionChange = () => wake(); const contextLost = e => { e.preventDefault(); lost = true; cancelAnimationFrame(frame); frame = 0; playRef.current = null; setReady(false); };
                el.addEventListener("pointermove", move, { passive: true }); el.addEventListener("pointerleave", leave); el.addEventListener("pointerdown", down); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", cancel); document.addEventListener("visibilitychange", visibility); reduced.addEventListener("change", motionChange); renderer.domElement.addEventListener("webglcontextlost", contextLost);
                cleanup = () => { playRef.current = null; resize.disconnect(); io.disconnect(); el.removeEventListener("pointermove", move); el.removeEventListener("pointerleave", leave); el.removeEventListener("pointerdown", down); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", cancel); document.removeEventListener("visibilitychange", visibility); reduced.removeEventListener("change", motionChange); renderer.domElement.removeEventListener("webglcontextlost", contextLost); releaseModel(); floor.geometry.dispose(); floor.material.dispose(); contact.geometry.dispose(); contact.material.dispose(); shadowTex.dispose(); qm.dispose(); quoteTex.dispose(); key.shadow.dispose(); };
                // Reuse the same controller when motion is toggled.
                playRef.current = (name, q) => { if (name === undefined) { wake(); return; } setReaction(name, q); };
                size(); if (quoteRef.current) setReaction(quoteRef.current.name, quoteRef.current); setReady(true);
            } catch (e) { if (!dead) { console.warn("Learnix 3D fallback", e); setReady(false); playRef.current = null; } renderer?.dispose(); host.replaceChildren(); }
        }
        loaderObserver = new IntersectionObserver(([e]) => { if (e.isIntersecting) { loaderObserver.disconnect(); void init(); } }, { rootMargin: "100px" }); loaderObserver.observe(el);
        return () => { dead = true; loaderObserver.disconnect(); cancelAnimationFrame(frame); cleanup(); renderer?.dispose(); host.replaceChildren(); };
    }, []);
    return <div className="lnxv3-experience" aria-label="Interactive study sculpture">
        <div className="lnxh-universe lnxv3-stage" ref={stage}>
            <div className="lnxh-art-halo" aria-hidden="true" />
            <img className={`lnxh-art-poster ${ready ? "lnxh-art-hidden" : ""}`} src="/study-universe.webp" alt="Blue and gold books, graduation cap and Learnix logo" width="720" height="660" decoding="async" />
            <div ref={mount} className={`lnxh-webgl ${ready ? "lnxh-webgl-ready" : ""}`} aria-hidden="true" />
            {!ready && quote && <div key={quote.key} className="lnxv3-fallback-quote"><small>{quote.label}</small><strong>{quote.text}</strong></div>}
            {!quote && <span className="lnxh-art-label lnxh-art-label-top" aria-hidden="true"><span>✦</span> A little progress every day.</span>}
            <span className="lnxh-art-label lnxh-art-label-bottom" aria-hidden="true"><span>↗</span> Learn. Share. Grow.</span>
        </div>
        <p className="lnxv3-hint">{ready ? "Tap an object to discover a little inspiration." : "Choose an object for a little inspiration."}</p>
        <div className="lnxv3-controls" aria-label="Explore study objects">
            {CONTROLS.map(([name, label]) => <button key={name} type="button" className="lnxv3-chip" onClick={() => selectObject(name)}>{label}</button>)}
            <button type="button" className="lnxv3-chip lnxv3-motion" aria-pressed={paused} onClick={() => { pausedRef.current = !pausedRef.current; setPaused(pausedRef.current); playRef.current?.(); }}>{paused ? "Resume motion" : "Pause motion"}</button>
            {quote && <button type="button" className="lnxv3-chip" onClick={clear}>Dismiss quote</button>}
        </div>
        <p className="lnxv3-sr" role="status" aria-live="polite">{quote ? `${quote.label}: ${quote.text}` : ""}</p>
    </div>;
}
