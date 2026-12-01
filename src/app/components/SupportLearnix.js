
"use client";

import { useId, useRef, useState } from "react";
import {
  Heart,
  HeartHandshake,
  ShieldCheck,
  ArrowRight,
  Sparkles,
  LoaderCircle,
  CheckCircle2,
  CircleAlert,
  Info,
} from "lucide-react";

import { authFetch } from "@/lib/clientAuth";
import {
  loadRazorpayCheckout,
  readResponse,
} from "@/lib/razorpayCheckout";

import "./styles/SupportLearnix.css";

const presets = [10, 20, 50, 100, 500, 1000];

const rupees = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

function post(url, body) {
  return authFetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...body,
      purpose: "contribution",
    }),
  }).then(readResponse);
}

export default function SupportLearnix() {
  const titleId = useId();
  const errorId = useId();

  const [amountInput, setAmountInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const [pending, setPending] = useState(null);

  const locked = useRef(false);

  const amount = /^\d+(\.\d{1,2})?$/.test(amountInput.trim())
    ? Math.round(Number(amountInput) * 100)
    : 0;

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
    const value = event.target.value;

    if (/^\d*(\.\d{0,2})?$/.test(value)) {
      setAmountInput(value);
      setNotice(null);
    }
  }

  async function verify(payload) {
    setNotice({
      kind: "info",
      text: "Verifying your payment…",
    });

    try {
      const result = await post("/api/verify-payment", payload);

      setPending(null);
      setAmountInput("");

      setNotice({
        kind: "success",
        text: `Thank you for your ${rupees.format(
          result.amount / 100
        )} contribution! Payment reference: ${result.payment_id}.`,
      });
    } catch (error) {
      setPending(payload);

      setNotice({
        kind: "error",
        text: error.message || "Payment verification failed.",
      });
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

    setNotice({
      kind: "info",
      text: "Opening secure checkout…",
    });

    try {
      if (!(await loadRazorpayCheckout())) {
        throw new Error(
          "Checkout could not load. Please try again."
        );
      }

      const order = await post("/api/create-order", {
        amount,
      });

      const context = {
        razorpay_order_id: order.order_id,
        checkoutToken: order.checkoutToken,
      };

      let verifying = false;
      let failed = false;

      const report = (checkoutEvent) => {
        void post("/api/verify-payment", {
          ...context,
          checkoutEvent,
        }).catch(() => {});
      };

      const checkout = new window.Razorpay({
        key: order.keyId,
        order_id: order.order_id,
        amount: order.amount,
        currency: order.currency,

        name: "Learnix",
        description: "Voluntary contribution",

        theme: {
          color: "#0875D1",
        },

        handler: (payment) => {
          verifying = true;
          void verify({
            ...payment,
            ...context,
          });
        },

        modal: {
          ondismiss: () => {
            if (verifying) return;

            if (!failed) {
              report("cancelled");

              setNotice({
                kind: "info",
                text: "Checkout closed. No payment was confirmed.",
              });
            }

            unlock();
          },
        },
      });

      checkout.on("payment.failed", () => {
        if (verifying) return;

        failed = true;
        report("failed");

        setNotice({
          kind: "error",
          text: "Payment failed. You can retry in checkout.",
        });
      });

      checkout.open();
    } catch (error) {
      setNotice({
        kind: "error",
        text: error.message || "Something went wrong.",
      });

      unlock();
    }
  }

  const NoticeIcon =
    notice?.kind === "success"
      ? CheckCircle2
      : notice?.kind === "error"
      ? CircleAlert
      : Info;

  return (
    <section
      className="lx-give"
      aria-labelledby={titleId}
    >
      {/* Introduction */}
      <div className="lx-give-intro">
        <div className="lx-give-brand">
          <div className="lx-give-emblem">
            <HeartHandshake
              size={29}
              strokeWidth={1.8}
              aria-hidden="true"
            />

            <span className="lx-give-sparkle">
              <Sparkles size={13} aria-hidden="true" />
            </span>
          </div>

          <span className="lx-give-tag">
            Built for students
          </span>
        </div>

        <h2 id={titleId} className="lx-give-title">
          Support <span>Learnix.</span>
        </h2>

        <p className="lx-give-description">
          Love using Learnix? Your contribution helps us
          build a better learning experience for students.
        </p>

        <div className="lx-give-note">
          <Heart
            size={15}
            fill="currentColor"
            aria-hidden="true"
          />
          <span>Entirely optional. Every bit helps.</span>
        </div>
      </div>

      {/* Contribution form */}
      <form
        className="lx-give-form"
        onSubmit={submit}
        aria-busy={busy}
      >
        <fieldset disabled={busy || Boolean(pending)}>
          <legend className="lx-give-label">
            Choose your contribution
          </legend>

          {/* Compact preset pills */}
          <div className="lx-give-presets">
            {presets.map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={valid && amount === value * 100}
                className="lx-give-pill"
                onClick={() => selectAmount(value)}
              >
                {rupees.format(value)}
              </button>
            ))}
          </div>

          {/* Main amount input */}
          <label
            className={`lx-give-amount ${
              invalid ? "lx-give-amount-invalid" : ""
            }`}
          >
            <span className="lx-give-amount-label">
              Your amount
            </span>

            <div className="lx-give-amount-row">
              <span
                className="lx-give-currency"
                aria-hidden="true"
              >
                ₹
              </span>

              <input
                type="text"
                inputMode="decimal"
                placeholder="0"
                value={amountInput}
                onChange={changeAmount}
                autoComplete="off"
                aria-label="Contribution amount in rupees"
                aria-invalid={invalid}
                aria-describedby={invalid ? errorId : undefined}
              />

              <span
                className="lx-give-currency-code"
                aria-hidden="true"
              >
                INR
              </span>
            </div>
          </label>

          {invalid && (
            <small
              id={errorId}
              className="lx-give-validation"
            >
              Enter a valid amount of at least ₹1.
            </small>
          )}
        </fieldset>

        {/* Payment button */}
        <button
          className="lx-give-submit"
          type="submit"
          disabled={busy || (!pending && !valid)}
        >
          {busy ? (
            <LoaderCircle
              size={19}
              className="lx-give-spinner"
              aria-hidden="true"
            />
          ) : (
            <Heart
              size={19}
              className="lx-give-button-heart"
              aria-hidden="true"
            />
          )}

          <span>
            {busy
              ? "Processing…"
              : pending
              ? "Retry verification"
              : valid
              ? `Contribute ${rupees.format(amount / 100)}`
              : "Contribute"}
          </span>

          {!busy && (
            <ArrowRight
              size={18}
              className="lx-give-arrow"
              aria-hidden="true"
            />
          )}
        </button>

        <div className="lx-give-secure">
          <ShieldCheck size={14} aria-hidden="true" />
          <span>Secure payments via Razorpay</span>
        </div>

        {notice && (
          <div
            className={`lx-give-notice lx-give-notice-${notice.kind}`}
            role={notice.kind === "error" ? "alert" : "status"}
          >
            <NoticeIcon size={18} aria-hidden="true" />
            <span>{notice.text}</span>
          </div>
        )}
      </form>
    </section>
  );
}
