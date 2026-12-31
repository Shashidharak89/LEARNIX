// components/legal/FeedbackDataSection.js

import React from "react";
import { FiMessageCircle } from "react-icons/fi";

export default function FeedbackDataSection() {
  return (
    <section
      id="feedback-data"
      className="tp-card"
      aria-labelledby="tp-feedback"
    >
      <div className="tp-section-header">
        <FiMessageCircle className="tp-section-icon" />
        <h2 id="tp-feedback" className="tp-subtitle">
          Feedback and Contact Form
        </h2>
      </div>

      <p className="tp-plain">
        Learnix stores the message you submit as feedback, the submission date and time, and a page label when provided. The Learnix team uses this information to review suggestions and investigate issues.
      </p>

      <p className="tp-plain">
        The <a href="/contact" className="tp-link">Contact form</a> stores your name, email address, optional phone number, and message in MongoDB so the Learnix team can review and respond. When you are signed in, the message may be associated with your account. Avoid including sensitive information that the team does not need to handle your request.
      </p>
      <p className="tp-plain">
        Content reports store the reporter&apos;s name and email address, reported URL, reason, description, any supporting URL, and declaration. Authorized administrators use this information to review reports, record decisions, and contact reporters if needed. Reporter contact information is not displayed publicly. Temporary rate-limit counters use hashed identifiers to reduce spam.
      </p>
    </section>
  );
}
