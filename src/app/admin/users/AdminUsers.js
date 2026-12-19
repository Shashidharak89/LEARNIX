"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import Image from "next/image";
import {
  UsersIcon,
  UserIcon,
  UserCheckIcon,
  UserXIcon,
  ShieldCheckIcon,
  ShieldUserIcon,
  CalendarIcon,
  SearchIcon,
  XIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  ChevronDownIcon,
  ExternalLinkIcon,
} from "@animateicons/react/lucide";
import { FiLoader } from "react-icons/fi";
import "../styles/AdminDashboard.css";
import "./AdminUsers.css";
import "./deleted/styles/DeletedUsers.css";

const PAGE_LIMIT = 12;

function RoleBadge({ role }) {
  if (role === "superadmin")
    return (
      <span className="au-role-badge au-role-superadmin">
        <ShieldCheckIcon size={12} /> Super Admin
      </span>
    );
  if (role === "admin")
    return (
      <span className="au-role-badge au-role-admin">
        <ShieldUserIcon size={12} /> Admin
      </span>
    );
  return (
    <span className="au-role-badge au-role-user">
      <UserIcon size={12} /> User
    </span>
  );
}

function formatDate(dateStr) {
  if (!dateStr) return "—";
  return new Date(dateStr).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function toDateInputValue(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatJoinedRange(startValue, endValue) {
  if (!startValue || !endValue) return "Choose a date range";
  const start = new Date(`${startValue}T12:00:00`);
  const end = new Date(`${endValue}T12:00:00`);
  const currentYear = new Date().getFullYear();
  const startOptions = { day: "numeric", month: "short" };
  const endOptions = { day: "numeric", month: "short" };
  if (start.getFullYear() !== currentYear) startOptions.year = "numeric";
  if (end.getFullYear() !== currentYear) endOptions.year = "numeric";
  return `${start.toLocaleDateString("en-GB", startOptions)} – ${end.toLocaleDateString("en-GB", endOptions)}`;
}

function getDaysInRange(startValue, endValue) {
  if (!startValue || !endValue) return 0;
  const start = new Date(`${startValue}T00:00:00`);
  const end = new Date(`${endValue}T00:00:00`);
  return Math.max(1, Math.round((end - start) / 86400000));
}

function getLastSeenMeta(lastLoginAt) {
  if (!lastLoginAt) {
    return { text: "Never active", isActive: false };
  }

  const seen = new Date(lastLoginAt);
  if (Number.isNaN(seen.getTime())) {
    return { text: "Never active", isActive: false };
  }

  const now = new Date();
  const diffMs = Math.max(0, now.getTime() - seen.getTime());
  const diffMinutes = Math.floor(diffMs / 60000);

  if (diffMinutes < 5) {
    return { text: "Active", isActive: true };
  }

  if (diffMinutes < 60) {
    return { text: `${diffMinutes} mins ago`, isActive: false };
  }

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) {
    return { text: `${diffHours} ${diffHours === 1 ? "hour" : "hours"} ago`, isActive: false };
  }

  const absolute = seen
    .toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    })
    .replace(",", " at")
    .replace(/\s(AM|PM)$/i, (value) => value.toLowerCase());

  return { text: absolute, isActive: false };
}

