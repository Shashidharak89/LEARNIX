// components/legal/UploadedContentDataSection.js

import React from "react";
import { FiUpload } from "react-icons/fi";

export default function UploadedContentDataSection() {
  return (
    <section
      id="uploaded-content-data"
      className="tp-card"
      aria-labelledby="tp-uploaded"
    >
      <div className="tp-section-header">
        <FiUpload className="tp-section-icon" />
        <h2 id="tp-uploaded" className="tp-subtitle">
          User-Generated Content
        </h2>
      </div>

      <p className="tp-plain">
        Learnix enables registered users to contribute educational resources, academic updates, and other permitted content.
      </p>

      <p className="tp-plain">
        Publicly shared content may be visible to other users according to the selected visibility settings. Private content is intended to remain accessible only to authorized users.
      </p>

      <p className="tp-plain">
        Users should upload only content they own or have permission to distribute and should avoid sharing confidential, sensitive, or personally identifiable information without appropriate authorization.
      </p>

      <p className="tp-plain">
        Content concerns can be submitted through the <a href="/report-content" className="tp-link">Report Content</a> page.
      </p>

      <p className="tp-plain">
        Learnix stores submissions and associated details such as the uploader&apos;s account identifiers, upload or edit times, visibility settings, and file references to display and manage contributions.
      </p>
    </section>
  );
}
