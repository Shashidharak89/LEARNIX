"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { FiArrowLeft, FiCalendar, FiLoader, FiUsers } from "react-icons/fi";
import { authFetch } from "@/lib/clientAuth";
import "./joined.css";

function getToken() {
  if (typeof window === "undefined") return "";
  return localStorage.getItem("token") || localStorage.getItem("authToken") || "";
}

export default function JoinedUsers() {
  const [data, setData] = useState({ daily: [], users: [], total: 0, hasMore: false });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [moreLoading, setMoreLoading] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async (nextPage = 1) => {
    if (nextPage === 1) setLoading(true); else setMoreLoading(true);
    setError("");
    try {
      const response = await authFetch(`/api/admin/users/joined?page=${nextPage}&size=20`, { headers: { Authorization: `Bearer ${getToken()}` }, cache: "no-store" });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || "Could not load signup data.");
      setData((current) => ({ ...result, users: nextPage === 1 ? result.users : [...current.users, ...result.users] }));
      setPage(nextPage);
    } catch (loadError) { setError(loadError.message || "Could not load signup data."); }
    finally { setLoading(false); setMoreLoading(false); }
  }, []);

  useEffect(() => { load(1); }, [load]);

  const maxCount = Math.max(1, ...data.daily.map((day) => day.count));
  return <main className="joined-page">
    <Link href="/admin/users" className="joined-back"><FiArrowLeft /> User management</Link>
    <header className="joined-heading"><span className="joined-icon"><FiCalendar /></span><div><p>USER GROWTH</p><h1>Joined in the last 30 days</h1><span>New accounts created during the rolling 30 day period.</span></div></header>
    {error && <div className="joined-error" role="alert">{error}</div>}
    <section className="joined-stat"><FiUsers /><div><strong>{data.total.toLocaleString("en-IN")}</strong><span>users joined</span></div></section>
    <section className="joined-card"><h2>Daily signups</h2>{loading ? <p className="joined-state"><FiLoader className="joined-spin" /> Loading signups…</p> : !data.daily.length ? <p className="joined-state">No users joined in the last 30 days.</p> : <div className="joined-chart" role="img" aria-label="Daily number of new user accounts in the last 30 days">{data.daily.map((day) => <div className="joined-bar-wrap" key={day._id} title={`${day._id}: ${day.count} users`}><span className="joined-count">{day.count || ""}</span><div className="joined-bar" style={{ height: `${Math.max(day.count ? 7 : 2, day.count / maxCount * 100)}%` }} /><span className="joined-date">{new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${day._id}T12:00:00Z`))}</span></div>)}</div>}</section>
    <section className="joined-card"><h2>Recent signups</h2>{loading ? <p className="joined-state">Loading user list…</p> : data.users.length ? <div className="joined-list">{data.users.map((user) => <article className="joined-user" key={user._id}><div className="joined-avatar">{user.name?.trim()?.[0]?.toUpperCase() || "U"}</div><div className="joined-user-main"><strong>{user.name}</strong><span>{user.email || user.usn}</span></div><time dateTime={user.createdAt}>{new Date(user.createdAt).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}</time></article>)}</div> : <p className="joined-state">No recent signups to show.</p>}{data.hasMore && <button className="joined-more" type="button" onClick={() => load(page + 1)} disabled={moreLoading}>{moreLoading ? "Loading…" : "View more users"}</button>}</section>
  </main>;
}
