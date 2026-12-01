"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Heart, HeartHandshake, BookOpen, ShieldCheck, ArrowRight, Sparkles, LoaderCircle, CheckCircle2, CircleAlert, Info } from "lucide-react";
import { authFetch } from "@/lib/clientAuth";
import { loadRazorpayCheckout, readResponse } from "@/lib/razorpayCheckout";
import "./styles/SupportLearnix.css";

const presets = [10, 20, 50, 100, 500, 1000];
const rupees = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 0, maximumFractionDigits: 2 });

function post(url, body) {
  return authFetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...body, purpose: "contribution" }),
  }).then(readResponse);
}

const orbitPieces = [
  { x: -62, y: -31, size: 34, kind: "book", color: "blue" },
  { x: 60, y: -39, size: 36, kind: "star", color: "yellow" },
  { x: -57, y: 38, size: 21, kind: "orb", color: "yellow" },
  { x: 59, y: 36, size: 25, kind: "orb", color: "blue" },
  { x: -9, y: -59, size: 12, kind: "orb", color: "blue" },
  { x: 10, y: 62, size: 14, kind: "orb", color: "yellow" },
  { x: 76, y: 0, size: 10, kind: "orb", color: "blue" },
];

// No React renders on mousemove. The loop runs only while the sculpture settles.
function useOrbitMotion(rootRef, sceneRef) {
  useEffect(() => {
    const root = rootRef.current;
    const scene = sceneRef.current;
    if (!root || !scene) return;
    const media = window.matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
    const nodes = [...scene.querySelectorAll("[data-orbit-piece]")];
    const core = scene.querySelector("[data-orbit-heart]");
    const state = nodes.map(() => ({ x: 0, y: 0, z: 0, r: 0, vx: 0, vy: 0, vz: 0, vr: 0 }));
    let pointer = null, frame = 0, last = 0;
    let rx = 0, ry = 0;
    const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
    function step(now) {
      frame = 0;
      const dt = last ? clamp((now - last) / 16.667, 0.25, 2) : 1;
      last = now;
      const rect = scene.getBoundingClientRect();
      const scale = rect.width / 320;
      const px = pointer ? (pointer.x - rect.left - rect.width / 2) / scale : 9999;
      const py = pointer ? (pointer.y - rect.top - rect.height / 2) / scale : 9999;
      const near = clamp(1 - Math.hypot(px, py) / 170, 0, 1);
      const force = near * near * (3 - 2 * near);
      let moving = false;
      // Critically damped-ish spring, integrated in small steps.
      const steps = Math.ceil(dt * 2), h = dt / steps;
      nodes.forEach((node, i) => {
        const p = orbitPieces[i], s = state[i];
        const len = Math.hypot(p.x, p.y) || 1;
        const dx = p.x - px, dy = p.y - py;
        const d = Math.hypot(dx, dy) || 1;
        const local = clamp(1 - d / 105, 0, 1) * force;
        const target = {
          x: p.x / len * 49 * force + dx / d * 24 * local,
          y: p.y / len * 39 * force + dy / d * 20 * local,
          z: 34 * force * (i % 2 ? 1 : -0.4),
          r: (i % 2 ? 1 : -1) * 24 * force,
        };
        for (let j = 0; j < steps; j++) {
          for (const axis of ["x", "y", "z", "r"]) {
            const v = "v" + axis;
            s[v] += ((target[axis] - s[axis]) * .13 - s[v] * .53) * h;
            s[axis] += s[v] * h;
          }
        }
        for (const axis of ["x", "y", "z", "r"]) {
          if (Math.abs(target[axis] - s[axis]) > .08 || Math.abs(s["v" + axis]) > .05) moving = true;
        }
        node.style.transform = `translate3d(${(s.x * scale).toFixed(2)}px,${(s.y * scale).toFixed(2)}px,${s.z.toFixed(2)}px) rotate(${s.r.toFixed(2)}deg)`;
      });
      const tx = clamp(-py / 10, -13, 13) * force, ty = clamp(px / 10, -15, 15) * force;
      const blend = 1 - Math.pow(.78, dt);
      rx += (tx - rx) * blend; ry += (ty - ry) * blend;
      core.style.transform = `rotateX(${(9 + rx).toFixed(2)}deg) rotateY(${(-14 + ry).toFixed(2)}deg) rotateZ(-8deg)`;
      if (moving || Math.abs(tx-rx) > .05 || Math.abs(ty-ry) > .05) frame = requestAnimationFrame(step);
      else last = 0;
    }
    function wake() { if (!frame && media.matches) { last = 0; frame = requestAnimationFrame(step); } }
    function move(e) { if (!media.matches || e.pointerType !== "mouse") return; pointer = { x: e.clientX, y: e.clientY }; wake(); }
    function leave() { pointer = null; wake(); }
    function reset() { pointer = null; if (frame) cancelAnimationFrame(frame); frame = 0; last = 0; rx = ry = 0; state.forEach(s => Object.keys(s).forEach(k => s[k] = 0)); nodes.forEach(n => n.style.removeProperty("transform")); core.style.removeProperty("transform"); }
    root.addEventListener("pointermove", move, { passive: true });
    root.addEventListener("pointerleave", leave);
    window.addEventListener("blur", leave);
    window.addEventListener("scroll", leave, { passive: true });
    window.addEventListener("resize", leave, { passive: true });
    media.addEventListener("change", reset);
    return () => { reset(); root.removeEventListener("pointermove", move); root.removeEventListener("pointerleave", leave); window.removeEventListener("blur", leave); window.removeEventListener("scroll", leave); window.removeEventListener("resize", leave); media.removeEventListener("change", reset); };
  }, [rootRef, sceneRef]);
}