export default function AdminUsers() {
  const [myRole, setMyRole]           = useState(null);
  const [token, setToken]             = useState("");
  const [myUsn, setMyUsn]             = useState("");
  const [isLoaded, setIsLoaded]       = useState(false);
  const [sortMode, setSortMode]       = useState("activity"); // Latest activity by default
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  const [users, setUsers]             = useState([]);
  const [total, setTotal]             = useState(0);
  const [activeUsers24h, setActiveUsers24h] = useState(0);
  const [joinedLast30Days, setJoinedLast30Days] = useState(0);
  const [joinedStartDate, setJoinedStartDate] = useState("");
  const [joinedEndDate, setJoinedEndDate] = useState("");
  const [page, setPage]               = useState(1);
  const [newBatchStart, setNewBatchStart] = useState(0);
  const [hasMore, setHasMore]         = useState(false);
  const [loading, setLoading]         = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError]             = useState("");

  const [changingRole, setChangingRole] = useState({});
  const [roleMsg, setRoleMsg]           = useState({});

  const [openConfirmUsn, setOpenConfirmUsn] = useState(null);
  const [confirmAction, setConfirmAction]   = useState(null);
  const [dropdownPos, setDropdownPos]       = useState({ top: 0, left: 0 });

  const confirmRef   = useRef(null);
  const btnRefs      = useRef({});
  const joinedStartInputRef = useRef(null);
  const joinedEndInputRef = useRef(null);
  const sentinelRef  = useRef(null);
  const pageRef      = useRef(page);
  const loadingMoreRef = useRef(false);
  const nextCursorRef = useRef(null);
  const hasMoreRef = useRef(false);

  pageRef.current = page;

  const syncUrlState = useCallback((nextPage, nextSort, nextSearch) => {
    if (typeof window === "undefined") return;
    const params = new window.URLSearchParams(window.location.search);
    params.set("page", String(Math.max(1, nextPage)));
    params.set("sort", nextSort || "activity");
    if (nextSearch) {
      params.set("search", nextSearch);
    } else {
      params.delete("search");
    }
    window.history.replaceState({}, "", `${window.location.pathname}?${params.toString()}`);
  }, []);

  // ── Debounce search input ──
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(searchInput.trim());
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // ── bootstrap ──
  useEffect(() => {
    const r = localStorage.getItem("role")  || "";
    const t = localStorage.getItem("token") || "";
    const u = localStorage.getItem("usn")   || "";

    if (typeof window !== "undefined") {
      const params = new window.URLSearchParams(window.location.search);
      // Accept only the two supported sort modes.
      const qSort = params.get("sort") === "createdAt" ? "createdAt" : "activity";
      const qSearch = (params.get("search") || "").trim();
      setSortMode(qSort);
      if (qSearch) {
        setSearchInput(qSearch);
        setSearchQuery(qSearch);
      }
    }

    setMyRole(r); setToken(t); setMyUsn(u);
    const today = new Date();
    const start = new Date(today);
    start.setDate(start.getDate() - 30);
    setJoinedStartDate(toDateInputValue(start));
    setJoinedEndDate(toDateInputValue(today));
    setTimeout(() => setIsLoaded(true), 80);
  }, []);

  // ── fetch page 1 directly (fast, no looping) ──
  const fetchFirstPage = useCallback(async (sortVal, searchVal) => {
    if (!token) return;
    setLoading(true);
    setLoadingMore(false);
    loadingMoreRef.current = false;
    nextCursorRef.current = null;
    hasMoreRef.current = false;
    setError("");

    try {
      const q = encodeURIComponent(searchVal || "");
      const joinedRange = `&joinedStart=${joinedStartDate}&joinedEnd=${joinedEndDate}`;
      const res = await fetch(`/api/admin/users?page=1&limit=${PAGE_LIMIT}&sort=${sortVal}&search=${q}${joinedRange}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to fetch users");
      }

      setUsers(data.users || []);
      setNewBatchStart(0);
      setTotal(data.total || 0);
      nextCursorRef.current = data.nextCursor || null;
      hasMoreRef.current = Boolean(data.hasMore);
      setHasMore(Boolean(data.hasMore));
      if (typeof data.activeUsers24h === "number") {
        setActiveUsers24h(data.activeUsers24h);
      }
      if (typeof data.joinedLast30Days === "number") setJoinedLast30Days(data.joinedLast30Days);
      setPage(1);
      syncUrlState(1, sortVal, searchVal);
    } catch (err) {
      setError(err.message || "Network error. Please try again.");
      setUsers([]);
    } finally {
      setLoading(false);
    }
  }, [token, syncUrlState, joinedStartDate, joinedEndDate]);

  // Trigger page 1 fetch when token is ready or sort/search changes
  useEffect(() => {
    if (!isLoaded || !token) return;
    if (myRole === "admin" || myRole === "superadmin") {
      if (joinedStartDate && joinedEndDate) fetchFirstPage(sortMode, searchQuery);
    }
  }, [token, myRole, isLoaded, sortMode, searchQuery, fetchFirstPage, joinedStartDate, joinedEndDate]);

  // ── load only the NEXT page and append (never fetch from page 1 again) ──
  const loadNextPage = useCallback(async () => {
    if (loading || loadingMoreRef.current || !token || !hasMoreRef.current || !nextCursorRef.current) return;
    const curPage = pageRef.current;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    setError("");

    try {
      const nextPage = curPage + 1;
      const params = new URLSearchParams({
        page: String(nextPage), limit: String(PAGE_LIMIT), sort: sortMode,
        search: searchQuery || "", cursor: nextCursorRef.current,
        joinedStart: joinedStartDate, joinedEnd: joinedEndDate,
      });
      const res = await fetch(`/api/admin/users?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to fetch more users");
      }

      setUsers(prev => {
        setNewBatchStart(prev.length);
        return [...prev, ...(data.users || [])];
      });
      if (typeof data.total === "number") setTotal(data.total);
      nextCursorRef.current = data.nextCursor || null;
      hasMoreRef.current = Boolean(data.hasMore);
      setHasMore(Boolean(data.hasMore));
      if (typeof data.activeUsers24h === "number") {
        setActiveUsers24h(data.activeUsers24h);
      }
      if (typeof data.joinedLast30Days === "number") setJoinedLast30Days(data.joinedLast30Days);
      setPage(data.page || nextPage);
      syncUrlState(data.page || nextPage, sortMode, searchQuery);
    } catch (err) {
      setError(err.message || "Network error while loading more users.");
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  }, [loading, token, searchQuery, sortMode, syncUrlState, joinedStartDate, joinedEndDate]);

  // Match the activity endpoint’s 100-user limit so the request stays bounded.
  const visibleUserIds = users.slice(0, 100).map((user) => user._id).filter(Boolean).join(",");
  useEffect(() => {
    if (!isLoaded || !token || !visibleUserIds || !["admin", "superadmin"].includes(myRole)) return;

    let cancelled = false;
    const refreshActivity = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const response = await fetch(`/api/admin/users?activityIds=${encodeURIComponent(visibleUserIds)}`, {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        });
        const data = await response.json();
        if (!response.ok || cancelled) return;

        const lastLoginById = new Map((data.activity || []).map((item) => [item.id, item.lastLoginAt]));
        setUsers((current) => current.map((user) => (
          lastLoginById.has(String(user._id))
            ? { ...user, lastLoginAt: lastLoginById.get(String(user._id)) }
            : user
        )));
      } catch {
        // Keep the last known status when a background refresh temporarily fails.
      }
    };

    refreshActivity();
    const timer = window.setInterval(refreshActivity, 20000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [isLoaded, token, myRole, visibleUserIds]);

  // ── IntersectionObserver for lazy loading on scroll ──
  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && !loading && !loadingMoreRef.current && hasMoreRef.current && nextCursorRef.current) {
          loadNextPage();
        }
      },
      { root: null, rootMargin: "300px", threshold: 0.1 }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [loading, loadNextPage]);

  const handleSortChange = (nextSort) => {
    const safeSort = nextSort === "createdAt" ? "createdAt" : "activity";
    setSortMode(safeSort);
  };

  const openDatePicker = (inputRef) => {
    const input = inputRef.current;
    if (!input) return;
    input.showPicker?.();
    if (!input.showPicker) input.focus();
  };

  // ── inline confirm helpers ──
  const openConfirm = (user, newRole, usn) => {
    const btn = btnRefs.current[usn];
    if (btn) {
      const rect       = btn.getBoundingClientRect();
      const dropH      = 190;
      const dropW      = 230;
      const spaceBelow = window.innerHeight - rect.bottom;
      const top  = spaceBelow > dropH ? rect.bottom + 8 : rect.top - dropH - 8;
      const spaceRight = window.innerWidth - rect.left;
      const left = spaceRight > dropW  ? rect.left : rect.right - dropW;
      setDropdownPos({ top, left });
    }
    setOpenConfirmUsn(user.usn);
    setConfirmAction({ user, newRole });
  };

  const closeConfirm    = () => { setOpenConfirmUsn(null); setConfirmAction(null); };
  const handleConfirmed = () => {
    if (!confirmAction) return;
    handleRoleChange(confirmAction.user, confirmAction.newRole);
    closeConfirm();
  };

  // close on outside click
  useEffect(() => {
    if (!openConfirmUsn) return;
    const handler = (e) => {
      if (confirmRef.current && !confirmRef.current.contains(e.target)) {
        const btns = Object.values(btnRefs.current);
        if (btns.some(b => b && b.contains(e.target))) return;
        closeConfirm();
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [openConfirmUsn]);

  // ── change role ──
  const handleRoleChange = async (user, newRole) => {
    setChangingRole(prev => ({ ...prev, [user.usn]: true }));
    setRoleMsg(prev => ({ ...prev, [user.usn]: "" }));
    try {
      const res  = await fetch("/api/admin/users/role", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ targetUsn: user.usn, newRole }),
      });
      const data = await res.json();
      if (!res.ok) { setRoleMsg(prev => ({ ...prev, [user.usn]: data.error || "Failed" })); return; }
      setUsers(prev => prev.map(u => u.usn === user.usn ? { ...u, role: data.user.role } : u));
      setRoleMsg(prev => ({
        ...prev,
        [user.usn]: newRole === "admin" ? "Made admin ✓" : "Removed admin ✓",
      }));
      setTimeout(() => setRoleMsg(prev => ({ ...prev, [user.usn]: "" })), 2500);
    } catch {
      setRoleMsg(prev => ({ ...prev, [user.usn]: "Network error" }));
    } finally {
      setChangingRole(prev => ({ ...prev, [user.usn]: false }));
    }
  };

  // ── guards ──
  if (myRole === null) return null;

  const isSuperAdmin = myRole === "superadmin";
  const todayValue = toDateInputValue(new Date());
  const isThroughToday = joinedEndDate === todayValue;
  const joinedRangeDays = getDaysInRange(joinedStartDate, joinedEndDate);

  return (
    <div className={`adm-wrapper ${isLoaded ? "adm-loaded" : ""}`}>
      <main className="adm-main au-main">

        {/* ── Apple-style Hero Intro Card ── */}
        <div className="adm-intro-card au-intro-card">
          <div className="adm-intro-header au-intro-header">
            <div className="adm-intro-left au-intro-left">
              <div className="au-header-top-row">
                <Link href="/admin" className="au-back-link">
                  <ArrowLeftIcon size={16} /> <span>Admin Dashboard</span>
                </Link>
                <div className="adm-role-badge au-header-badge">
                  <UsersIcon size={15} />
                  <span>User Management</span>
                </div>
              </div>

              <div className="au-title-group">
                <h1 className="adm-title au-title">
                  All <span className="adm-title-highlight">Users</span>
                </h1>
                <p className="adm-subtitle au-subtitle">
                  {sortMode === "activity" ? "Active-first users" : "Latest registered users"} — {total > 0 ? `${total} total accounts` : "loading accounts…"}
                </p>
              </div>

              {/* Search and the two user sort options */}
              <div className="au-controls-row">
                <div className="au-search-bar">
                  <span className="au-search-icon">
                    <SearchIcon size={16} />
                  </span>
                  <input
                    type="text"
                    className="au-search-input"
                    placeholder="Search by name, USN, or email..."
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                  />
                  {searchInput && (
                    <button
                      type="button"
                      className="au-search-clear-btn"
                      onClick={() => setSearchInput("")}
                      title="Clear search"
                    >
                      <XIcon size={14} />
                    </button>
                  )}
                </div>

                <div className="au-sort-options" role="group" aria-label="Sort users">
                  <span className="au-filter-label">Sort by</span>
                  <button
                    type="button"
                    className={`au-sort-button ${sortMode === "activity" ? "is-active" : ""}`}
                    onClick={() => handleSortChange("activity")}
                    aria-pressed={sortMode === "activity"}
                  >
                    Latest
                  </button>
                  <button
                    type="button"
                    className={`au-sort-button ${sortMode === "createdAt" ? "is-active" : ""}`}
                    onClick={() => handleSortChange("createdAt")}
                    aria-pressed={sortMode === "createdAt"}
                  >
                    New
                  </button>
                </div>
              </div>
            </div>

            <div className="adm-intro-right">
              <div className="adm-shield-orb au-users-orb">
                <UsersIcon size={38} />
              </div>
            </div>
          </div>
        </div>

        {/* ── Summary Stats Widget Strip ── */}
        <section className="au-summary-grid">
          <div className="au-summary-widget au-widget-blue">
            <div className="au-widget-icon">
              <UsersIcon size={20} />
            </div>
            <div className="au-widget-content">
              <div className="au-widget-value">{total}</div>
              <div className="au-widget-label">Total Users</div>
            </div>
          </div>

          <div className="au-summary-widget au-widget-green">
            <div className="au-widget-icon">
              <UserCheckIcon size={20} />
            </div>
            <div className="au-widget-content">
              <div className="au-widget-value">{activeUsers24h}</div>
              <div className="au-widget-label">Active Users (24h)</div>
            </div>
          </div>

          <div className="au-summary-widget au-widget-blue au-joined-widget">
            <div className="au-widget-icon"><CalendarIcon size={20} /></div>
            <div className="au-joined-layout">
              <div className="au-widget-content au-joined-content">
                <div className="au-widget-value">{joinedLast30Days}</div>
                {isThroughToday ? (
                  <div className="au-widget-label">Joined in last {joinedRangeDays} days</div>
                ) : (
                  <div className="au-widget-label au-joined-range-label">{formatJoinedRange(joinedStartDate, joinedEndDate)}</div>
                )}
              </div>
              <div className="au-joined-date-controls">
                <button type="button" className="au-date-icon-button" title="Change start date" aria-label="Change start date" onClick={() => openDatePicker(joinedStartInputRef)}>
                  <CalendarIcon size={14} /><span>Start</span>
                </button>
                <input ref={joinedStartInputRef} className="au-hidden-date-input" type="date" value={joinedStartDate} max={joinedEndDate || undefined} onChange={(event) => setJoinedStartDate(event.target.value)} aria-label="Start date" />
                <button type="button" className="au-date-icon-button" title="Change end date" aria-label="Change end date" onClick={() => openDatePicker(joinedEndInputRef)}>
                  <CalendarIcon size={14} /><span>End</span>
                </button>
                <input ref={joinedEndInputRef} className="au-hidden-date-input" type="date" value={joinedEndDate} min={joinedStartDate || undefined} max={toDateInputValue(new Date())} onChange={(event) => setJoinedEndDate(event.target.value)} aria-label="End date" />
              </div>
            </div>
          </div>
        </section>

        {/* ── Error Banner ── */}
        {error && <div className="au-error-banner">{error}</div>}

        {/* ── User List Section (Apple Rounded Card Widgets) ── */}
        {loading ? (
          <div className="au-loading-state">
            <div className="au-spinner"><FiLoader size={28} /></div>
            <p>Loading users…</p>
          </div>
        ) : (
          <>
            <section className="au-users-list">
              {users.map((user, idx) => {
                const userRole     = user.role || "user";
                const isChanging   = changingRole[user.usn];
                const msg          = roleMsg[user.usn];
                const isOwnAccount = user.usn === myUsn;
                const isOpen       = openConfirmUsn === user.usn;
                const lastSeen     = getLastSeenMeta(user.lastLoginAt);

                const batchIndex = idx >= newBatchStart ? idx - newBatchStart : idx;
                return (
                  <div
                    key={user._id || idx}
                    className="au-user-row"
                    style={{ animationDelay: `${Math.min(batchIndex, PAGE_LIMIT - 1) * 30}ms` }}
                  >
                    {/* Left: Avatar */}
                    <Link
                      href={`/users/${user.usn}`}
                      prefetch={false}
                      className="au-row-avatar-link"
                      title={`View ${user.name}'s profile`}
                    >
                      <Image
                        src={user.profileimg || "https://res.cloudinary.com/dihocserl/image/upload/v1758109403/profile-blue-icon_w3vbnt.webp"}
                        alt={user.name}
                        width={52}
                        height={52}
                        className="au-row-avatar"
                        unoptimized
                      />
                      <span className="au-avatar-hint">
                        <ExternalLinkIcon size={11} />
                      </span>
                    </Link>

                    {/* Middle: User Info */}
                    <div className="au-row-info">
                      <div className="au-row-name-line">
                        <Link
                          href={`/users/${user.usn}`}
                          prefetch={false}
                          className="au-row-name-link"
                          title="View profile"
                        >
                          <span className="au-row-name">{user.name}</span>
                        </Link>
                        <RoleBadge role={userRole} />
                        {isOwnAccount && <span className="au-own-tag">You</span>}
                      </div>

                      <div className="au-row-meta-line">
                        <span className="au-row-usn">{user.usn}</span>
                        {user.email && (
                          <span className="au-row-email">• {user.email}</span>
                        )}
                        <span className="au-row-meta-item">
                          <CalendarIcon size={13} /> Joined {formatDate(user.createdAt)}
                        </span>
                        <span className={`au-row-last-seen ${lastSeen.isActive ? "is-active" : ""}`}>
                          <span className="au-status-dot" />
                          {lastSeen.text}
                        </span>
                      </div>
                    </div>

                    {/* Right: Actions Cluster */}
                    <div className="au-row-actions">
                      <Link
                        href={`/admin/users/profile/${user._id}`}
                        prefetch={false}
                        className="au-admin-profile-btn"
                        title="Open Admin Profile"
                      >
                        <ShieldUserIcon size={14} />
                        <span>Admin Profile</span>
                        <ArrowRightIcon size={13} className="au-btn-arrow" />
                      </Link>

                      {isSuperAdmin && !isOwnAccount && (
                        <div className="au-role-action">
                          <div className="au-confirm-wrap">
                            {userRole === "admin" ? (
                              <button
                                ref={el => { btnRefs.current[user.usn] = el; }}
                                className="au-role-btn au-role-btn-remove"
                                onClick={() => isOpen ? closeConfirm() : openConfirm(user, "user", user.usn)}
                                disabled={isChanging}
                                title="Demote from Admin"
                              >
                                <UserXIcon size={14} />
                                <span>{isChanging ? "Updating…" : "Remove Admin"}</span>
                              </button>
                            ) : (
                              <button
                                ref={el => { btnRefs.current[user.usn] = el; }}
                                className="au-role-btn au-role-btn-make"
                                onClick={() => isOpen ? closeConfirm() : openConfirm(user, "admin", user.usn)}
                                disabled={isChanging}
                                title="Promote to Admin"
                              >
                                <UserCheckIcon size={14} />
                                <span>{isChanging ? "Updating…" : "Make Admin"}</span>
                              </button>
                            )}
                          </div>
                          {msg && <span className="au-role-msg">{msg}</span>}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </section>

            {/* Lazy loading observer sentinel */}
            <div ref={sentinelRef} className="au-sentinel" style={{ height: "1px" }} />

            {/* View More Button */}
            {hasMore && (
              <div className="au-view-more-wrap">
                <button className="au-view-more-btn" onClick={loadNextPage} disabled={loadingMore}>
                  {loadingMore ? (
                    <><span className="au-dots"><span /><span /><span /></span> Loading next page…</>
                  ) : (
                    <><ChevronDownIcon size={16} /> View More ({total - users.length} remaining)</>
                  )}
                </button>
              </div>
            )}

            {users.length > 0 && !hasMore && (
              <p className="au-all-loaded">All {total} users loaded</p>
            )}

            {users.length === 0 && !loading && (
              <div className="au-empty">
                <UsersIcon size={40} />
                <p>No users found</p>
              </div>
            )}
          </>
        )}

        {/* ── Confirm Dropdown Portal ── */}
        {openConfirmUsn && confirmAction && typeof document !== "undefined" &&
          createPortal(
            <div
              ref={confirmRef}
              className="au-confirm-dropdown"
              style={{ top: dropdownPos.top, left: dropdownPos.left }}
            >
              <div className={`au-confirm-dropdown-icon ${
                confirmAction.newRole === "admin" ? "au-confirm-icon-blue" : "au-confirm-icon-red"
              }`}>
                {confirmAction.newRole === "admin" ? <UserCheckIcon size={18} /> : <UserXIcon size={18} />}
              </div>
              <p className="au-confirm-dropdown-title">
                {confirmAction.newRole === "admin" ? "Make Admin?" : "Remove Admin?"}
              </p>
              <p className="au-confirm-dropdown-text">
                {confirmAction.newRole === "admin"
                  ? <><strong>{confirmAction.user.name}</strong> will gain admin access.</>
                  : <><strong>{confirmAction.user.name}</strong> will lose admin access.</>}
              </p>
              <div className="au-confirm-dropdown-actions">
                <button className="au-confirm-dropdown-btn au-confirm-cancel" onClick={closeConfirm}>
                  Cancel
                </button>
                <button
                  className={`au-confirm-dropdown-btn ${
                    confirmAction.newRole === "admin" ? "au-confirm-ok-blue" : "au-confirm-ok-red"
                  }`}
                  onClick={handleConfirmed}
                >
                  Confirm
                </button>
              </div>
            </div>,
            document.body
          )
        }

      </main>
    </div>
  );
}
