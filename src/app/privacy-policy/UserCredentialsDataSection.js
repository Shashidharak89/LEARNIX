// components/legal/UserCredentialsDataSection.js

import React from "react";
import { FiUser } from "react-icons/fi";

export default function UserCredentialsDataSection() {
  return (
    <section
      id="user-credentials-data"
      className="tp-card"
      aria-labelledby="tp-credentials"
    >
      <div className="tp-section-header">
        <FiUser className="tp-section-icon" />
        <h2 id="tp-credentials" className="tp-subtitle">
          Account Information
        </h2>
      </div>

      <p className="tp-plain">
        Learnix processes account information necessary to provide its services, which may include a user&apos;s name, email address, University Seat Number (USN), authentication information, account preferences, registration details, and account activity.
      </p>

      <p className="tp-plain">
        Learnix supports account authentication through its available sign-in methods, including Google authentication and email-based authentication.
      </p>

      <p className="tp-plain">
        Passwords managed directly by Learnix are stored using secure password-hashing mechanisms and are not stored as plain text.
      </p>

      <p className="tp-plain">
        When you use Google sign-in, Learnix verifies a Google credential and uses account details such as your email address and, where provided, your name and profile image. Some app sign-in paths use Firebase Authentication to verify identity. See <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" className="tp-link">Google&apos;s Privacy Policy</a>.
      </p>

      <p className="tp-plain">
        If you request email sign-in, Learnix sends a one-time code through Gmail and temporarily stores a hashed copy with verification details. The code is valid for 30 minutes. Learnix removes the verification record after successful use. Session records can include device and browser information, IP address, and sign-in and activity times.
      </p>
    </section>
  );
}
