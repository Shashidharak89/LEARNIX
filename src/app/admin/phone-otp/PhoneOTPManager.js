"use client";

import { useCallback, useEffect, useState } from "react";
import { FiCheck, FiClock, FiSend, FiShield, FiSmartphone } from "react-icons/fi";
import { authFetch } from "@/lib/clientAuth";
import AdminPhoneOTP from "./AdminPhoneOTP";
import "./phone-otp.css";

const DAILY_LIMIT = 9;

function formatSentAt(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Time unavailable";
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(date);
}

export default function PhoneOTPManager() {
  const [usage, setUsage] = useState(null);
  const [historyDate, setHistoryDate] = useState("");
  const [selectedHistory, setSelectedHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(true);

  const loadUsage = useCallback(async () => {
    try {
      const response = await authFetch("/api/admin/phone-otp", { cache: "no-store" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not load today's OTP usage.");
      setUsage(data);
      setHistoryDate((current) => current || data.date);
      setLoadError("");
    } catch (error) {
      setLoadError(error.message || "Could not load today's OTP usage.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadUsage(); }, [loadUsage]);

  const loadHistory = useCallback(async (date) => {
    if (!date || date === usage?.date) return;
    setHistoryLoading(true);
    try {
      const response = await authFetch(`/api/admin/phone-otp?date=${encodeURIComponent(date)}`, { cache: "no-store" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not load OTP history.");
      setSelectedHistory(Array.isArray(data.history) ? data.history : []);
      setHistoryError("");
    } catch (error) {
      setSelectedHistory([]);
      setHistoryError(error.message || "Could not load OTP history.");
    } finally {
      setHistoryLoading(false);
    }
  }, [usage?.date]);

  useEffect(() => {
    if (historyDate && historyDate !== usage?.date) loadHistory(historyDate);
  }, [historyDate, loadHistory, usage?.date]);

  const sent = usage?.sent || 0;
  const reserved = usage?.reserved || 0;
  const consumedSlots = Math.min(DAILY_LIMIT, sent + reserved);
  const remaining = Math.max(0, DAILY_LIMIT - consumedSlots);
  const limitReached = remaining === 0;
  const progress = Math.min(100, (consumedSlots / DAILY_LIMIT) * 100);
  const visibleHistory = historyDate === usage?.date ? usage?.history || [] : selectedHistory;

  return (
    <main className="phone-otp-page">
      <header className="phone-otp-heading">
        <div className="phone-otp-heading-icon"><FiSmartphone aria-hidden="true" /></div>
        <div>
          <p className="phone-otp-eyebrow">Admin tools</p>
          <h1>Phone OTP</h1>
          <p className="phone-otp-description">Send and verify a phone number with a shared daily limit.</p>
        </div>
      </header>

      <section className="phone-otp-limit-card" aria-label="Daily OTP sending limit">
        <div className="phone-otp-limit-top">
          <div className="phone-otp-limit-icon"><FiShield aria-hidden="true" /></div>
          <div className="phone-otp-limit-copy">
            <h2>Daily send limit</h2>
            <p>Up to 9 OTPs can be sent successfully each day across the admin team.</p>
          </div>
          <div className={`phone-otp-counter${limitReached ? " is-full" : ""}`}>
            {loading ? "—" : `${sent} / ${DAILY_LIMIT}`}
            <span>sent today</span>
          </div>
        </div>
        <div className="phone-otp-progress" role="progressbar" aria-label="Daily OTP limit used" aria-valuemin={0} aria-valuemax={DAILY_LIMIT} aria-valuenow={consumedSlots}>
          <span style={{ width: `${progress}%` }} />
        </div>
        <div className="phone-otp-limit-meta">
          <span><FiCheck aria-hidden="true" /> {loading ? "Checking usage…" : `${sent} successful ${sent === 1 ? "send" : "sends"}`}</span>
          <span><FiClock aria-hidden="true" /> {loading ? "" : `${remaining} ${remaining === 1 ? "slot" : "slots"} remaining${usage?.date ? ` · resets midnight IST (${usage.date})` : ""}`}</span>
        </div>
        {reserved > 0 && <p className="phone-otp-reserved-note">{reserved} send {reserved === 1 ? "slot is" : "slots are"} being processed.</p>}
        {loadError && <p className="phone-otp-load-error" role="alert">{loadError} OTP sending stays locked until usage can be confirmed.</p>}
      </section>

      <section className="phone-otp-history-card" aria-labelledby="phone-otp-history-title">
        <div className="phone-otp-history-heading">
          <div>
            <h2 id="phone-otp-history-title">OTP send history</h2>
            <p>Successful OTP requests recorded for the selected day.</p>
          </div>
          <div className="phone-otp-history-controls">
            <input
              aria-label="Choose OTP history date"
              type="date"
              value={historyDate}
              max={usage?.date}
              onChange={(event) => setHistoryDate(event.target.value)}
            />
            <span className="phone-otp-history-count">{historyLoading ? "Loading" : `${visibleHistory.length} records`}</span>
          </div>
        </div>
        {historyError ? <p className="phone-otp-load-error" role="alert">{historyError}</p> : null}
        {visibleHistory.length ? (
          <ul className="phone-otp-history-list">
            {visibleHistory.map((entry, index) => (
              <li className="phone-otp-history-item" key={`${entry.sentAt}-${entry.phoneNumber}-${index}`}>
                <div className="phone-otp-history-main">
                  <strong>{entry.phoneNumber || "Phone number unavailable"}</strong>
                  <span className="phone-otp-history-status">OTP sent</span>
                </div>
                <div className="phone-otp-history-details">
                  <span>{formatSentAt(entry.sentAt)}</span>
                  <span>Sent by {entry.adminName || "Admin"}{entry.adminUsn ? ` · ${entry.adminUsn}` : ""}</span>
                  {entry.adminId && <span className="phone-otp-history-id">Admin ID: {entry.adminId}</span>}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="phone-otp-history-empty">{historyLoading ? "Loading OTP send history…" : "No successful OTP sends recorded for this date."}</p>
        )}
      </section>

      <section className="phone-otp-send-card">
        <div className="phone-otp-card-heading">
          <div className="phone-otp-card-icon"><FiSend aria-hidden="true" /></div>
          <div>
            <h2>Send a verification code</h2>
            <p>Enter an Indian mobile number to send a one-time password.</p>
          </div>
        </div>
        <AdminPhoneOTP
          label="Mobile number"
          disabled={loading || Boolean(loadError) || limitReached}
          onOTPSent={loadUsage}
        />
        {limitReached && <p className="phone-otp-limit-reached" role="status">Today’s limit has been reached. OTP sending will be available again tomorrow.</p>}
      </section>
    </main>
  );
}
