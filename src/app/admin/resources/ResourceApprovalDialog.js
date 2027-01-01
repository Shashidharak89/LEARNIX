"use client";

import { useEffect, useRef, useState } from "react";
import ResourceEducationEditor from "@/app/components/ResourceEducationEditor";
import { authFetch } from "@/lib/clientAuth";
import { maxResourceTextLength, supportedResourceAgents } from "@/lib/resource-approval.mjs";

const fields = [
  ["course", "Course", 120], ["semester", "Semester", 60], ["academicYear", "Academic year", 60],
  ["category", "Resource category", 100], ["examType", "Exam type", 100], ["batch", "Batch", 100],
  ["paperCode", "Question paper code", 80],
];

export default function ResourceApprovalDialog({ topicId, onClose, onSaved }) {
  const dialog = useRef(null);
  const [resource, setResource] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const url = `/api/admin/resources/topics/${topicId}/approval`;

  useEffect(() => {
    const element = dialog.current;
    const controller = new window.AbortController();
    element.showModal();
    async function load() {
      try {
        const response = await authFetch(url, { signal: controller.signal });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not load review.");
        if (!controller.signal.aborted) setResource(data);
      } catch (error) {
        if (!controller.signal.aborted) setError(error.message);
      }
    }
    load();
    return () => {
      controller.abort();
      element.close();
    };
  }, [url]);

  const approval = resource?.approval;

  async function save(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const draft = Object.fromEntries(form);
    await submit(url, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...draft, revision: resource.revision, previousModified: approval?.modified ?? null,
        topics: draft.topics.split("\n").map((item) => item.trim()).filter(Boolean),
        crawlers: form.getAll("crawlers"), distributionApproved: form.has("distributionApproved"),
      }),
    }, "Resource approval published.");
  }

  async function setAiAccess(enabled) {
    await submit(url, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ aiAccessEnabled: enabled }),
    }, enabled ? "AI access enabled for this resource." : "AI access disabled for this resource.");
  }

  async function submit(target, options, message) {
    setError("");
    setBusy(true);
    try {
      const response = await authFetch(target, options);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save review.");
      onSaved(message);
      onClose();
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog className="ar-modal ar-approval-modal" ref={dialog} aria-labelledby="ar-approval-title"
      onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }}>
      <header className="ar-modal-header">
        <h2 id="ar-approval-title" className="ar-modal-title">Resource AI access</h2>
        <button className="ar-modal-close" type="button" aria-label="Close review" onClick={onClose} disabled={busy}>×</button>
      </header>
      <form onSubmit={save}>
        <div className="ar-modal-body">
          {error && <p role="alert" className="ar-modal-alert">{error}</p>}
          {!resource && !error && <p role="status">Loading resource review…</p>}
          {resource && (
            <>
              <p><strong>{resource.title}</strong> · {resource.subject}</p>
              {!resource.eligible && <p className="ar-modal-alert">Make the topic and its subject public before publishing a review.</p>}
              <p role="status">{resource.aiAccessEnabled ? "AI access is enabled for this public resource." : "AI access is disabled for this resource."}</p>
              <button type="button" className="ar-btn-cancel" disabled={busy || !resource.eligible}
                onClick={() => setAiAccess(!resource.aiAccessEnabled)}>
                {resource.aiAccessEnabled ? "Disable AI access" : "Enable AI access"}
              </button>
              {approval && approval.revision !== resource.revision && <p className="ar-modal-alert">The resource changed. Review the text and metadata again before publishing.</p>}
              <fieldset disabled={busy || !resource.eligible} className="ar-approval-fields">
                <label>Public description<textarea name="description" rows={3} maxLength={300} required defaultValue={approval?.description} /></label>
                {fields.map(([name, label, maxLength]) => (
                  <label key={name}>{label}<input name={name} maxLength={maxLength} defaultValue={approval?.[name]} /></label>
                ))}
                <label>Topics, one per line<textarea name="topics" rows={3} defaultValue={approval?.topics?.join("\n")} /></label>
                <label>Reviewed document text
                  <textarea name="text" rows={7} maxLength={maxResourceTextLength} defaultValue={approval?.text}
                    aria-describedby="ar-approval-text-help" />
                </label>
                <p id="ar-approval-text-help">Paste reviewed text with personal information and private links removed. Leave crawler access unchecked for a public preview only.</p>
                <fieldset>
                  <legend>Allow document retrieval</legend>
                  {supportedResourceAgents.map((agent) => (
                    <label key={agent}>
                      <input type="checkbox" name="crawlers" value={agent} defaultChecked={approval?.crawlers?.includes(agent)} /> {agent}
                    </label>
                  ))}
                </fieldset>
                <label><input type="checkbox" name="distributionApproved" required /> I confirmed distribution rights and reviewed this revision.</label>
              </fieldset>
            </>
          )}
        </div>
        <footer className="ar-modal-footer">
          {approval && <button type="button" className="ar-btn-cancel" disabled={busy}
            onClick={() => submit(`${url}?modified=${encodeURIComponent(approval.modified)}`, { method: "DELETE" }, "Resource approval revoked.")}>
            Revoke approval
          </button>}
          <button type="submit" className="ar-btn-confirm-transfer" disabled={busy || !resource?.eligible}>Publish review</button>
        </footer>
      </form>
      <ResourceEducationEditor topicId={topicId} />
    </dialog>
  );
}
