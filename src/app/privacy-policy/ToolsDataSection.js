// components/legal/ToolsDataSection.js

import React from "react";
import { FiTool } from "react-icons/fi";

export default function ToolsDataSection() {
  return (
    <section
      id="tools-data"
      className="tp-card"
      aria-labelledby="tp-tools"
    >
      <div className="tp-section-header">
        <FiTool className="tp-section-icon" />
        <h2 id="tp-tools" className="tp-subtitle">
          Tools and Temporary Sharing Information
        </h2>
      </div>

      <h3 className="tp-subheading">File Upload and Sharing Tool</h3>

      <p className="tp-plain">
        The standard file-sharing tool stores the file on Cloudinary and its file details and access code in MongoDB. Learnix blocks retrieval by code after 24 hours. The cleanup process attempts to remove expired files from Cloudinary and removes associated records, so storage cleanup may occur after access expires.
      </p>

      <p className="tp-plain">
        File Upload + uses a Cloudflare Worker that caches files for up to 24 hours. Depending on your listing choice, a file&apos;s name and code may appear in the recent uploads list. Anyone with the code can use it to retrieve an available file.
      </p>

      <p className="tp-plain tp-warning">
        Share codes only with the intended recipients. Avoid sharing confidential, sensitive, or personal files. Expiration does not remove copies that recipients have already downloaded.
      </p>

      <h3 className="tp-subheading">Text Sharing Tool</h3>

      <p className="tp-plain">
        The text sharing tool stores the text, access code, and editing setting in MongoDB. Anyone with the code can read the text and may edit it if editing is enabled.
      </p>

      <p className="tp-plain">
        Text records are configured to expire 24 hours after creation. MongoDB removes expired records during background cleanup, so a record may remain accessible after that point until the cleanup runs.
      </p>
    </section>
  );
}
