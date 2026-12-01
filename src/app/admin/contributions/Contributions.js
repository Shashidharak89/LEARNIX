"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FiHeart } from "react-icons/fi";
import { authFetch } from "@/lib/clientAuth";
import "../payments/payments.css";
import "./contributions.css";

const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });
const date = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata",
});
const formatDate = (value) => value ? date.format(new Date(value)) : "—";
const statusLabel = (value) => value?.replaceAll("_", " ") || "—";

export default function Contributions() {
  const [input, setInput] = useState("");
  const [query, setQuery] = useState({ search: "", status: "", page: 1 });
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    let active = true;
    const params = new window.URLSearchParams(query);
    authFetch(`/api/admin/contributions?${params}`, { cache: "no-store" })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not load contributions.");
        if (active) setResult(data);
      })
      .catch((failure) => { if (active) setError(failure.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [query, refresh]);

  function changeQuery(changes) {
    setError("");
    setLoading(true);
    setQuery((current) => ({ ...current, ...changes }));
  }

  return (
    <main className="ap-root acn-root">
      <Link href="/admin">← Admin dashboard</Link>
      <header className="ap-heading">
        <span className="ap-heading-icon"><FiHeart size={24} /></span>
        <div><h1>Contributions</h1><p className="ap-subtitle">Support Learnix payment records</p></div>
      </header>
      {result && <div className="acn-stats">
        <div className="ap-card"><span>Total captured</span><strong>{money.format(result.captured.amount / 100)}</strong></div>
        <div className="ap-card"><span>Captured payments</span><strong>{result.captured.count}</strong></div>
        <div className="ap-card"><span>Matching records</span><strong>{result.total}</strong></div>
      </div>}
      <section className="ap-card acn-records" aria-labelledby="acn-records-title" aria-busy={loading}>
        <h2 id="acn-records-title">Payment records</h2>
        <form className="acn-controls" onSubmit={(event) => {
          event.preventDefault();
          changeQuery({ search: input.trim(), page: 1 });
        }}>
          <input className="ap-text-input" type="search" aria-label="Search contributions"
            placeholder="Name, email or payment reference" value={input} onChange={(event) => setInput(event.target.value)} />
          <button type="submit">Search</button>
          <select aria-label="Filter payment status" value={query.status}
            onChange={(event) => changeQuery({ status: event.target.value, page: 1 })}>
            <option value="">All statuses</option>
            <option value="captured">Captured</option>
            <option value="created">Created</option>
            <option value="authorized">Authorized</option>
            <option value="cancelled">Cancelled checkout</option>
            <option value="failed">Failed checkout</option>
            <option value="refunded">Refunded</option>
          </select>
          <button type="button" disabled={loading} onClick={() => {
            setError("");
            setLoading(true);
            setRefresh((value) => value + 1);
          }}>Refresh</button>
        </form>
        {error ? <p role="alert" className="ap-notice ap-notice--error">{error}</p> : loading ? (
          <p role="status">Loading contributions…</p>
        ) : !result?.records.length ? <p>No contributions match these filters.</p> : (
          <>
            {result.records.map((record) => <PaymentRecord key={record._id} record={record} />)}
            <nav className="acn-pagination" aria-label="Contribution pages">
              <button disabled={result.page <= 1} onClick={() => changeQuery({ page: result.page - 1 })}>Previous</button>
              <span>Page {result.page} of {Math.max(1, Math.ceil(result.total / result.size))}</span>
              <button disabled={result.page * result.size >= result.total}
                onClick={() => changeQuery({ page: result.page + 1 })}>Next</button>
            </nav>
          </>
        )}
      </section>
    </main>
  );
}

function PaymentRecord({ record }) {
  const status = record.status === "created" && record.checkoutStatus !== "open"
    ? record.checkoutStatus || record.status : record.status;
  const fields = [
    ["User ID", record.userId], ["Order ID", record.orderId], ["Payment ID", record.paymentId],
    ["Receipt", record.receipt], ["Currency", record.currency], ["Payment method", statusLabel(record.paymentMethod)],
    ["Payment status", statusLabel(record.status)], ["Checkout status", statusLabel(record.checkoutStatus)],
    ["Thank-you email", statusLabel(record.emailStatus)], ["Order created", formatDate(record.createdAt)],
    ["Payment created", formatDate(record.paymentCreatedAt)], ["Verified", formatDate(record.verifiedAt)],
    ["Last updated", formatDate(record.updatedAt)],
  ];
  return (
    <details className="acn-record">
      <summary>
        <span><strong>{record.userId ? record.name || "Learnix user" : "Anonymous"}</strong>
          {record.userId && record.email && <small>{record.email}</small>}</span>
        <strong>{money.format(record.amount / 100)}</strong>
        <span className={`acn-status is-${status}`}>{statusLabel(status)}</span>
        <small>{formatDate(record.verifiedAt || record.createdAt)}</small>
      </summary>
      <dl>{fields.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || "—"}</dd></div>)}</dl>
    </details>
  );
}
