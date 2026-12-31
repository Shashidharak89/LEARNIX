"use client";

import { copyrightBases, rightsDeclarationText } from "@/lib/upload-rights.mjs";
import "./styles/UploadRightsFields.css";

export default function UploadRightsFields({ required = true, fieldsetRef }) {
  return (
    <fieldset className="lx-upload-rights" ref={fieldsetRef}>
      <legend>Copyright and attribution</legend>
      <label className="lx-upload-rights-confirm"><input name="copyrightConfirmed" type="checkbox" required={required} />{rightsDeclarationText}</label>
      <label>Original source or attribution<input name="copyrightSource" maxLength={500} /></label>
      <label>Authorization type (optional)<select name="copyrightBasis" defaultValue="">
        <option value="">Select one</option>
        {copyrightBases.map(([key, label]) => <option value={key} key={key}>{label}</option>)}
      </select></label>
    </fieldset>
  );
}

export function readRightsFieldset(fieldset) {
  if (!fieldset) return null;
  const data = {};
  for (const input of fieldset.querySelectorAll("input, select")) {
    if (!input.reportValidity()) return null;
    if (input.name === "copyrightConfirmed") data.confirmed = input.checked;
    if (input.name === "copyrightSource") data.source = input.value;
    if (input.name === "copyrightBasis") data.basis = input.value;
  }
  return data;
}