function HeartOrbit({ sceneRef }) {
  return (
    <div className="lx-give-scene" ref={sceneRef} aria-hidden="true">
      <span className="lx-give-art-glow" />
      <span className="lx-give-ground" />
      <div className="lx-give-heart3d" data-orbit-heart>
        {Array.from({ length: 9 }, (_, i) => (
          <svg key={i} className="lx-give-heart-layer" style={{ "--layer": i }} viewBox="0 0 120 112">
            <path d="M60 104C48 94 7 66 7 36 7 3 44-4 60 23 76-4 113 3 113 36 113 66 72 94 60 104Z" fill={i === 8 ? "#FFD84A" : i > 5 ? "#F4BB24" : "#D99A0D"} />
            {i === 8 && <path d="M19 37C18 19 37 10 47 18" fill="none" stroke="#FFF4B4" strokeWidth="7" strokeLinecap="round" opacity=".93" />}
          </svg>
        ))}
      </div>
      {orbitPieces.map((p, i) => (
        <span key={i} className={`lx-give-piece lx-give-piece-${p.color} lx-give-piece-${p.kind}`} data-orbit-piece style={{ "--ox": `${50 + p.x / 3.2}%`, "--oy": `${50 + p.y / 2.3}%`, "--size": `${p.size}px`, "--rest-tilt": `${i % 2 ? 12 : -12}deg` }}>
          <span className="lx-give-piece-face">{p.kind === "book" ? <BookOpen size={18} strokeWidth={2.4} /> : p.kind === "star" ? <Sparkles size={20} strokeWidth={2.5} /> : null}</span>
        </span>
      ))}
    </div>
  );
}

