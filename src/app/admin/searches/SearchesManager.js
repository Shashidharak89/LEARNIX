"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  FiSearch,
  FiArrowLeft,
  FiDownload,
  FiRefreshCw,
  FiX,
  FiChevronLeft,
  FiChevronRight,
  FiChevronDown,
  FiUser,
  FiDatabase,
  FiFolder,
  FiBell,
  FiBookOpen,
  FiFileText,
  FiNavigation,
  FiHome,
  FiExternalLink,
  FiShield,
  FiMail,
  FiHash,
  FiMonitor,
  FiSmartphone,
  FiBarChart2,
  FiTrash2,
} from "react-icons/fi";
import { authFetch } from "@/lib/clientAuth";
import AdminModal from "@/app/admin/components/AdminModal";
import AdminToast from "@/app/admin/components/AdminToast";
import "./styles/SearchesManager.css";

const SOURCES = [
  { id: "all", label: "All Sources" },
  { id: "navbar", label: "Navbar", icon: <FiNavigation size={13} /> },
  { id: "home", label: "Home Screen", icon: <FiHome size={13} /> },
  { id: "study-materials", label: "Study Materials", icon: <FiBookOpen size={13} /> },
  { id: "question-papers", label: "Question Papers", icon: <FiFileText size={13} /> },
  { id: "updates", label: "Updates", icon: <FiBell size={13} /> },
  { id: "resources", label: "Resources", icon: <FiFolder size={13} /> }
];

function formatCleanTimestamp(timestamp) {
  if (!timestamp) return "—";
  const date = typeof timestamp === "number" ? new Date(timestamp) : new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "—";

  // Clean date without seconds or milliseconds: "01 Nov 2026, 09:32 am"
  const formatted = date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });

  return formatted.replace(/\s(AM|PM)$/i, (m) => m.toLowerCase());
}

function SourceBadge({ source }) {
  const s = String(source || "").toLowerCase();
  switch (s) {
    case "navbar":
      return (
        <span className="sm-source-tag sm-src-navbar">
          <FiNavigation size={12} /> Navbar
        </span>
      );
    case "home":
      return (
        <span className="sm-source-tag sm-src-home">
          <FiHome size={12} /> Home Screen
        </span>
      );
    case "study-materials":
      return (
        <span className="sm-source-tag sm-src-study-materials">
          <FiBookOpen size={12} /> Study Materials
        </span>
      );
    case "question-papers":
      return (
        <span className="sm-source-tag sm-src-question-papers">
          <FiFileText size={12} /> Question Papers
        </span>
      );
    case "updates":
      return (
        <span className="sm-source-tag sm-src-updates">
          <FiBell size={12} /> Updates
        </span>
      );
    case "resources":
      return (
        <span className="sm-source-tag sm-src-resources">
          <FiFolder size={12} /> Resources
        </span>
      );
    default:
      return (
        <span className="sm-source-tag sm-src-unknown">
          <FiSearch size={12} /> {source || "Unknown"}
        </span>
      );
  }
}

function OsBadge({ os }) {
  const o = String(os || "").toLowerCase();
  const isMobile = o.includes("android") || o.includes("ios");
  return (
    <span className="sm-os-badge" title={`OS: ${os || "Unknown"}`}>
      {isMobile ? <FiSmartphone size={12} /> : <FiMonitor size={12} />}
      <span>{os || "Unknown"}</span>
    </span>
  );
}

