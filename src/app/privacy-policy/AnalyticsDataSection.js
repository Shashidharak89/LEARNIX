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
        Learnix counts visits by page and day. Search reports may include search terms, source, time, and available details such as account identifiers, IP address, browser information, and operating system.
      </p>

      <p className="tp-plain">
        When account activity tracking is enabled, Learnix may record selected page visits and resource opens with the associated account ID, profile details, role, and time. Learnix also records account events such as sign-ins. Authorized administrators can access activity histories, and these records use a configured expiration period.
      </p>
    </section>
  );
}
