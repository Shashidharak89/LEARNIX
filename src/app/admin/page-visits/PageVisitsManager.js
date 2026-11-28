"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { FiActivity, FiArrowLeft, FiCalendar, FiCheck, FiChevronDown, FiChevronLeft, FiChevronRight, FiRefreshCw, FiSearch, FiX } from "react-icons/fi";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { authFetch } from "@/lib/clientAuth";
import { getLearnixDateId } from "@/lib/pageVisits";
import "./PageVisitsManager.css";

function shiftDate(date, amount) {
  const next = new Date(`${date}T12:00:00.000Z`);
  next.setUTCDate(next.getUTCDate() + amount);
  return next.toISOString().slice(0, 10);
}

export default function PageVisitsManager() {
  const today = useMemo(() => getLearnixDateId(), []);
  const [date, setDate] = useState(today);
  const [record, setRecord] = useState({ visits: [], totalVisits: 0, pageCount: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [rangeMode, setRangeMode] = useState("7");
  const [customStart, setCustomStart] = useState(shiftDate(today, -6));
  const [customEnd, setCustomEnd] = useState(today);
  const [daysInput, setDaysInput] = useState("14");
  const [rangeData, setRangeData] = useState(null);
  const [rangeLoading, setRangeLoading] = useState(false);
  const [rangeError, setRangeError] = useState("");
  const [selectedRoutes, setSelectedRoutes] = useState([]);
  const [routeSearch, setRouteSearch] = useState("");
  const [routesOpen, setRoutesOpen] = useState(false);
  const [chartGenerated, setChartGenerated] = useState(false);
  const routePickerRef = useRef(null);

  const loadVisits = useCallback(async (selectedDate, quiet = false) => {
    if (quiet) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      const response = await authFetch(`/api/admin/page-visits?date=${encodeURIComponent(selectedDate)}`, { cache: "no-store" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success) throw new Error(data.error || "Could not load page visits.");
      setRecord(data);
    } catch (loadError) {
      setError(loadError.message || "Could not load page visits.");
      setRecord({ visits: [], totalVisits: 0, pageCount: 0 });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadVisits(date);
  }, [date, loadVisits]);

  const period = useMemo(() => {
    if (rangeMode === "custom") return { startDate: customStart, endDate: customEnd };
    const count = rangeMode === "days" ? Math.max(1, Math.min(365, Number(daysInput) || 1)) : Number(rangeMode);
    return { startDate: shiftDate(today, -(count - 1)), endDate: today };
  }, [rangeMode, customStart, customEnd, daysInput, today]);

  const loadRangeVisits = useCallback(async (startDate, endDate) => {
    if (!startDate || !endDate || startDate > endDate) {
      setRangeError("Choose a valid start and end date.");
      setRangeData(null);
      return;
    }
    const dayCount = (Date.parse(`${endDate}T00:00:00Z`) - Date.parse(`${startDate}T00:00:00Z`)) / 86400000 + 1;
    if (dayCount > 365) {
      setRangeError("Choose a date range of 365 days or less.");
      setRangeData(null);
      return;
    }

    setRangeLoading(true);
    setRangeError("");
    try {
      const params = new globalThis.URLSearchParams({ startDate, endDate });
      const response = await authFetch(`/api/admin/page-visits?${params.toString()}`, { cache: "no-store" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success) throw new Error(data.error || "Could not load route visit history.");
      setRangeData(data);
    } catch (loadError) {
      setRangeError(loadError.message || "Could not load route visit history.");
      setRangeData(null);
    } finally {
      setRangeLoading(false);
    }
  }, []);

  useEffect(() => {
    setChartGenerated(false);
    loadRangeVisits(period.startDate, period.endDate);
  }, [period.startDate, period.endDate, loadRangeVisits]);

  useEffect(() => {
    if (!routesOpen) return undefined;
    const handlePointerDown = (event) => {
      if (!routePickerRef.current?.contains(event.target)) setRoutesOpen(false);
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setRoutesOpen(false);
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [routesOpen]);

  const availableRoutes = rangeData?.routes || [];
  const visibleRoutes = availableRoutes.filter((route) => route.toLowerCase().includes(routeSearch.trim().toLowerCase()));
  const chartRoutes = selectedRoutes.map((pageurl, index) => ({ pageurl, dataKey: `route_${index}` }));
  const chartData = (rangeData?.days || []).map((day) => {
    const counts = Object.fromEntries(day.visits.map((visit) => [visit.pageurl, Number(visit.count) || 0]));
    const point = { date: day.date, label: new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", timeZone: "UTC" }).format(new Date(`${day.date}T12:00:00Z`)) };
    chartRoutes.forEach(({ pageurl, dataKey }) => { point[dataKey] = counts[pageurl] || 0; });
    return point;
  });

  const toggleRoute = (pageurl) => {
    setSelectedRoutes((current) => current.includes(pageurl) ? current.filter((route) => route !== pageurl) : [...current, pageurl]);
    setChartGenerated(false);
  };

  return (
    <main className="pvm-page">
      <Link href="/admin" className="pvm-back-link"><FiArrowLeft size={16} /> Back to Admin Dashboard</Link>

      <header className="pvm-header-card">
        <div className="pvm-heading">
          <span className="pvm-heading-icon"><FiActivity size={21} /></span>
          <div>
            <p className="pvm-eyebrow">ADMIN ANALYTICS</p>
            <h1>Page Visits</h1>
            <p className="pvm-subtitle">Daily page traffic across Learnix. Dynamic pages are grouped by route.</p>
          </div>
        </div>
        <div className="pvm-date-controls">
          <button
            type="button"
            className="pvm-icon-button"
            onClick={() => setDate((current) => shiftDate(current, -1))}
            aria-label="Previous day"
            title="Previous day"
          ><FiChevronLeft size={18} /></button>
          <label className="pvm-date-input-wrap">
            <FiCalendar size={16} aria-hidden="true" />
            <input type="date" value={date} max={today} onChange={(event) => event.target.value && setDate(event.target.value)} aria-label="Select visit date" />
          </label>
          <button
            type="button"
            className="pvm-icon-button"
            onClick={() => setDate((current) => shiftDate(current, 1))}
            disabled={date >= today}
            aria-label="Next day"
            title="Next day"
          ><FiChevronRight size={18} /></button>
          <button
            type="button"
            className="pvm-icon-button pvm-refresh-button"
            onClick={() => loadVisits(date, true)}
            disabled={loading || refreshing}
            aria-label="Refresh page visits"
            title="Refresh"
          ><FiRefreshCw size={16} className={refreshing ? "pvm-spin" : ""} /></button>
        </div>
      </header>

      {error && <div className="pvm-error" role="alert">{error}</div>}

      <section className="pvm-stats" aria-label="Visit summary">
        <article className="pvm-stat-card">
          <span className="pvm-stat-label">Total page visits</span>
          <strong>{loading ? "—" : record.totalVisits.toLocaleString("en-IN")}</strong>
          <span className="pvm-stat-note">For {date}</span>
        </article>
        <article className="pvm-stat-card pvm-stat-card--blue">
          <span className="pvm-stat-label">Routes visited</span>
          <strong>{loading ? "—" : record.pageCount.toLocaleString("en-IN")}</strong>
          <span className="pvm-stat-note">Unique normalized routes</span>
        </article>
      </section>

      <section className="pvm-chart-card" aria-labelledby="pvm-chart-title">
        <div className="pvm-chart-heading">
          <div>
            <h2 id="pvm-chart-title">Route visit trends</h2>
            <p>Select one or more routes and a time period to compare daily visits.</p>
          </div>
        </div>

        <div className="pvm-range-presets" role="group" aria-label="Visit chart date range">
          {[ ["7", "7 days"], ["30", "30 days"], ["90", "90 days"], ["days", "N days"], ["custom", "Date range"] ].map(([value, label]) => (
            <button key={value} type="button" className={rangeMode === value ? "is-selected" : ""} onClick={() => setRangeMode(value)}>{label}</button>
          ))}
        </div>

        <div className="pvm-chart-controls">
          {rangeMode === "custom" ? (
            <div className="pvm-custom-range">
              <label>From <input type="date" value={customStart} max={customEnd || today} onChange={(event) => setCustomStart(event.target.value)} /></label>
              <label>To <input type="date" value={customEnd} min={customStart} max={today} onChange={(event) => setCustomEnd(event.target.value)} /></label>
            </div>
          ) : rangeMode === "days" ? (
            <label className="pvm-days-field">Last <input type="number" min="1" max="365" value={daysInput} onChange={(event) => setDaysInput(event.target.value)} /> days</label>
          ) : (
            <span className="pvm-period-label">{period.startDate} – {period.endDate}</span>
          )}

          <div className="pvm-route-picker" ref={routePickerRef}>
            <button
              type="button"
              className="pvm-route-trigger"
              aria-haspopup="listbox"
              aria-expanded={routesOpen}
              onClick={() => setRoutesOpen((open) => !open)}
              disabled={rangeLoading || availableRoutes.length === 0}
            >
              <FiActivity size={16} />
              <span>{selectedRoutes.length ? `${selectedRoutes.length} route${selectedRoutes.length === 1 ? "" : "s"} selected` : "Select routes"}</span>
              <FiChevronDown size={15} className={routesOpen ? "is-open" : ""} />
            </button>
            {routesOpen && (
              <div className="pvm-route-menu" role="listbox" aria-label="Select routes to chart" aria-multiselectable="true">
                <div className="pvm-route-search">
                  <FiSearch size={15} aria-hidden="true" />
                  <input value={routeSearch} onChange={(event) => setRouteSearch(event.target.value)} placeholder="Search routes..." aria-label="Search available routes" autoFocus />
                  {routeSearch && <button type="button" onClick={() => setRouteSearch("")} aria-label="Clear route search"><FiX size={14} /></button>}
                </div>
                <div className="pvm-route-menu-actions">
                  <button type="button" onClick={() => { setSelectedRoutes((current) => [...new Set([...current, ...visibleRoutes])]); setChartGenerated(false); }}>Select visible</button>
                  <button type="button" onClick={() => { setSelectedRoutes([]); setChartGenerated(false); }}>Clear</button>
                </div>
                <div className="pvm-route-options">
                  {rangeLoading ? <span className="pvm-route-hint">Loading routes…</span> : visibleRoutes.length ? visibleRoutes.map((route) => {
                    const checked = selectedRoutes.includes(route);
                    return (
                      <button type="button" role="option" aria-selected={checked} key={route} className={`pvm-route-option${checked ? " is-selected" : ""}`} onClick={() => toggleRoute(route)}>
                        <span className="pvm-route-checkbox">{checked && <FiCheck size={13} />}</span>
                        <code>{route}</code>
                      </button>
                    );
                  }) : <span className="pvm-route-hint">{availableRoutes.length ? "No matching routes." : "No routes found for this period."}</span>}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            className="pvm-generate-button"
            onClick={() => setChartGenerated(true)}
            disabled={rangeLoading || selectedRoutes.length === 0}
          >
            {rangeLoading ? <><FiRefreshCw size={15} className="pvm-spin" /> Loading data…</> : "Generate graph"}
          </button>
        </div>

        {rangeError && <div className="pvm-error" role="alert">{rangeError}</div>}
        {chartGenerated && selectedRoutes.length > 0 && chartData.length > 0 ? (
          <div className="pvm-chart-wrap">
            <ResponsiveContainer width="100%" height={350}>
              <LineChart data={chartData} margin={{ top: 12, right: 18, left: 0, bottom: 8 }}>
                <CartesianGrid stroke="#e8eef5" strokeDasharray="4 4" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: "#64748b", fontSize: 12 }} tickLine={false} axisLine={{ stroke: "#cbd5e1" }} minTickGap={18} />
                <YAxis allowDecimals={false} width={42} tick={{ fill: "#64748b", fontSize: 12 }} tickLine={false} axisLine={false} />
                <Tooltip labelFormatter={(_, payload) => payload?.[0]?.payload?.date || ""} contentStyle={{ border: "1px solid #e2e8f0", borderRadius: 14, boxShadow: "0 12px 30px rgba(15,23,42,.1)" }} />
                <Legend wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />
                {chartRoutes.map(({ pageurl, dataKey }, index) => (
                  <Line key={pageurl} type="monotone" dataKey={dataKey} name={pageurl} stroke={["#0284c7", "#f59e0b", "#16a34a", "#8b5cf6", "#ef4444", "#0d9488", "#ec4899", "#64748b"][index % 8]} strokeWidth={2.5} dot={false} activeDot={{ r: 5, strokeWidth: 0 }} />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : chartGenerated ? (
          <div className="pvm-chart-empty">No visit data is available for the selected routes and dates.</div>
        ) : (
          <div className="pvm-chart-prompt"><FiActivity size={22} /><span>Choose routes and generate a graph to see daily visit trends.</span></div>
        )}
      </section>

      <section className="pvm-table-card" aria-labelledby="pvm-table-title">
        <div className="pvm-table-heading">
          <div>
            <h2 id="pvm-table-title">Visits by page</h2>
            <p>Dynamic routes are grouped under their route template.</p>
          </div>
          <span className="pvm-count-pill">{loading ? "Loading…" : `${record.pageCount} pages`}</span>
        </div>
        <div className="pvm-table-scroll">
          <table className="pvm-table">
            <thead><tr><th>Page URL</th><th>Visits</th></tr></thead>
            <tbody>
              {loading ? (
                Array.from({ length: 5 }, (_, index) => <tr key={index}><td><span className="pvm-skeleton" /></td><td><span className="pvm-skeleton pvm-skeleton-count" /></td></tr>)
              ) : record.visits.length ? (
                record.visits.map((visit) => (
                  <tr key={visit.pageurl}>
                    <td><code>{visit.pageurl}</code></td>
                    <td><strong className="pvm-visits-count">{Number(visit.count || 0).toLocaleString("en-IN")}</strong></td>
                  </tr>
                ))
              ) : (
                <tr><td colSpan={2}><div className="pvm-empty"><FiActivity size={25} /><strong>No visits recorded for this day</strong><span>Page views will appear here as users browse Learnix.</span></div></td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
