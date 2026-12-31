"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { authFetch } from "@/lib/clientAuth";
import { reportStatuses, reportTarget } from "@/lib/content-report.mjs";
import "../../report-content/styles/ReportContentPage.css";

function ReportRecord({ report, onSaved }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState(report.status);
  const target = reportTarget(report.contentUrl);
  const section = new URL(report.contentUrl).pathname.split("/")[1];
  const management = {
    resources: "/admin/resources",
    updates: "/admin/updates",
    materials: "/admin/study-materials",
    qp: "/admin/qp",
    "learnix-code": "/admin/coding",
  }[section];

  async function update(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const action = event.nativeEvent.submitter?.value || "record";
    if (action === "restrict" && !window.confirm("Set this content to private and resolve the report?")) return;
    setBusy(true);
    setError("");
    try {
      const response = await authFetch("/api/admin/content-reports", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: report._id, status: action === "restrict" ? "Resolved" : status, note: fields.get("note"), action }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      onSaved();
    } catch (e) {
      setError(e.message || "Could not save the decision.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <details>
      <summary>{report.reason} · {report.status} · {new Date(report.createdAt).toLocaleDateString()}</summary>
      <p>{report.name} · {report.email}</p>
      <p><a className="report-link" href={report.contentUrl} target="_blank" rel="noopener noreferrer">Open reported content</a></p>
      {report.referenceUrl && <p><a className="report-link" href={report.referenceUrl} target="_blank" rel="noopener noreferrer">Open supporting reference</a></p>}
      <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{report.description}</p>
      {report.decisions.map((entry) => <p key={entry._id}>{entry.status} · {entry.action} · {new Date(entry.decidedAt).toLocaleString()}<br />{entry.note}</p>)}
      {management && <p><Link className="report-link" href={management}>Open content management</Link> to remove an item through its existing workflow.</p>}
      {!target && !management && <p>Refer this report to the content maintainer for action, then record the decision here.</p>}
      <form className="report-form" onSubmit={update}>
        <label>Status<select value={status} onChange={(event) => setStatus(event.target.value)}>
          {reportStatuses.map((value) => <option key={value}>{value}</option>)}
        </select></label>
        <label>Decision note<textarea name="note" required maxLength={2000} /></label>
        <button disabled={busy} type="submit" value="record">Save decision</button>
        {target && <button disabled={busy} type="submit" value="restrict">Restrict and resolve</button>}
        {error && <p role="alert">{error}</p>}
      </form>
    </details>
  );
}

export default function ReportsManager() {
  const [filter, setFilter] = useState("Pending");
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [result, setResult] = useState(null);

  useEffect(() => {
    const controller = new globalThis.AbortController();
    authFetch(`/api/admin/content-reports?status=${encodeURIComponent(filter)}&page=${page}`, { signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        if (!controller.signal.aborted) setResult(data);
      })
      .catch((error) => {
        if (!controller.signal.aborted) setResult({ error: error.message || "Could not load reports." });
      });
    return () => controller.abort();
  }, [filter, page, refresh]);

  return (
    <div className="report-page-container">
      <main className="report-main">
        <h1 className="report-title">Content Reports</h1>
        <label>Status <select value={filter} onChange={(event) => {
          setResult(null); setFilter(event.target.value); setPage(1);
        }}>
          <option value="">All statuses</option>
          {reportStatuses.map((value) => <option key={value}>{value}</option>)}
        </select></label>
        {!result && <p role="status">Loading reports…</p>}
        {result?.error && <p role="alert">{result.error}</p>}
        {result?.reports?.length === 0 && <p>No matching reports.</p>}
        {result?.reports?.map((report) => (
          <ReportRecord key={`${report._id}:${report.updatedAt}`} report={report} onSaved={() => setRefresh((n) => n + 1)} />
        ))}
        {page > 1 && <button onClick={() => { setResult(null); setPage(page - 1); }}>Previous</button>}
        {result?.totalPages > page && <button onClick={() => { setResult(null); setPage(page + 1); }}>Next</button>}
      </main>
    </div>
  );
}
