"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { FiActivity, FiArrowUpRight } from "react-icons/fi";
import { authFetch } from "@/lib/clientAuth";
import { getLearnixDateId } from "@/lib/pageVisits";
import "./styles/AdminRouteVisitTrends.css";

const SERIES_COLORS = ["#0b74ff", "#e5a900", "#8b5cf6", "#10a37f", "#f97316"];

function shiftDate(dateId, amount) {
  const date = new Date(`${dateId}T12:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

export default function AdminRouteVisitTrends() {
  const today = useMemo(() => getLearnixDateId(), []);
  const startDate = useMemo(() => shiftDate(today, -29), [today]);
  const [routes, setRoutes] = useState([]);
  const [chartData, setChartData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    authFetch(`/api/admin/page-visits?startDate=${startDate}&endDate=${today}`, { cache: "no-store" })
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        if (!response.ok || !data.success) throw new Error(data.error || "Could not load route visit trends.");
        if (!active) return;

        const todaysVisits = data.days?.find((day) => day.date === today)?.visits || [];
        const topRoutes = todaysVisits
          .map((visit) => ({ pageurl: visit.pageurl, todayCount: Math.max(0, Number(visit.count) || 0) }))
          .filter((visit) => visit.pageurl && visit.todayCount > 0)
          .sort((a, b) => b.todayCount - a.todayCount || a.pageurl.localeCompare(b.pageurl))
          .slice(0, 5)
          .map((visit, index) => ({ ...visit, dataKey: `route_${index}`, color: SERIES_COLORS[index] }));

        const trend = (data.days || []).map((day) => {
          const counts = new Map((day.visits || []).map((visit) => [visit.pageurl, Math.max(0, Number(visit.count) || 0)]));
          return {
            date: day.date,
            label: new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", timeZone: "UTC" }).format(new Date(`${day.date}T12:00:00Z`)),
            ...Object.fromEntries(topRoutes.map((route) => [route.dataKey, counts.get(route.pageurl) || 0])),
          };
        });

        setRoutes(topRoutes);
        setChartData(trend);
      })
      .catch((loadError) => { if (active) setError(loadError.message || "Could not load route visit trends."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [startDate, today]);

  return (
    <section className="artv-card" aria-labelledby="artv-title">
      <header className="artv-header">
        <div className="artv-title-wrap">
          <span className="artv-icon"><FiActivity size={19} /></span>
          <div><p className="artv-eyebrow">LAST 30 DAYS</p><h2 id="artv-title">Route visit trends</h2></div>
        </div>
        <Link className="artv-details-link" href="/admin/page-visits">View full details <FiArrowUpRight size={16} /></Link>
      </header>

      {loading ? <div className="artv-state">Loading route trends…</div> : error ? <div className="artv-state is-error" role="alert">{error}</div> : routes.length === 0 ? <div className="artv-state">No routes have recorded visits today.</div> : (
        <div className="artv-chart" role="img" aria-label={`Daily visit trends for the ${routes.length} most visited routes today over the last 30 days`}>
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
              {routes.map((route) => <Line key={route.pageurl} type="monotone" dataKey={route.dataKey} name={route.pageurl} stroke={route.color} strokeWidth={2.4} dot={false} activeDot={{ r: 4, strokeWidth: 0 }} connectNulls />)}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