export default function SupportLearnix() {
  const rootRef = useRef(null);
  const sceneRef = useRef(null);
  useOrbitMotion(rootRef, sceneRef);
  const titleId = useId();
  const errorId = useId();
  const [amountInput, setAmountInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const [pending, setPending] = useState(null);
  const locked = useRef(false);
  const amount = /^\d+(\.\d{1,2})?$/.test(amountInput.trim()) ? Math.round(Number(amountInput) * 100) : 0;
  const valid = Number.isSafeInteger(amount) && amount >= 100;
  const invalid = Boolean(amountInput) && !valid;

  function unlock() {
    locked.current = false;
    setBusy(false);
  }

  function selectAmount(value) {
    setAmountInput(String(value));
    setNotice(null);
  }

  function changeAmount(event) {
    setAmountInput(event.target.value);
    setNotice(null);
  }

  async function verify(payload) {
    setNotice({ kind: "info", text: "Verifying your payment…" });
    try {
      const result = await post("/api/verify-payment", payload);
      setPending(null);
      setAmountInput("");
      setNotice({ kind: "success", text: `Your ${rupees.format(result.amount / 100)} contribution means a lot. Thank you for supporting Learnix!`, reference: result.payment_id });
    } catch (error) {
      setPending(payload);
      setNotice({ kind: "error", text: error.message || "Payment verification failed." });
    } finally {
      unlock();
    }
  }

  async function submit(event) {
    event.preventDefault();
    if (locked.current || (!pending && !valid)) return;
    locked.current = true;
    setBusy(true);
    if (pending) {
      await verify(pending);
      return;
    }
    setNotice({ kind: "info", text: "Opening secure checkout…" });
    try {
      if (!(await loadRazorpayCheckout())) throw new Error("Checkout could not load. Please try again.");
      const order = await post("/api/create-order", { amount });
      const context = { razorpay_order_id: order.order_id, checkoutToken: order.checkoutToken };
      let verifying = false;
      let failed = false;
      const report = (checkoutEvent) => {
        void post("/api/verify-payment", { ...context, checkoutEvent }).catch(() => {});
      };
      const checkout = new window.Razorpay({
        key: order.keyId,
        order_id: order.order_id,
        amount: order.amount,
        currency: order.currency,
        name: "Learnix",
        description: "Voluntary contribution",
        theme: { color: "#0759cc" },
        handler: (payment) => {
          if (verifying) return;
          verifying = true;
          void verify({ ...payment, ...context });
        },
        modal: {
          ondismiss: () => {
            if (verifying) return;
            if (!failed) {
              report("cancelled");
              setNotice({ kind: "info", text: "Checkout closed. No payment was confirmed." });
            }
            unlock();
          },
        },
      });
      checkout.on("payment.failed", () => {
        if (verifying) return;
        failed = true;
        report("failed");
        setNotice({ kind: "error", text: "Payment failed. You can retry in checkout." });
      });
      checkout.open();
    } catch (error) {
      setNotice({ kind: "error", text: error.message || "Something went wrong." });
      unlock();
    }
  }

  const NoticeIcon = notice?.kind === "success" ? CheckCircle2 : notice?.kind === "error" ? CircleAlert : Info;

  return (
    <section className="lx-give" ref={rootRef} aria-labelledby={titleId}>
      <div className="lx-give-intro">
        <div className="lx-give-brand"><HeartOrbit sceneRef={sceneRef} /></div>
        <span className="lx-give-tag">Made for students</span>
        <h2 id={titleId} className="lx-give-title">Love learning?<br /><span>Support Learnix.</span></h2>
        <p className="lx-give-description">Enjoy using Learnix? Your support helps me improve the platform for students.</p>
        <div className="lx-give-note"><HeartHandshake size={18} aria-hidden="true" /><span>Always optional. Always appreciated.</span></div>
      </div>
      <form className="lx-give-form" onSubmit={submit} aria-busy={busy}>
        <fieldset disabled={busy || Boolean(pending)}>
          <legend className="lx-give-label">Make a contribution</legend>
          <div className="lx-give-presets">
            {presets.map((value) => (
              <button key={value} type="button" aria-pressed={valid && amount === value * 100} className="lx-give-pill" onClick={() => selectAmount(value)}>{rupees.format(value)}</button>
            ))}
          </div>
          <label className={`lx-give-amount ${invalid ? "lx-give-amount-invalid" : ""}`}>
            <span className="lx-give-amount-label">Your amount</span>
            <span className="lx-give-amount-row">
              <span className="lx-give-currency" aria-hidden="true">₹</span>
              <input type="text" inputMode="decimal" placeholder="0" value={amountInput} onChange={changeAmount} autoComplete="off" aria-label="Contribution amount in rupees" aria-invalid={invalid} aria-describedby={invalid ? errorId : undefined} />
              <span className="lx-give-currency-code" aria-hidden="true">INR</span>
            </span>
          </label>
          {invalid && <small id={errorId} className="lx-give-validation">Enter at least ₹1, with up to two decimal places.</small>}
        </fieldset>
        <button className="lx-give-submit" type="submit" disabled={busy || (!pending && !valid)}>
          {busy ? <LoaderCircle size={19} className="lx-give-spinner" aria-hidden="true" /> : <Heart size={19} className="lx-give-button-heart" aria-hidden="true" />}
          <span>{busy ? "Processing…" : pending ? "Retry verification" : valid ? `Contribute ${rupees.format(amount / 100)}` : "Contribute"}</span>
          {!busy && <ArrowRight size={18} className="lx-give-arrow" aria-hidden="true" />}
        </button>
        <div className="lx-give-secure"><ShieldCheck size={15} aria-hidden="true" /><span>Secure payments via Razorpay</span></div>
        {notice && <div className={`lx-give-notice lx-give-notice-${notice.kind}`} role={notice.kind === "error" ? "alert" : "status"}>
          <span className="lx-give-notice-icon"><NoticeIcon size={21} aria-hidden="true" /></span>
          <span>{notice.kind === "success" && <strong>You're part of the journey!<br /></strong>}{notice.text}{notice.reference && <small className="lx-give-reference">Payment reference: {notice.reference}</small>}</span>
        </div>}
      </form>
    </section>
  );
}
