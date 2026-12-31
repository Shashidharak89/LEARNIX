import React from 'react';
import { FiShield } from 'react-icons/fi';

export default function ContentControlSection() {
  return (
    <section
      id="content-control"
      className="tp-card"
      aria-labelledby="tp-content-control"
    >
      <div className="tp-section-header">
        <FiShield className="tp-section-icon" />
        <h2 id="tp-content-control" className="tp-subtitle">
          Account Deletion and Data Retention
        </h2>
      </div>

      <p className="tp-plain">
        Use the available controls in your account to manage or remove your uploads, bookmarks, and notes. To request account deletion or help removing particular content, email <a href="mailto:learnixp@gmail.com" className="tp-link">learnixp@gmail.com</a>.
      </p>

      <p className="tp-plain">
        When an administrator deletes an account, Learnix revokes its sign-in sessions and removes the active account record. An administrative backup of some account details is retained for possible restoration until it is separately removed.
      </p>

      <p className="tp-plain">
        Account deletion does not automatically erase uploads or separate records such as saved items, support messages, or payments. Tell the Learnix team which content or records your request covers. Retention depends on the feature and the records involved. Temporary sharing and activity expiration are described in the relevant sections above.
      </p>
    </section>
  );
}
