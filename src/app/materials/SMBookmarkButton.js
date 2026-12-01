"use client";

import { useEffect, useState } from "react";
import { BookmarkIcon } from "@animateicons/react/lucide";
import {
  checkLearnLaterStatusClient,
  isItemInLearnLaterStorage,
  toggleLearnLaterClient,
} from "@/lib/clientLearnLater";

export default function SMBookmarkButton({ payload, fileName, menuItem = false, onMenuSelect }) {
  const targetId = String(payload.targetId || "");
  const [isSaved, setIsSaved] = useState(() => isItemInLearnLaterStorage("study-material", targetId));
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let mounted = true;
    if (!targetId) return undefined;
    checkLearnLaterStatusClient([{ type: "study-material", targetId }])
      .then((result) => {
        if (!mounted || !result) return;
        const saved = result[`study-material#${targetId}`] ?? result[`study-material:${targetId}`] ?? result[targetId];
        if (typeof saved === "boolean") setIsSaved(saved);
      })
      .catch(() => {});

    const onUpdate = (event) => {
      const eventTarget = event.detail?.item?.targetId || event.detail?.targetId;
      const eventItemId = event.detail?.itemId;
      if (eventTarget === targetId || eventItemId === `study-material#${targetId}` || eventItemId === `study-material:${targetId}`) {
        if (typeof event.detail?.isSaved === "boolean") setIsSaved(event.detail.isSaved);
      }
    };
    window.addEventListener("learnix:learn-later-updated", onUpdate);
    return () => {
      mounted = false;
      window.removeEventListener("learnix:learn-later-updated", onUpdate);
    };
  }, [targetId]);

  const handleClick = async (event) => {
    event.stopPropagation();
    if (loading || !targetId) return;
    setLoading(true);
    try {
      const result = await toggleLearnLaterClient(payload);
      if (result?.success) setIsSaved(Boolean(result.isSaved));
    } finally {
      setLoading(false);
      onMenuSelect?.();
    }
  };

  if (menuItem) {
    return (
      <button type="button" role="menuitem" className="sm-tree-menu-learn-later" onClick={handleClick} disabled={loading}>
        <BookmarkIcon size={15} fill={isSaved ? "#8b5cf6" : "none"} color={isSaved ? "#8b5cf6" : "currentColor"} />
        <span>{isSaved ? "Saved in Learn Later" : "Add to Learn Later"}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      className={`sm-action-btn sm-bookmark-btn ${isSaved ? "is-bookmarked" : ""}`}
      title={isSaved ? "Saved in Learn Later" : "Add to Learn Later"}
      aria-label={`${isSaved ? "Remove" : "Add"} ${fileName} ${isSaved ? "from" : "to"} Learn Later`}
      aria-pressed={isSaved}
      onClick={handleClick}
      disabled={loading}
    >
      <BookmarkIcon size={14} color={isSaved ? "#8b5cf6" : "currentColor"} fill={isSaved ? "#8b5cf6" : "none"} />
    </button>
  );
}
