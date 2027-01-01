"use client";

import { useEffect, useState } from "react";
import { authFetch } from "@/lib/clientAuth";
import { educationFields } from "@/lib/resource-education.mjs";
import EducationPanel from "./EducationPanel";

export default function ResourceEducationEditor({ topicId }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const url = `/api/topic/edit/${encodeURIComponent(topicId)}/education`;

  useEffect(() => {
    if (!open) return;
    const controller = new window.AbortController();
    authFetch(url, { signal: controller.signal }).then(async (response) => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      if (!controller.signal.aborted) { setDraft(data.education); setMessage(""); }
    }).catch((error) => {
      if (!controller.signal.aborted) setMessage(error.message);
    });
    return () => controller.abort();
  }, [open, url]);

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const response = await authFetch(url, {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(draft),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setDraft(data.education);
      setMessage("Educational information saved.");
    } catch (error) {
      setMessage(error.message || "Could not save educational information.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <EducationPanel title="Educational information">
      <button type="button" aria-expanded={open} onClick={() => {
        setOpen(!open);
        if (!open) { setDraft(null); setMessage("Loading educational information…"); }
      }}>{open ? "Close editor" : "Edit educational information"}</button>
      {open && draft && (
        <form className="lx-education-editor" onSubmit={save}>
          <p>Write only information you can substantiate. Leave fields blank to omit them. This information follows the resource’s member access rules.</p>
          {Object.entries(educationFields).map(([key, label]) => (
            <label key={key}>{label}
              <textarea value={draft[key] || ""} maxLength={2000} disabled={busy}
                onChange={(event) => setDraft({ ...draft, [key]: event.target.value })} />
            </label>
          ))}
          <button type="submit" disabled={busy}>{busy ? "Saving…" : "Save educational information"}</button>
        </form>
      )}
      {open && <p role="status">{message}</p>}
    </EducationPanel>
  );
}
