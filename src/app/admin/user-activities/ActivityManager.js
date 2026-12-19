"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { authFetch } from "@/lib/clientAuth";
import "../page-visits/PageVisitsManager.css";
import "./activities.css";

function Avatar({ row }) {
  return /^https:\/\//i.test(row?.profileImage || "") ? (
      <img
        width="32"
        height="32"
        alt=""
        src={row.profileImage}
        referrerPolicy="no-referrer"
      />
  ) : <span className="activity-avatar-fallback">{String(row?.userName || "U").slice(0, 1).toUpperCase()}</span>;
}
const choices = {
  resourceType: [
    "Home",
    "Study materials",
    "Question papers",
    "Updates",
    "Resources",
    "Administration",
    "Account",
  ],
  userRole: ["user", "admin"],
  activityType: ["visit", "open", "login", "signup"],
};
const labels = {
  resourceType: "Resource type",
  userRole: "Role",
  activityType: "Activity",
};
export default function ActivityManager() {
  const [filters, setFilters] = useState(""),
    [user, setUser] = useState(""),
    [history, setHistory] = useState([""]);
  const [version, refresh] = useState(0),
    [page, setPage] = useState(null),
    [summary, setSummary] = useState(null);
  const [error, setError] = useState(""),
    [summaryError, setSummaryError] = useState("");
  function selectUser(id) {
    setUser(id);
    setFilters("");
    setHistory([""]);
  }
  function apply(e) {
    e.preventDefault();
    const params = new window.URLSearchParams(new FormData(e.currentTarget));
    for (const key of ["from", "to"])
      if (params.get(key))
        params.set(
          key,
          new Date(
            params.get(key) + (key === "from" ? "T00:00:00" : "T23:59:59.999"),
          ).toISOString(),
        );
    setFilters(params.toString());
    setHistory([""]);
  }
  useEffect(() => {
    const controller = new window.AbortController();
    const params = new window.URLSearchParams(filters);
    if (user) params.set("user", user);
    if (history.at(-1)) params.set("cursor", history.at(-1));
    setPage(null);
    setError("");
    load(params, controller.signal)
      .then(setPage)
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      });
    return () => controller.abort();
  }, [filters, user, history, version]);
  useEffect(() => {
    const controller = new window.AbortController(),
      params = new window.URLSearchParams(filters);
    if (user) params.set("user", user);
    params.set("summary", "1");
    const midnight = new Date();
    midnight.setHours(0, 0, 0, 0);
    params.set("today", midnight.toISOString());
    setSummary(null);
    setSummaryError("");
    load(params, controller.signal)
      .then(setSummary)
      .catch((e) => {
        if (!controller.signal.aborted) setSummaryError(e.message);
      });
    return () => controller.abort();
  }, [filters, user, version]);
  return (
    <main className="pvm-page activities">
      <Link className="pvm-back-link" href="/admin">
        Admin dashboard
      </Link>
      <header className="pvm-header-card">
        <h1>{user ? "User activity profile" : "User Activities"}</h1>
        {user && <button onClick={() => selectUser("")}>All users</button>}
        <button onClick={() => refresh((v) => v + 1)}>Refresh</button>
      </header>
      {summaryError && <p role="alert">{summaryError}</p>}
      {summary && (
        <section className="pvm-table-card">
          {user && summary.latest && (
            <p>
              <Avatar row={summary.latest} /> {summary.latest.userName} · {user}{" "}
              · {summary.latest.userRole} · Last active{" "}
              {new Date(summary.latest.timestamp).toLocaleString()}
            </p>
          )}
          <p>
            <strong>{summary.total}</strong> recorded activities ·{" "}
            <strong>{summary.unique}</strong> active users ·{" "}
            <strong>{summary.today}</strong> today
          </p>
          <div className="activity-rankings">
            {[
              ["Most visited resources", "resources"],
              ["Most active users", "users"],
              ["Activities by resource type", "types"],
            ].map(([label, key]) => (
              <div key={key}>
                <h2>{label}</h2>
                <ol>
                  {summary[key].map((v, i) => (
                    <li key={i}>
                      {v.label} ({v.count})
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        </section>
      )}
      <form key={user} onSubmit={apply}>
        <label>
          User name or ID
          <input name="search" maxLength={100} />
        </label>
        {Object.entries(choices).map(([key, values]) => (
          <label key={key}>
            {labels[key]}
            <select name={key}>
              <option value="">All</option>
              {values.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
        ))}
        <label>
          From
          <input name="from" type="date" />
        </label>
        <label>
          Through
          <input name="to" type="date" />
        </label>
        <button>Apply filters</button>
      </form>
      {error && <p role="alert">{error}</p>}
      <section className="pvm-table-card">
        <div className="activity-scroll">
          <div className="activity-cards">
            {page?.items.map((row) => {
              const resourceHref = typeof row.pagePath === "string" && row.pagePath.startsWith("/") && !row.pagePath.startsWith("//")
                ? row.pagePath
                : null;
              return (
                <article className="activity-card" key={row.activityId}>
                  <button className="activity-user" type="button" onClick={() => selectUser(row.userId)}>
                    <Avatar row={row} />
                    <span className="activity-user-copy">
                      <strong>{row.userName || "Learnix user"}</strong>
                      <small>{row.userUsn || row.userId} · {row.userRole}</small>
                    </span>
                  </button>
                  <div className="activity-card-details">
                    <span className={`activity-type activity-type-${row.activityType}`}>{row.activityType}</span>
                    <strong>{row.pageName || row.resourceType}</strong>
                    <small>{row.resourceTitle || row.resourceType}</small>
                  </div>
                  <time dateTime={row.timestamp}>{new Date(row.timestamp).toLocaleString()}</time>
                  {resourceHref && row.resourceType !== "Account" ? <Link className="activity-open-link" href={resourceHref}>Open activity</Link> : <span className="activity-open-link is-muted">{row.resourceType === "Account" ? "Account event" : "Page visit"}</span>}
                </article>
              );
            })}
          </div>
        </div>
        {!error && !page && <p>Loading activities…</p>}
        {page && !page.items.length && (
          <p>No matching activities on this page.</p>
        )}
        <button
          disabled={history.length === 1}
          onClick={() => setHistory(history.slice(0, -1))}
        >
          Previous
        </button>{" "}
        <button
          disabled={!page?.cursor}
          onClick={() => setHistory([...history, page.cursor])}
        >
          Next
        </button>
      </section>
    </main>
  );
}
async function load(params, signal) {
  const res = await authFetch("/api/admin/user-activities?" + params, {
    signal,
    cache: "no-store",
  });
  if (!res.ok) throw Error("Unable to load activity data (" + res.status + ")");
  return res.json();
}
