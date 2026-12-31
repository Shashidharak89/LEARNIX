"use client";

import { useState } from "react";
import { FaShare } from "react-icons/fa";

export default function ArticleShareButton({ title }) {
  const [status, setStatus] = useState("");

  async function share() {
    setStatus("");
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title, url });
      } else {
        await navigator.clipboard.writeText(url);
        setStatus("Link copied.");
      }
    } catch (error) {
      if (error.name !== "AbortError") setStatus("Copy the link from your address bar to share it.");
    }
  }

  return (
    <>
      <button className="share-btn" type="button" onClick={share}>
        <FaShare aria-hidden="true" /> Share
      </button>
      <span role="status">{status}</span>
    </>
  );
}
