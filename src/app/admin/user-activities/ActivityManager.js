"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ActivityIcon, ArrowLeftIcon, ExternalLinkIcon, SearchIcon } from "@animateicons/react/lucide";
import { authFetch } from "@/lib/clientAuth";
import "../page-visits/PageVisitsManager.css";
import "./activities.css";

function Avatar({ row }) {
  const navIconRef = useRef(null);
  const start = () => navIconRef.current?.startAnimation?.();
  const stop = () => navIconRef.current?.stopAnimation?.();
  return /^https:\/\//i.test(row?.profileImage || "") ? (
    <span className="activity-avatar-wrap" aria-hidden="true" onMouseEnter={start} onMouseLeave={stop}>
      <img src={row.profileImage} alt="" referrerPolicy="no-referrer" />
      <span className="activity-avatar-hint"><ExternalLinkIcon ref={navIconRef} size={11} /></span>
    </span>
  ) : (
    <span className="activity-avatar-wrap" aria-hidden="true" onMouseEnter={start} onMouseLeave={stop}>
      <span className="activity-avatar-fallback">{String(row?.userName || "U").slice(0, 1).toUpperCase()}</span>
      <span className="activity-avatar-hint"><ExternalLinkIcon ref={navIconRef} size={11} /></span>
    </span>
  );
}

function formatActivityTime(timestamp) {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "";
  const now = new Date();
  const dateOptions = { day: "numeric", month: "short" };
  if (date.getFullYear() !== now.getFullYear()) dateOptions.year = "numeric";
  const datePart = date.toLocaleDateString("en-GB", dateOptions);
  const timePart = date.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).toLowerCase();
  return `${datePart} · ${timePart}`;
}

function OpenActivityLink({ href, label }) {
  const iconRef = useRef(null);
  return (
    <Link
      className="activity-open-link"
      href={href}
      aria-label={`Open ${label}`}
      onMouseEnter={() => iconRef.current?.startAnimation?.()}
      onMouseLeave={() => iconRef.current?.stopAnimation?.()}
    >
      Open <ExternalLinkIcon ref={iconRef} size={13} />
    </Link>
  );
}

function AdminDashboardLink() {
  const iconRef = useRef(null);
  return (
    <Link
      className="pvm-back-link activity-back-link"
      href="/admin"
      onMouseEnter={() => iconRef.current?.startAnimation?.()}
      onMouseLeave={() => iconRef.current?.stopAnimation?.()}
    >
      <ArrowLeftIcon ref={iconRef} size={16} />
      <span>Admin dashboard</span>
    </Link>
  );
}

function ActivitySkeleton() {
  return (
    <div className="activity-skeleton-list" role="status" aria-label="Loading user activities">
      {Array.from({ length: 5 }, (_, index) => (
        <div className="activity-skeleton-card" key={index} aria-hidden="true">
          <span className="activity-skeleton-user">
            <span className="activity-skeleton-avatar" />
            <span className="activity-skeleton-copy">
              <span className="activity-skeleton-line activity-skeleton-name" />
              <span className="activity-skeleton-line activity-skeleton-usn" />
            </span>
          </span>
          <span className="activity-skeleton-details">
            <span className="activity-skeleton-line activity-skeleton-type" />
            <span className="activity-skeleton-line activity-skeleton-title" />
          </span>
          <span className="activity-skeleton-line activity-skeleton-time" />
          <span className="activity-skeleton-action" />
        </div>
      ))}
      <span className="activity-skeleton-live">Loading latest activity…</span>
    </div>
  );
}

