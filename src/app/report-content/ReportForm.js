"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { reportReasons } from "@/lib/content-report.mjs";

export default function ReportForm() {
  const params = useSearchParams();
  const supplied = params.get("url") || "";
  const base = typeof window === "undefined" ? "" : window.location.origin;
  const prefill = supplied.startsWith("/") && !supplied.startsWith("//") ? base + supplied : supplied;
  const [state, setState] = useState({});

  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    if (state.pending) return;
    setState({ pending: true });
    try {
      const response = await fetch("/api/content-reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...Object.fromEntries(fields), confirmed: fields.get("confirmed") === "on" }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || "Could not submit the report.");
      form.reset();
      setState({ success: true });
    } catch (error) {
      setState({ error: error.message || "Could not submit the report." });
    }
  }

  return (
    <form className="report-form" onSubmit={submit} aria-busy={Boolean(state.pending)}>
      <label>Full name<input name="name" autoComplete="name" maxLength={100} required /></label>
      <label>Email address<input name="email" type="email" autoComplete="email" maxLength={254} required /></label>
      <label>Content URL<input key={prefill} name="contentUrl" type="url" defaultValue={prefill} maxLength={2048} required /></label>
      <label>Reason for reporting<select name="reason" defaultValue="" required>
        <option value="" disabled>Select a reason</option>
        {reportReasons.map((reason) => <option key={reason}>{reason}</option>)}
      </select></label>
      <label>Description of the issue<textarea name="description" rows={5} maxLength={4000} required /></label>
      <label>Original work or supporting reference URL (optional)<input name="referenceUrl" type="url" maxLength={2048} /></label>
      <div hidden><label>Leave this field empty<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      <label className="report-confirm"><input name="confirmed" type="checkbox" required />
        I confirm that the information provided in this report is accurate to the best of my knowledge.
      </label>
      <button type="submit" disabled={state.pending}>{state.pending ? "Submitting…" : "Submit Report"}</button>
      {state.error && <p role="alert">{state.error}</p>}
      {state.success && <p role="status">Your report has been submitted successfully. Thank you for helping keep Learnix safe and responsible.</p>}
    </form>
  );
}
