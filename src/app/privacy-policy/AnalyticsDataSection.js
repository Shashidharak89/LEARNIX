import React from 'react';
import { FiBarChart2 } from 'react-icons/fi';

export default function AnalyticsDataSection() {
  return (
    <section
      id="analytics-data"
      className="tp-card"
      aria-labelledby="tp-analytics"
    >
      <div className="tp-section-header">
        <FiBarChart2 className="tp-section-icon" />
        <h2 id="tp-analytics" className="tp-subtitle">
          Analytics and Usage Data
        </h2>
      </div>

      <p className="tp-plain">
        Learnix uses Google Analytics to understand website traffic and usage. Google Analytics may receive information about pages visited, interactions, browsers or devices, and approximate location.
      </p>

      <p className="tp-plain">
        See <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" className="tp-link">Google&apos;s Privacy Policy</a> or use the <a href="https://tools.google.com/dlpage/gaoptout" target="_blank" rel="noopener noreferrer" className="tp-link">Google Analytics Opt-out Browser Add-on</a>.
      </p>

      <p className="tp-plain">
        Learnix also counts visits by page and day. Search reports may include search terms, source, time, and available details such as account identifiers, IP address, browser information, and operating system.
      </p>

      <p className="tp-plain">
        When account activity tracking is enabled, Learnix may record selected page visits and resource opens with the associated account ID, profile details, role, and time. Learnix also records account events such as sign-ins. Authorized administrators can access activity histories, and these records use a configured expiration period.
      </p>
    </section>
  );
}