export default function SearchesManager() {
  const [page, setPage] = useState(1);
  const [size] = useState(20);
  const [searchInput, setSearchInput] = useState("");
  const [activeSearch, setActiveSearch] = useState("");
  const [activeSource, setActiveSource] = useState("all");
  const [dateRange, setDateRange] = useState("24h");
  const [rangeDays, setRangeDays] = useState("14");
  const [appliedRangeDays, setAppliedRangeDays] = useState(14);
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [stats, setStats] = useState({
    total: 0,
    navbar: 0,
    home: 0,
    "study-materials": 0,
    "question-papers": 0,
    updates: 0,
    resources: 0,
  });
  const [dailyStats, setDailyStats] = useState([]);
  const [showCharts, setShowCharts] = useState(false);

  const [data, setData] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState(null);
  const [downloadingCsv, setDownloadingCsv] = useState(false);
  const [deleteModal, setDeleteModal] = useState({ isOpen: false, record: null, loading: false });
  const [toast, setToast] = useState(null);

  // User details modal state
  const [activeUserModal, setActiveUserModal] = useState(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [modalUserData, setModalUserData] = useState(null);
  const [modalError, setModalError] = useState(null);

  const fetchSearches = useCallback(async (targetPage = 1, isAppend = false) => {
    if (isAppend) {
      setLoadingMore(true);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      let finalQuery = activeSearch.trim();
      if (activeSource !== "all" && !finalQuery.toLowerCase().includes(activeSource)) {
        finalQuery = finalQuery ? `${finalQuery} ${activeSource}` : activeSource;
      }

      const params = new globalThis.URLSearchParams({
        page: String(targetPage),
        size: String(size),
        search: finalQuery,
        range: dateRange,
        source: activeSource,
      });
      if (dateRange === "nd") params.set("days", String(appliedRangeDays));
      if (dateRange === "custom") {
        if (customStart) params.set("startDate", customStart);
        if (customEnd) params.set("endDate", customEnd);
      }

      const res = await authFetch(`/api/admin/searches?${params.toString()}`);
      const json = await res.json();

      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to load searches");
      }

      const newItems = json.data || [];
      if (isAppend) {
        setData((prev) => {
          const map = new Map();
          for (const item of prev) map.set(item.id, item);
          for (const item of newItems) map.set(item.id, item);
          return Array.from(map.values());
        });
      } else {
        setData(newItems);
      }

      const totalItems = json.total || 0;
      const totalP = json.totalPages || 1;
      setTotal(totalItems);
      setTotalPages(totalP);
      setPage(targetPage);
      setHasMore(targetPage < totalP);
      if (json.stats) setStats(json.stats);
      if (Array.isArray(json.dailyStats)) setDailyStats(json.dailyStats);
    } catch (err) {
      console.error("Error fetching searches:", err);
      setError(err.message || "Failed to fetch searches");
      if (!isAppend) setData([]);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [size, activeSearch, activeSource, dateRange, appliedRangeDays, customStart, customEnd]);

  useEffect(() => {
    if (dateRange === "custom" && !customStart && !customEnd) return;
    fetchSearches(1, false);
  }, [activeSearch, activeSource, dateRange, appliedRangeDays, customStart, customEnd, fetchSearches]);

  const parsedRangeDays = Number(rangeDays);
  const isRangeDaysValid = Number.isInteger(parsedRangeDays) && parsedRangeDays >= 1 && parsedRangeDays <= 3650;
  const isRangeDaysDirty = isRangeDaysValid && parsedRangeDays !== appliedRangeDays;
  const applyRangeDays = () => {
    if (!isRangeDaysValid || !isRangeDaysDirty || loading) return;
    setRangeDays(String(parsedRangeDays));
    setAppliedRangeDays(parsedRangeDays);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setActiveSearch(searchInput.trim());
  };

  const handleClearSearch = () => {
    setSearchInput("");
    setActiveSearch("");
  };

  const handleSourceChange = (sourceId) => {
    setActiveSource(sourceId);
  };

  const handleViewMore = () => {
    if (loadingMore || !hasMore) return;
    const nextPage = page + 1;
    fetchSearches(nextPage, true);
  };

  // Direct CSV download
  const handleDownloadCSV = async () => {
    setDownloadingCsv(true);
    try {
      const res = await authFetch("/api/admin/database/export?collection=searches");
      if (!res.ok) throw new Error("Failed to export searches CSV");

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Searches_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      alert("Download failed: " + (err.message || "Unknown error"));
    } finally {
      setDownloadingCsv(false);
    }
  };

  // Check user info popup trigger
  const handleOpenUserModal = async (record) => {
    if (!record?.userId && !record?.usn) return;
    setActiveUserModal(record);
    setModalLoading(true);
    setModalError(null);
    setModalUserData(null);

    try {
      const queryParams = new globalThis.URLSearchParams();
      if (record.userId) queryParams.set("userId", record.userId);
      if (record.usn) queryParams.set("usn", record.usn);

      const res = await authFetch(`/api/admin/searches/user-info?${queryParams.toString()}`);
      const json = await res.json();

      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to load user details");
      }

      setModalUserData(json.user);
    } catch (err) {
      setModalError(err.message || "User profile could not be loaded");
    } finally {
      setModalLoading(false);
    }
  };

  const handleCloseUserModal = () => {
    setActiveUserModal(null);
    setModalUserData(null);
    setModalError(null);
  };

  const handleRequestDelete = (record) => {
    setDeleteModal({ isOpen: true, record, loading: false });
  };

  const handleConfirmDelete = async () => {
    const record = deleteModal.record;
    if (!record?.id || deleteModal.loading) return;
    setDeleteModal((current) => ({ ...current, loading: true }));

    try {
      const res = await authFetch(`/api/admin/searches/${encodeURIComponent(record.id)}`, { method: "DELETE" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) throw new Error(json.error || "Failed to delete search record.");

      setDeleteModal({ isOpen: false, record: null, loading: false });
      setToast({ message: "Search record deleted.", type: "success" });
      await fetchSearches(1, false);
    } catch (deleteError) {
      setToast({ message: deleteError.message || "Failed to delete search record.", type: "error" });
      setDeleteModal((current) => ({ ...current, loading: false }));
    }
  };

  return (
    <div className="sm-container">
      {/* ── Top Navigation & Breadcrumbs ── */}
      <div className="sm-top-nav">
        <Link href="/admin" className="sm-back-link">
          <FiArrowLeft size={16} />
          <span>Back to Admin Dashboard</span>
        </Link>
        <div className="sm-top-badges">
          <span className="sm-live-badge">
            <span className="sm-live-dot" />
            <span>AWS DynamoDB • Live Query Tracker</span>
          </span>
          <Link href="/admin/database" className="sm-back-link" style={{ fontSize: "0.84rem" }}>
            <FiDatabase size={14} />
            <span>Database Management</span>
          </Link>
        </div>
      </div>

      {/* ── Header ── */}
      <header className="sm-header">
        <div className="sm-header-left">
          <div className="sm-header-icon-wrap">
            <FiSearch size={28} />
          </div>
          <div>
            <h1 className="sm-title">
              Search <span className="sm-title-highlight">Keywords</span>
            </h1>
          </div>
        </div>

        <div className="sm-header-actions" style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <button
            type="button"
            onClick={() => setShowCharts((prev) => !prev)}
            className={`sm-chart-toggle-btn ${showCharts ? "is-active" : ""}`}
            title="Toggle Day-wise Search Charts"
          >
            <FiBarChart2 size={17} />
            <span>{showCharts ? "Hide Charts" : "View Charts"}</span>
          </button>
          <button
            onClick={() => fetchSearches(1, false)}
            disabled={loading}
            className="sm-icon-refresh-btn"
            title="Refresh searches"
            aria-label="Refresh searches"
          >
            <FiRefreshCw size={18} className={loading ? "spin" : ""} />
          </button>
        </div>
      </header>

      {/* ── Date Range Filter Bar ── */}
      <div className="sm-range-bar">
        <div className="sm-range-pills">
          {[
            { id: "24h", label: "Last 24 Hours" },
            { id: "7d", label: "Last 7 Days" },
            { id: "30d", label: "Last 30 Days" },
            { id: "all", label: "All Time" },
            { id: "nd", label: "Last N Days" },
            { id: "custom", label: "Custom" },
          ].map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setDateRange(r.id)}
              className={`sm-range-pill ${dateRange === r.id ? "is-active" : ""}`}
            >
              {r.label}
            </button>
          ))}
        </div>

        {dateRange === "custom" && (
          <div className="sm-custom-dates">
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="sm-date-input"
              aria-label="Start date"
            />
            <span className="sm-date-sep">to</span>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="sm-date-input"
              aria-label="End date"
            />
          </div>
        )}
        {dateRange === "nd" && (
          <div className="sm-range-days-field">
            <label htmlFor="search-range-days">Last</label>
            <input
              id="search-range-days"
              type="number"
              min="1"
              max="3650"
              value={rangeDays}
              onChange={(event) => setRangeDays(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  applyRangeDays();
                }
              }}
              aria-label="Number of days to include"
            />
            <span>days</span>
            <button type="button" onClick={applyRangeDays} disabled={!isRangeDaysDirty || loading} className={`sm-range-apply-btn${!isRangeDaysDirty ? " is-applied" : ""}`}>
              {isRangeDaysDirty ? "Apply" : "Applied"}
            </button>
          </div>
        )}
      </div>

      {/* ── Single-Row Source Stats ── */}
      {loading && data.length === 0 ? (
        <div className="sm-stats-row">
          {[...Array(7)].map((_, idx) => (
            <div key={idx} className="sm-stat-card sm-stat-skeleton">
              <div className="sm-skel-line sm-skel-sm" />
              <div className="sm-skel-line sm-skel-lg" />
            </div>
          ))}
        </div>
      ) : (
        <div className="sm-stats-row">
          {[
            { id: "all", label: "Total", count: stats.total, icon: <FiDatabase size={15} />, tone: "slate" },
            { id: "navbar", label: "Navbar", count: stats.navbar, icon: <FiNavigation size={15} />, tone: "blue" },
            { id: "home", label: "Home", count: stats.home, icon: <FiHome size={15} />, tone: "amber" },
            { id: "study-materials", label: "Study Materials", count: stats["study-materials"], icon: <FiBookOpen size={15} />, tone: "indigo" },
            { id: "question-papers", label: "Question Papers", count: stats["question-papers"], icon: <FiFileText size={15} />, tone: "emerald" },
            { id: "updates", label: "Updates", count: stats.updates, icon: <FiBell size={15} />, tone: "rose" },
            { id: "resources", label: "Resources", count: stats.resources, icon: <FiFolder size={15} />, tone: "violet" },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveSource(item.id)}
              className={`sm-stat-card sm-stat--${item.tone} ${activeSource === item.id ? "is-active" : ""}`}
            >
              <div className="sm-stat-top">
                <span className="sm-stat-icon">{item.icon}</span>
                <span className="sm-stat-label">{item.label}</span>
              </div>
              <div className="sm-stat-value">{item.count ?? 0}</div>
            </button>
          ))}
        </div>
      )}

      {/* ── Toggleable Day-wise Charts & Analytics Panel (Hidden by Default) ── */}
      {showCharts && (
        <section className="sm-charts-panel" aria-label="Search Analytics Charts">
          <div className="sm-charts-grid">
            {/* Day-wise Searches Bar Chart */}
            <div className="sm-chart-card">
              <div className="sm-chart-head">
                <div>
                  <h3 className="sm-chart-title">Day-wise Search Requests</h3>
                  <p className="sm-chart-sub">Number of searches made per day in selected range</p>
                </div>
                {dailyStats.length > 0 && (
                  <span className="sm-chart-badge">
                    Peak: {Math.max(...dailyStats.map((d) => d.count))} / day
                  </span>
                )}
              </div>

              {dailyStats.length === 0 ? (
                <div className="sm-chart-empty">No search requests recorded in this range.</div>
              ) : (
                <div className="sm-bar-chart">
                  {(() => {
                    const maxVal = Math.max(1, ...dailyStats.map((d) => d.count));
                    return dailyStats.map((d) => {
                      const pct = Math.max(6, Math.round((d.count / maxVal) * 100));
                      const shortDate = new Date(d.date).toLocaleDateString("en-IN", {
                        day: "2-digit",
                        month: "short",
                      });
                      return (
                        <div key={d.date} className="sm-bar-col" title={`${d.date}: ${d.count} searches`}>
                          <span className="sm-bar-count">{d.count}</span>
                          <div className="sm-bar-track">
                            <div className="sm-bar-fill" style={{ height: `${pct}%` }} />
                          </div>
                          <span className="sm-bar-label">{shortDate}</span>
                        </div>
                      );
                    });
                  })()}
                </div>
              )}
            </div>

            {/* Source Distribution Breakdown */}
            <div className="sm-chart-card">
              <div className="sm-chart-head">
                <div>
                  <h3 className="sm-chart-title">Source Distribution</h3>
                  <p className="sm-chart-sub">Share of requests across platform modules</p>
                </div>
                <span className="sm-chart-badge">{stats.total} total</span>
              </div>

              <div className="sm-dist-list">
                {[
                  { label: "Navbar", count: stats.navbar, color: "#007aff" },
                  { label: "Home Screen", count: stats.home, color: "#f59e0b" },
                  { label: "Study Materials", count: stats["study-materials"], color: "#4f46e5" },
                  { label: "Question Papers", count: stats["question-papers"], color: "#10b981" },
                  { label: "Updates", count: stats.updates, color: "#e11d48" },
                  { label: "Resources", count: stats.resources, color: "#7c3aed" },
                ].map((s) => {
                  const pct = stats.total > 0 ? Math.round((s.count / stats.total) * 100) : 0;
                  return (
                    <div key={s.label} className="sm-dist-row">
                      <div className="sm-dist-meta">
                        <span className="sm-dist-name">{s.label}</span>
                        <span className="sm-dist-val">{s.count} ({pct}%)</span>
                      </div>
                      <div className="sm-dist-track">
                        <div
                          className="sm-dist-fill"
                          style={{ width: `${pct}%`, background: s.color }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ── Toolbar: Search & Meta ── */}
      <div className="sm-toolbar">
        <form onSubmit={handleSearchSubmit} className="sm-search-form">
          <div className="sm-search-input-wrap">
            <FiSearch size={18} className="sm-search-icon" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by keyword, source, user ID, USN, or OS..."
              className="sm-search-input"
            />
            {searchInput && (
              <button
                type="button"
                onClick={handleClearSearch}
                className="sm-search-clear"
                title="Clear query"
              >
                <FiX size={16} />
              </button>
            )}
          </div>
          <button type="submit" className="sm-btn sm-btn-primary" style={{ padding: "0.6rem 1rem" }}>
            Search
          </button>
        </form>

        <div className="sm-toolbar-meta">
          <span>Loaded: <strong className="sm-meta-count">{data.length}</strong> of <strong className="sm-meta-count">{total}</strong> searches</span>
        </div>
      </div>

      {/* ── Source Filter Pills ── */}
      <div className="sm-source-pills">
        {SOURCES.map((src) => (
          <button
            key={src.id}
            type="button"
            onClick={() => handleSourceChange(src.id)}
            className={`sm-pill ${activeSource === src.id ? "sm-pill-active" : ""}`}
          >
            {src.icon}
            <span>{src.label}</span>
          </button>
        ))}
      </div>

      {/* ── Error Banner ── */}
      {error && (
        <div style={{ background: "#fef2f2", border: "1px solid #fecaca", color: "#b91c1c", padding: "1rem", borderRadius: "10px", marginBottom: "1.5rem" }}>
          <strong>Error:</strong> {error}
        </div>
      )}

      {/* ── Records Table ── */}
      <div className="sm-table-card">
        <div className="sm-table-responsive">
          <table className="sm-table">
            <thead>
              <tr>
                <th style={{ width: "25%" }}>Keyword / Query</th>
                <th style={{ width: "18%" }}>Search Source</th>
                <th style={{ width: "15%" }}>User</th>
                <th style={{ width: "14%" }}>OS</th>
                <th style={{ width: "20%" }}>Timestamp</th>
                <th style={{ width: "8%" }}>IP</th>
                <th className="sm-actions-heading" aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 6 }).map((_, idx) => (
                  <tr key={`skel-${idx}`} className="sm-skeleton-row">
                    <td><div className="sm-skeleton-bar" style={{ width: "70%" }} /></td>
                    <td><div className="sm-skeleton-bar" style={{ width: "50%" }} /></td>
                    <td><div className="sm-skeleton-bar" style={{ width: "45%" }} /></td>
                    <td><div className="sm-skeleton-bar" style={{ width: "40%" }} /></td>
                    <td><div className="sm-skeleton-bar" style={{ width: "60%" }} /></td>
                    <td><div className="sm-skeleton-bar" style={{ width: "35%" }} /></td>
                  </tr>
                ))
              ) : data.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <div className="sm-empty">
                      <div className="sm-empty-icon">
                        <FiSearch size={28} />
                      </div>
                      <div className="sm-empty-title">No search queries found</div>
                      <div className="sm-empty-desc">
                        {activeSearch || activeSource !== "all"
                          ? "Try clearing filters or searching for different terms."
                          : "Searches performed across the app will automatically appear here."}
                      </div>
                      {(activeSearch || activeSource !== "all") && (
                        <button
                          type="button"
                          onClick={() => {
                            setSearchInput("");
                            setActiveSearch("");
                            setActiveSource("all");
                          }}
                          className="sm-btn sm-btn-secondary"
                        >
                          Reset Filters
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                data.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div className="sm-keyword-wrap">
                        <span className="sm-keyword-badge">
                          <FiSearch size={14} />
                        </span>
                        <span className="sm-keyword-text">{item.keyword}</span>
                      </div>
                    </td>
                    <td>
                      <SourceBadge source={item.source} />
                    </td>
                    <td>
                      {item.userId || item.usn ? (
                        <button
                          type="button"
                          onClick={() => handleOpenUserModal(item)}
                          className="sm-check-user-btn"
                          title="Click to view user profile details"
                        >
                          <FiUser size={13} />
                          <span>Check User</span>
                        </button>
                      ) : (
                        <span className="sm-empty-dash">—</span>
                      )}
                    </td>
                    <td>
                      <OsBadge os={item.os} />
                    </td>
                    <td>
                      <span className="sm-time-clean">
                        {formatCleanTimestamp(item.timestamp || item.createdAt)}
                      </span>
                    </td>
                    <td>
                      {item.ip ? (
                        <span className="sm-ip-chip" title={item.userAgent || ""}>
                          {item.ip}
                        </span>
                      ) : (
                        <span className="sm-empty-dash">—</span>
                      )}
                    </td>
                    <td className="sm-search-action-cell">
                      <button
                        type="button"
                        className="sm-search-delete-btn"
                        onClick={() => handleRequestDelete(item)}
                        aria-label={`Delete search for ${item.keyword}`}
                        title="Delete search record"
                      >
                        <FiTrash2 size={16} aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* ── View More Button / Status ── */}
        {!loading && hasMore && (
          <div className="sm-view-more-container">
            <button
              type="button"
              onClick={handleViewMore}
              disabled={loadingMore}
              className="sm-view-more-btn"
            >
              {loadingMore ? (
                <>
                  <FiRefreshCw size={15} className="spin" />
                  <span>Loading more records...</span>
                </>
              ) : (
                <>
                  <FiChevronDown size={16} />
                  <span>View More Searches ({data.length} of {total})</span>
                </>
              )}
            </button>
          </div>
        )}
        {!loading && !hasMore && data.length > 0 && (
          <div className="sm-view-more-footer">
            <span>Showing all {data.length} recorded searches</span>
          </div>
        )}
      </div>

      {/* ── User Profile Popup Modal ── */}
      {activeUserModal && (
        <div className="sm-modal-backdrop" onClick={handleCloseUserModal}>
          <div className="sm-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="sm-modal-header">
              <div className="sm-modal-title-wrap">
                <div className="sm-modal-icon-badge">
                  <FiUser size={18} />
                </div>
                <h3>User Information</h3>
              </div>
              <button
                type="button"
                onClick={handleCloseUserModal}
                className="sm-modal-close-btn"
                title="Close popup"
              >
                <FiX size={18} />
              </button>
            </div>

            <div className="sm-modal-body">
              {modalLoading ? (
                <div className="sm-modal-loading">
                  <FiRefreshCw size={24} className="spin" />
                  <span>Loading user details...</span>
                </div>
              ) : modalError ? (
                <div className="sm-modal-error">
                  <p>{modalError}</p>
                  {activeUserModal.usn && (
                    <p style={{ fontSize: "0.82rem", color: "#64748b" }}>
                      USN: <code>{activeUserModal.usn}</code>
                    </p>
                  )}
                </div>
              ) : modalUserData ? (
                <div className="sm-user-profile-details">
                  <div className="sm-user-avatar-section">
                    {modalUserData.profileimg ? (
                      <img
                        src={modalUserData.profileimg}
                        alt={modalUserData.name}
                        className="sm-user-avatar-img"
                      />
                    ) : (
                      <div className="sm-user-avatar-fallback">
                        {(modalUserData.name || "U")[0].toUpperCase()}
                      </div>
                    )}
                    <div className="sm-user-main-info">
                      <h4 className="sm-user-name">{modalUserData.name}</h4>
                      <span className="sm-user-role-tag">{modalUserData.role}</span>
                    </div>
                  </div>

                  <div className="sm-user-info-grid">
                    <div className="sm-user-info-row">
                      <span className="sm-user-info-label">
                        <FiHash size={14} /> USN
                      </span>
                      <strong className="sm-user-info-val sm-user-usn-highlight">
                        {modalUserData.usn || "N/A"}
                      </strong>
                    </div>

                    <div className="sm-user-info-row">
                      <span className="sm-user-info-label">
                        <FiMail size={14} /> Email
                      </span>
                      <span className="sm-user-info-val">
                        {modalUserData.email || "No email available"}
                      </span>
                    </div>
                  </div>

                  <div className="sm-modal-actions">
                    {modalUserData.usn && (
                      <Link
                        href={`/admin/user/${encodeURIComponent(modalUserData.usn)}`}
                        className="sm-btn sm-btn-primary sm-modal-btn"
                      >
                        <FiShield size={16} />
                        <span>Admin Profile</span>
                      </Link>
                    )}

                    {modalUserData.usn && (
                      <Link
                        href={`/users/${encodeURIComponent(modalUserData.usn)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="sm-btn sm-btn-secondary sm-modal-btn"
                      >
                        <FiExternalLink size={16} />
                        <span>Public Profile</span>
                      </Link>
                    )}
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      )}

      <AdminModal
        isOpen={deleteModal.isOpen}
        onClose={() => !deleteModal.loading && setDeleteModal({ isOpen: false, record: null, loading: false })}
        onConfirm={handleConfirmDelete}
        title="Delete search record?"
        message={deleteModal.record ? `This will permanently delete the search “${deleteModal.record.keyword}” from the search history.` : "This search record will be permanently deleted."}
        confirmText="Delete search"
        cancelText="Keep record"
        variant="danger"
        loading={deleteModal.loading}
      />
      <AdminToast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