export default function ActivityManager() {
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [activities, setActivities] = useState([]);
  const [batchStart, setBatchStart] = useState(0);
  const [cursor, setCursor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [retryVersion, setRetryVersion] = useState(0);
  const searchRef = useRef(search);
  const activitiesRef = useRef(activities);
  const cursorRef = useRef(cursor);
  const loadingMoreRef = useRef(false);
  const requestSequenceRef = useRef(0);
  const headingIconRef = useRef(null);
  const searchIconRef = useRef(null);
  searchRef.current = search;
  activitiesRef.current = activities;
  cursorRef.current = cursor;

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(searchInput.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const controller = new AbortController();
    const requestSequence = ++requestSequenceRef.current;
    const params = new URLSearchParams({ limit: "20" });
    if (search) params.set("search", search);

    setActivities([]);
    setBatchStart(0);
    activitiesRef.current = [];
    setCursor(null);
    cursorRef.current = null;
    setLoadingMore(false);
    loadingMoreRef.current = false;
    setLoading(true);
    setError("");
    load(params, controller.signal)
      .then((result) => {
        if (requestSequence !== requestSequenceRef.current) return;
        setActivities(result.items || []);
        activitiesRef.current = result.items || [];
        setCursor(result.cursor || null);
        cursorRef.current = result.cursor || null;
      })
      .catch((err) => {
        if (!controller.signal.aborted && requestSequence === requestSequenceRef.current) setError(err.message);
      })
      .finally(() => {
        if (!controller.signal.aborted && requestSequence === requestSequenceRef.current) setLoading(false);
      });
    return () => controller.abort();
  }, [search, retryVersion]);

  async function viewMore() {
    if (loadingMoreRef.current || loading) return;
    const currentCursor = cursorRef.current;
    if (!currentCursor) {
      if (error && activitiesRef.current.length === 0) setRetryVersion((value) => value + 1);
      return;
    }
    const params = new URLSearchParams({ limit: "20", cursor: currentCursor });
    if (search) params.set("search", search);
    const requestSearch = search;
    const requestSequence = requestSequenceRef.current;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    setError("");
    try {
      const result = await load(params);
      if (searchRef.current !== requestSearch || requestSequence !== requestSequenceRef.current) return;
      const batchStartIndex = activitiesRef.current.length;
      const appended = [...activitiesRef.current, ...(result.items || [])];
      activitiesRef.current = appended;
      setActivities(appended);
      setBatchStart(batchStartIndex);
      setCursor(result.cursor || null);
      cursorRef.current = result.cursor || null;
    } catch (err) {
      setError(err.message);
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  }

  return (
    <main className="pvm-page activities">
      <AdminDashboardLink />
      <header className="activity-page-heading">
        <div className="activity-heading-icon" onMouseEnter={() => headingIconRef.current?.startAnimation?.()} onMouseLeave={() => headingIconRef.current?.stopAnimation?.()}><ActivityIcon ref={headingIconRef} size={23} /></div>
        <div>
          <p className="activity-eyebrow">LEARNIX ADMIN</p>
          <h1>User activity</h1>
          <p>Recent visits, resource opens, signups, and logins.</p>
        </div>
      </header>

      <label className="activity-search">
        <SearchIcon ref={searchIconRef} size={18} aria-hidden="true" />
        <input
          type="search"
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          placeholder="Search users or activity…"
          aria-label="Search users or activity"
          onFocus={() => searchIconRef.current?.startAnimation?.()}
          onBlur={() => searchIconRef.current?.stopAnimation?.()}
        />
      </label>

      {error && <p className="activity-error" role="alert">{error}</p>}

      <section className="activity-feed" aria-label="Latest user activity">
        {loading && activities.length === 0 ? <ActivitySkeleton /> : activities.map((row, index) => {
          const profileIdentifier = row.userUsn || row.userId;
          const adminProfileHref = profileIdentifier
            ? `/admin/users/profile/${encodeURIComponent(profileIdentifier)}`
            : null;
          const resourceHref = typeof row.pagePath === "string" && row.pagePath.startsWith("/") && !row.pagePath.startsWith("//")
            ? row.pagePath
            : null;
          return (
            <article className="activity-card" key={row.activityId} style={{ animationDelay: `${Math.min(index >= batchStart ? index - batchStart : index, 12) * 35}ms` }}>
              {adminProfileHref ? (
                <Link className="activity-user" href={adminProfileHref} aria-label={`Open admin profile for ${row.userName || "user"}`}>
                  <Avatar row={row} />
                  <span className="activity-user-copy">
                    <strong>{row.userName || "Learnix user"}</strong>
                    {row.userUsn && <small>{row.userUsn}</small>}
                  </span>
                </Link>
              ) : (
                <div className="activity-user"><Avatar row={row} /><span className="activity-user-copy"><strong>{row.userName || "Learnix user"}</strong></span></div>
              )}
              <div className="activity-card-details">
                <div className="activity-card-meta">
                  <span className={`activity-type activity-type-${row.activityType}`}>{row.activityType}</span>
                  <small>{row.resourceType}</small>
                </div>
                <strong>{row.resourceTitle || row.pageName || row.resourceType}</strong>
              </div>
              <time dateTime={row.timestamp}>{formatActivityTime(row.timestamp)}</time>
              {resourceHref && row.resourceType !== "Account" ? (
                <OpenActivityLink href={resourceHref} label={row.resourceTitle || row.pageName || "activity"} />
              ) : <button className="activity-open-link is-muted" type="button" disabled>Visit</button>}
            </article>
          );
        })}
        {loading && <p className="activity-empty" role="status">Loading latest activity…</p>}
        {!loading && !error && activities.length === 0 && <p className="activity-empty">No matching activity found.</p>}
      </section>

      {(cursor || (error && activities.length === 0)) && (
        <button className="activity-view-more" type="button" onClick={viewMore} disabled={loading || loadingMore}>
          {loadingMore ? "Loading…" : error && activities.length === 0 ? "Retry" : "View more"}
        </button>
      )}
    </main>
  );
}

async function load(params, signal) {
  const res = await authFetch("/api/admin/user-activities?" + params, {
    ...(signal ? { signal } : {}),
    cache: "no-store",
  });
  if (!res.ok) throw Error("Unable to load activities (" + res.status + ")");
  return res.json();
}
