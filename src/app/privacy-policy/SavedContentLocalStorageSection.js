// components/legal/SavedContentLocalStorageSection.js

import React from "react";
import { FiBookmark } from "react-icons/fi";

export default function SavedContentLocalStorageSection() {
  return (
    <section
      id="saved-content-local-storage"
      className="tp-card"
      aria-labelledby="tp-saved"
    >
      <div className="tp-section-header">
        <FiBookmark className="tp-section-icon" />
        <h2 id="tp-saved" className="tp-subtitle">
          Learn Later, Keep, and Browser Storage
        </h2>
      </div>

      <p className="tp-plain">
        Learn Later saves bookmarks to your account so you can access them after signing in on another device. Learnix stores saved item details such as the title, link, type, and save time in DynamoDB.
      </p>

      <p className="tp-plain">
        Keep stores notes, links, and attachment details in DynamoDB under your account. Keep attachments are uploaded to Cloudinary. Access to Keep entries through Learnix requires signing in to the account that owns them.
      </p>

      <p className="tp-plain">
        Learnix may cache saved resource details and preferences in browser storage. Clearing browser data removes local copies. You can remove account bookmarks or Keep entries through their respective features.
      </p>
    </section>
  );
}
