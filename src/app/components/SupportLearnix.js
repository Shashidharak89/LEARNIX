"use client";

import { useRef, useState } from "react";
import { FiHeart, FiLock } from "react-icons/fi";
import { authFetch } from "@/lib/clientAuth";
import { loadRazorpayCheckout, readResponse } from "@/lib/razorpayCheckout";
import "./styles/SupportLearnix.css";

const presets = [10, 20, 50, 100, 500, 1000];
const rupees = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 0 });

function post(url, body) {
  return authFetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...body, purpose: "contribution" }),
  }).then(readResponse);
}

export default function SupportLearnix() {
  const [choice, setChoice] = useState(null);
  const [custom, setCustom] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const [pending, setPending] = useState(null);
  const locked = useRef(false);
  const inputRef = useRef(null);
  const amount = choice === "custom" && /^\d+(\.\d{1,2})?$/.test(custom.trim())
    ? Math.round(Number(custom) * 100)
    : typeof choice === "number" ? choice * 100 : 0;
  const valid = Number.isSafeInteger(amount) && amount >= 100;

  function unlock() {
    locked.current = false;
    setBusy(false);
  }

  async function verify(payload) {
    setNotice({ kind: "info", text: "Verifying your payment…" });
    try {
      const result = await post("/api/verify-payment", payload);
      setPending(null);
      setChoice(null);
      setCustom("");
      setNotice({
        kind: "success",
        text: `Thank you! Your ${rupees.format(result.amount / 100)} contribution was received. Payment reference: ${result.payment_id}.`,
      });
    } catch (error) {
      setPending(payload);
      setNotice({ kind: "error", text: error.message });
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
      if (!await loadRazorpayCheckout()) throw new Error("Checkout could not load. Please try again.");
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
        theme: { color: "#0284c7" },
        handler: (payment) => {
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
      setNotice({ kind: "error", text: error.message });
      unlock();
    }
  }

  return (
    <section className="lx-support" aria-labelledby="lx-support-title">
      <div className="lx-support-intro">
        <span className="lx-support-icon"><FiHeart aria-hidden="true" /></span>
        <div>
          <h2 id="lx-support-title">Support Learnix 💛</h2>
          <p>Enjoying Learnix? Your contribution helps us improve the platform and build a better learning experience for students.</p>
          <span className="lx-support-voluntary">100% voluntary</span>
        </div>
      </div>
      <form onSubmit={submit} className="lx-support-form">
        <fieldset disabled={busy || Boolean(pending)}>
          <legend className="lx-support-sr">Contribution amount</legend>
          <div className="lx-support-amounts">
            {[...presets, "custom"].map((value) => (
              <label key={value}>
                <input className="lx-support-sr" type="radio" name="contribution-amount" checked={choice === value}
                  onChange={() => setChoice(value)}
                  onClick={() => { if (value === "custom") window.requestAnimationFrame(() => inputRef.current?.focus()); }} />
                <span>{value === "custom" ? "Custom amount" : rupees.format(value)}</span>
              </label>
            ))}
          </div>
          {choice === "custom" && (
            <label className="lx-support-custom">
              <span>Amount in rupees</span>
              <input ref={inputRef} inputMode="decimal" placeholder="Minimum ₹1" value={custom}
                onChange={(event) => setCustom(event.target.value)} aria-invalid={Boolean(custom) && !valid} />
              {custom && !valid && <small>Enter at least ₹1 with up to two decimal places.</small>}
            </label>
          )}
        </fieldset>
        <button className="lx-support-pay" disabled={busy || (!pending && !valid)} type="submit">
          <FiHeart aria-hidden="true" />
          {busy ? "Please wait…" : pending ? "Retry verification" : valid ? `Contribute ${rupees.format(amount / 100)}` : "Contribute"}
        </button>
        <small className="lx-support-secure"><FiLock aria-hidden="true" /> Secure payments via Razorpay</small>
        {notice && <p className={`lx-support-notice is-${notice.kind}`} role={notice.kind === "error" ? "alert" : "status"}>{notice.text}</p>}
      </form>
      <p className="lx-support-footer">Every contribution matters. Thank you for being part of Learnix.</p>
    </section>
  );
}
