"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { FiActivity, FiArrowUpRight, FiCheck, FiChevronDown, FiRefreshCw, FiSearch, FiX } from "react-icons/fi";
import { authFetch } from "@/lib/clientAuth";
import { getLearnixDateId } from "@/lib/pageVisits";
import "./styles/AdminRouteVisitTrends.css";

const SERIES_COLORS = ["#0b74ff", "#e5a900", "#8b5cf6", "#10a37f", "#f97316"];
const RANDOM_ROUTE_COUNT = 5;

function shiftDate(dateId, amount) {
  const date = new Date(`${dateId}T12:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

function chooseRandomRoutes(routes) {
  const shuffled = [...routes];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled.slice(0, RANDOM_ROUTE_COUNT);
}

export default function AdminRouteVisitTrends() {
  const today = useMemo(() => getLearnixDateId(), []);
  const [rangeMode, setRangeMode] = useState("30");
  const [customStart, setCustomStart] = useState(() => shiftDate(today, -29));
  const [customEnd, setCustomEnd] = useState(today);
  const [daysInput, setDaysInput] = useState("14");
  const [rangeData, setRangeData] = useState(null);
  const [selectedRoutes, setSelectedRoutes] = useState([]);
  const [autoRandom, setAutoRandom] = useState(true);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [routeSearch, setRouteSearch] = useState("");
  const [routesOpen, setRoutesOpen] = useState(false);
  const routePickerRef = useRef(null);
  const autoRandomRef = useRef(true);

  const period = useMemo(() => {
    if (rangeMode === "custom") return { startDate: customStart, endDate: customEnd };
    const count = rangeMode === "days" ? Math.max(1, Math.min(365, Number(daysInput) || 1)) : Number(rangeMode);
    return { startDate: shiftDate(today, -(count - 1)), endDate: today };
  }, [rangeMode, customStart, customEnd, daysInput, today]);

  useEffect(() => {
    let active = true;
    const rangeParams = new window.URLSearchParams({ startDate: period.startDate, endDate: period.endDate });
    const rangeRequest = authFetch(`/api/admin/page-visits?${rangeParams.toString()}`, { cache: "no-store" });
    rangeRequest
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        if (!response.ok || !data.success) throw new Error(data.error || "Could not load route visit trends.");
        if (!active) return;

        const availableRoutes = data.routes || [];
        setRangeData(data);
        setSelectedRoutes((current) => autoRandomRef.current
          ? chooseRandomRoutes(availableRoutes)
          : current.filter((route) => availableRoutes.includes(route)));
      })
      .catch((loadError) => { if (active) setError(loadError.message || "Could not load route visit trends."); })
      .finally(() => { if (active) { setLoading(false); setRefreshing(false); } });
    return () => { active = false; };
  }, [period.startDate, period.endDate, refreshVersion]);

  const rangeLabel = rangeMode === "custom"
    ? "CUSTOM DATE RANGE"
    : `LAST ${rangeMode === "days" ? Math.max(1, Math.min(365, Number(daysInput) || 1)) : Number(rangeMode)} DAYS`;
  const updateRange = (update) => {
    setLoading(true);
    setError("");
    update();
  };

  const availableRoutes = rangeData?.routes || [];
  const visibleRoutes = availableRoutes.filter((route) => route.toLowerCase().includes(routeSearch.trim().toLowerCase()));
  const chartRoutes = selectedRoutes.map((pageurl, index) => ({ pageurl, dataKey: `route_${index}`, color: SERIES_COLORS[index % SERIES_COLORS.length] }));
  const chartData = (rangeData?.days || []).map((day) => {
    const counts = new Map((day.visits || []).map((visit) => [visit.pageurl, Math.max(0, Number(visit.count) || 0)]));
    return {
      date: day.date,
      label: new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", timeZone: "UTC" }).format(new Date(`${day.date}T12:00:00Z`)),
      ...Object.fromEntries(chartRoutes.map((route) => [route.dataKey, counts.get(route.pageurl) || 0])),
    };
  });

  useEffect(() => {
    if (!routesOpen) return undefined;
    const closeOutside = (event) => { if (!routePickerRef.current?.contains(event.target)) setRoutesOpen(false); };
    const closeEscape = (event) => { if (event.key === "Escape") setRoutesOpen(false); };
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeEscape);
    };
  }, [routesOpen]);

  const setRandomSelection = (enabled) => {
    autoRandomRef.current = enabled;
    setAutoRandom(enabled);
    if (enabled && availableRoutes.length) setSelectedRoutes(chooseRandomRoutes(availableRoutes));
  };

  const toggleRoute = (route) => {
    autoRandomRef.current = false;
    setAutoRandom(false);
    setSelectedRoutes((current) => current.includes(route) ? current.filter((item) => item !== route) : [...current, route]);
  };

  const refreshTrends = () => {
    setRefreshing(true);
    setLoading(true);
    setError("");
    setRefreshVersion((version) => version + 1);
  };

  return (
    <section className="artv-card" aria-labelledby="artv-title">
      <header className="artv-header">
        <div className="artv-title-wrap">
          <span className="artv-icon"><FiActivity size={19} /></span>
          <div><p className="artv-eyebrow">{rangeLabel}</p><h2 id="artv-title">Route visit trends</h2></div>
        </div>
        <div className="artv-header-actions"><button type="button" className="artv-refresh-button" onClick={refreshTrends} disabled={loading || refreshing} aria-label="Refresh route visit trends" title="Refresh"><FiRefreshCw size={15} className={refreshing ? "artv-spin" : ""} /></button><Link className="artv-details-link" href="/admin/page-visits">View full details <FiArrowUpRight size={16} /></Link></div>
      </header>

      <div className="artv-range-presets" role="group" aria-label="Visit chart date range">
        {[["7", "7 days"], ["30", "30 days"], ["90", "90 days"], ["days", "N days"], ["custom", "Date range"]].map(([value, label]) => (
          <button key={value} type="button" className={rangeMode === value ? "is-selected" : ""} aria-pressed={rangeMode === value} onClick={() => updateRange(() => setRangeMode(value))}>{label}</button>
        ))}
      </div>
      {rangeMode === "custom" ? (
        <div className="artv-custom-range">
          <label>From <input type="date" value={customStart} max={customEnd || today} onChange={(event) => updateRange(() => setCustomStart(event.target.value))} /></label>
          <label>To <input type="date" value={customEnd} min={customStart} max={today} onChange={(event) => updateRange(() => setCustomEnd(event.target.value))} /></label>
        </div>
      ) : rangeMode === "days" ? (
        <label className="artv-days-field">Last <input type="number" min="1" max="365" value={daysInput} onChange={(event) => updateRange(() => setDaysInput(event.target.value))} /> days</label>
      ) : (
        <p className="artv-period-label">{period.startDate} – {period.endDate}</p>
      )}

      <div className="artv-route-controls">
        <label className="artv-random-toggle"><input type="checkbox" checked={autoRandom} onChange={(event) => setRandomSelection(event.target.checked)} /><span className="artv-switch" aria-hidden="true" /><span>Auto-select {RANDOM_ROUTE_COUNT} random routes</span></label>
        <div className="artv-route-picker" ref={routePickerRef}>
          <button type="button" className="artv-route-trigger" aria-haspopup="listbox" aria-expanded={routesOpen} onClick={() => setRoutesOpen((open) => !open)} disabled={autoRandom || loading || availableRoutes.length === 0} title={autoRandom ? "Turn off auto-select to choose routes" : undefined}>
            <FiActivity size={15} /><span>{selectedRoutes.length ? `${selectedRoutes.length} route${selectedRoutes.length === 1 ? "" : "s"} selected` : "Select routes"}</span><FiChevronDown size={15} className={routesOpen ? "is-open" : ""} />
          </button>
          {routesOpen && <div className="artv-route-menu" role="listbox" aria-label="Select routes to graph" aria-multiselectable="true">
            <div className="artv-route-search"><FiSearch size={14} /><input value={routeSearch} onChange={(event) => setRouteSearch(event.target.value)} placeholder="Search routes…" aria-label="Search available routes" autoFocus />{routeSearch && <button type="button" onClick={() => setRouteSearch("")} aria-label="Clear route search"><FiX size={14} /></button>}</div>
            <div className="artv-route-menu-actions"><button type="button" onClick={() => { autoRandomRef.current = false; setAutoRandom(false); setSelectedRoutes((current) => [...new Set([...current, ...visibleRoutes])]); }}>Select visible</button><button type="button" onClick={() => { autoRandomRef.current = false; setAutoRandom(false); setSelectedRoutes([]); }}>Clear</button></div>
            <div className="artv-route-options">{visibleRoutes.length ? visibleRoutes.map((route) => {
              const selected = selectedRoutes.includes(route);
              return <button type="button" role="option" aria-selected={selected} className={`artv-route-option${selected ? " is-selected" : ""}`} key={route} onClick={() => toggleRoute(route)}><span className="artv-route-checkbox">{selected && <FiCheck size={13} />}</span><code title={route}>{route}</code></button>;
            }) : <p className="artv-route-empty">No routes match this search.</p>}</div>
          </div>}
        </div>
      </div>

      {loading ? <div className="artv-state">Loading route trends…</div> : error ? <div className="artv-state is-error" role="alert">{error}</div> : availableRoutes.length === 0 ? <div className="artv-state">No routes have recorded visits in this date range.</div> : selectedRoutes.length === 0 ? <div className="artv-state">Choose one or more routes to graph their visits.</div> : (
        <div className="artv-chart" role="img" aria-label={`Daily visit trends for ${selectedRoutes.length} selected routes over ${rangeLabel.toLowerCase()}`}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 12, right: 18, left: -15, bottom: 0 }}>
              <CartesianGrid stroke="#e8edf5" strokeDasharray="4 5" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: "#718096", fontSize: 10 }} tickLine={false} axisLine={false} minTickGap={25} />
              <YAxis allowDecimals={false} width={38} tick={{ fill: "#718096", fontSize: 10 }} tickLine={false} axisLine={false} />
              <Tooltip
                contentStyle={{ border: "1px solid #e2e8f0", borderRadius: 13, boxShadow: "0 10px 28px rgba(15,23,42,.12)", fontSize: 12 }}
                labelStyle={{ color: "#111827", fontWeight: 700, marginBottom: 5 }}
                formatter={(value, name) => [Number(value).toLocaleString("en-IN"), name]}
              />
              <Legend wrapperStyle={{ paddingTop: 10, fontSize: 11 }} iconType="circle" iconSize={8} formatter={(value) => <span title={value}>{value.length > 34 ? `${value.slice(0, 31)}…` : value}</span>} />
              {chartRoutes.map((route) => <Line key={route.pageurl} type="monotone" dataKey={route.dataKey} name={route.pageurl} stroke={route.color} strokeWidth={2.4} dot={false} activeDot={{ r: 4, strokeWidth: 0 }} connectNulls />)}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
