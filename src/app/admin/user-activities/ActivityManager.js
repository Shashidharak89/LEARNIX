"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { FiActivity, FiArrowUpRight, FiSearch } from "react-icons/fi";
import { authFetch } from "@/lib/clientAuth";
import "../page-visits/PageVisitsManager.css";
import "./activities.css";

function Avatar({ row }) {
  return /^https:\/\//i.test(row?.profileImage || "") ? (
    <img src={row.profileImage} alt="" referrerPolicy="no-referrer" />
  ) : (
    <span className="activity-avatar-fallback">
      {String(row?.userName || "U").slice(0, 1).toUpperCase()}
    </span>
  );
}

export default function ActivityManager() {
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [activities, setActivities] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [retryVersion, setRetryVersion] = useState(0);
  const searchRef = useRef(search);
  searchRef.current = search;

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(searchInput.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ limit: "20" });
    if (search) params.set("search", search);

    setActivities([]);
    setCursor(null);
    setLoadingMore(false);
    setLoading(true);
    setError("");
    load(params, controller.signal)
      .then((result) => {
        setActivities(result.items || []);
        setCursor(result.cursor || null);
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(err.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [search, retryVersion]);

  async function viewMore() {
    if (loadingMore) return;
    if (!cursor) {
      if (error && activities.length === 0) setRetryVersion((value) => value + 1);
      return;
    }
    const params = new URLSearchParams({ limit: "20", cursor });
    if (search) params.set("search", search);
    const requestSearch = search;
    setLoadingMore(true);
    setError("");
    try {
      const result = await load(params);
      if (searchRef.current !== requestSearch) return;
      setActivities((current) => [...current, ...(result.items || [])]);
      setCursor(result.cursor || null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <main className="pvm-page activities">
      <Link className="pvm-back-link" href="/admin">Admin dashboard</Link>
      <header className="activity-page-heading">
        <div className="activity-heading-icon"><FiActivity size={23} /></div>
        <div>
          <p className="activity-eyebrow">LEARNIX ADMIN</p>
          <h1>User activity</h1>
          <p>Recent visits, resource opens, signups, and logins.</p>
        </div>
      </header>

      <label className="activity-search">
        <FiSearch size={18} aria-hidden="true" />
        <input
          type="search"
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          placeholder="Search users or activity…"
          aria-label="Search users or activity"
        />
      </label>

      {error && <p className="activity-error" role="alert">{error}</p>}

      <section className="activity-feed" aria-label="Latest user activity">
        {activities.map((row) => {
          const profileIdentifier = row.userUsn || row.userId;
          const adminProfileHref = profileIdentifier
            ? `/admin/users/profile/${encodeURIComponent(profileIdentifier)}`
            : null;
          const resourceHref = typeof row.pagePath === "string" && row.pagePath.startsWith("/") && !row.pagePath.startsWith("//")
            ? row.pagePath
            : null;
          return (
            <article className="activity-card" key={row.activityId}>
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
                <span className={`activity-type activity-type-${row.activityType}`}>{row.activityType}</span>
                <strong>{row.resourceTitle || row.pageName || row.resourceType}</strong>
                <small>{row.resourceType}</small>
              </div>
              <time dateTime={row.timestamp}>{new Date(row.timestamp).toLocaleString()}</time>
              {resourceHref && row.resourceType !== "Account" ? (
                <Link className="activity-open-link" href={resourceHref} aria-label={`Open ${row.resourceTitle || row.pageName || "activity"}`}>
                  Open <FiArrowUpRight size={14} />
                </Link>
              ) : <span className="activity-open-link is-muted">Account event</span>}
            </article>
          );
        })}
        {loading && <p className="activity-empty">Loading latest activity…</p>}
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
