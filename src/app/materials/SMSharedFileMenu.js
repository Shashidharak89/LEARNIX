"use client";

import { reportHref } from "@/lib/content-report.mjs";
import { useEffect, useRef, useState } from "react";
import { EllipsisIcon } from "@animateicons/react/lucide";
import SMBookmarkButton from "./SMBookmarkButton";

export default function SMSharedFileMenu({ payload, fileName }) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);
  const iconRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const closeOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) setOpen(false);
    };
    const closeEscape = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", closeOutside);
    document.addEventListener("keydown", closeEscape);
    return () => {
      document.removeEventListener("mousedown", closeOutside);
      document.removeEventListener("keydown", closeEscape);
    };
  }, [open]);

  return (
    <div className="sm-node-actions" ref={menuRef} onClick={(event) => event.stopPropagation()}>
      <button
        type="button"
        className="sm-tree-more-btn"
        title={`More options for ${fileName}`}
        aria-label={`More options for ${fileName}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        onMouseEnter={() => iconRef.current?.startAnimation?.()}
        onMouseLeave={() => iconRef.current?.stopAnimation?.()}
      >
        <EllipsisIcon ref={iconRef} size={19} />
      </button>
      {open && (
        <div className="sm-tree-node-menu" role="menu">
          <button type="button" role="menuitem" onClick={() => window.location.assign(reportHref(
            payload?.url?.startsWith("/materials/share") ? payload.url : window.location.pathname + window.location.search
          ))}>Report Content</button>
          <SMBookmarkButton payload={payload} fileName={fileName} menuItem onMenuSelect={() => setOpen(false)} />
        </div>
      )}
    </div>
  );
}
