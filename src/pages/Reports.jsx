import React, { useEffect, useMemo, useState } from "react";
import Layout from "../components/Layout";
import axios from "axios";
import dayjs from "dayjs";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

import {
  ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, Tooltip, Legend,
  LineChart, Line,
  PieChart, Pie, Cell,
  RadialBarChart, RadialBar
} from "recharts";

import jsPDF from "jspdf";
import "jspdf-autotable";
import * as XLSX from "xlsx";
import { saveAs } from "file-saver";

const COLORS = ["#2563eb", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#14b8a6"];

const startDefault = dayjs().subtract(6, "day").format("YYYY-MM-DD");
const endDefault = dayjs().format("YYYY-MM-DD");

export default function Reports() {
  const auth = { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } };

  const [start, setStart] = useState(startDefault);
  const [end, setEnd] = useState(endDefault);
  const [loading, setLoading] = useState(true);

  const [data, setData] = useState({
    range: { start: startDefault, end: endDefault, days: [] },
    dutyUsageByDay: [],
    overlapByDay: [],
    conflictSummary: { breakdown: {}, newLast24h: 0 },
    fleet: { daily: [], averageUtilizationPct: 0, comparePctVsPrev: 0 },
    kpis: { dutyPctVsPrev: 0, overlapPctChange: 0 }
  });

  async function load() {
    try {
      setLoading(true);
      const { data } = await axios.get(`/api/reports/summary?start=${encodeURIComponent(start)}&end=${encodeURIComponent(end)}`, auth);
      setData(data);
    } catch (e) {
      toast.error(e.response?.data?.error || "Failed to load reports");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []); // initial

  const dutyChartData = useMemo(() => data.dutyUsageByDay || [], [data]);
  const overlapChartData = useMemo(() => data.overlapByDay || [], [data]);
  const fleetChartData = useMemo(() => data.fleet?.daily || [], [data]);
  const conflictPieData = useMemo(() => {
    const br = data.conflictSummary?.breakdown || {};
    return Object.keys(br).map((k, i) => ({ name: k, value: br[k], fill: COLORS[i % COLORS.length] }));
  }, [data]);

  const avgUtil = Math.round(data.fleet?.averageUtilizationPct || 0);

  function exportExcel() {
    try {
      const wb = XLSX.utils.book_new();

      if (dutyChartData.length) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(dutyChartData), "DutyUsageByDay");
      if (overlapChartData.length) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(overlapChartData), "OverlapByDay");
      if (fleetChartData.length) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(fleetChartData), "FleetUtilDaily");

      const conflicts = conflictPieData.map(r => ({ Category: r.name, Count: r.value }));
      if (conflicts.length) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(conflicts), "Conflicts");

      const wbout = XLSX.write(wb, { bookType: "xlsx", type: "array" });
      saveAs(new Blob([wbout], { type: "application/octet-stream" }), `DTC_Reports_${start}_to_${end}.xlsx`);
    } catch {
      toast.error("Excel export failed");
    }
  }

  function exportPDF() {
    try {
      const doc = new jsPDF({ unit: "pt", format: "a4" });
      doc.setFontSize(14);
      doc.text(`DTC Reports (${start} → ${end})`, 40, 40);

      doc.setFontSize(11);
      doc.text(`Duty usage vs. prev: ${Math.round((data.kpis?.dutyPctVsPrev || 0) * 100) / 100}%`, 40, 60);
      doc.text(`Overlap change: ${Math.round((data.kpis?.overlapPctChange || 0) * 100) / 100}%`, 40, 76);
      doc.text(`Avg fleet utilization: ${avgUtil}%`, 40, 92);

      doc.autoTable({
        head: [["Date", "Duty Hours", "Available Hours"]],
        body: dutyChartData.map(r => [r.date, r.dutyHours.toFixed(2), r.availableHours.toFixed(2)]),
        startY: 110, theme: "striped", styles: { fontSize: 9 }
      });

      doc.addPage();
      doc.text("Overlap Incidents by Day", 40, 40);
      doc.autoTable({
        head: [["Date", "Overlap Count"]],
        body: overlapChartData.map(r => [r.date, r.count]),
        startY: 60, theme: "striped", styles: { fontSize: 9 }
      });

      doc.text("Fleet Utilization (Daily)", 40, (doc.lastAutoTable?.finalY || 100) + 30);
      doc.autoTable({
        head: [["Date", "Used Buses", "Total Operational", "Utilization %"]],
        body: fleetChartData.map(r => [r.date, r.used, r.total, Math.round(r.utilizationPct)]),
        startY: (doc.lastAutoTable?.finalY || 100) + 46,
        theme: "striped", styles: { fontSize: 9 }
      });

      doc.addPage();
      doc.text("Conflict Summary", 40, 40);
      const conflicts = conflictPieData.map(r => [r.name, r.value]);
      doc.autoTable({
        head: [["Category", "Count"]],
        body: conflicts,
        startY: 60, theme: "striped", styles: { fontSize: 9 }
      });

      doc.save(`DTC_Reports_${start}_to_${end}.pdf`);
    } catch {
      toast.error("PDF export failed");
    }
  }

  const styles = uiStyles();

  return (
    <Layout>
      <ToastContainer position="top-right" autoClose={2000} />
      <div style={styles.wrap}>
        {/* Topbar space */}
        <div style={styles.headerBar}>
          <input placeholder="Search..." style={styles.search} />
          <div>
            <button style={styles.btnGhost} onClick={exportPDF}>Export PDF</button>
            <button style={styles.btnGhost} onClick={exportExcel}>Export Excel</button>
          </div>
        </div>

        <h2 style={{ margin: "16px 0 12px" }}>Reports</h2>

        {/* Filters */}
        <div style={styles.filters}>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <input type="date" value={start} onChange={e => setStart(e.target.value)} style={styles.input} />
            <input type="date" value={end} onChange={e => setEnd(e.target.value)} style={styles.input} />
          </div>
          <button style={styles.btnPrimary} onClick={load} disabled={loading}>
            {loading ? "Loading..." : "Apply Filters"}
          </button>
        </div>

        {/* Cards grid */}
        <div style={styles.grid}>
          {/* Duty Usage */}
          <section style={styles.card}>
            <div style={styles.cardTitle}>DUTY USAGE OVERVIEW</div>
            <div style={styles.chartBox}>
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={dutyChartData}>
                  <XAxis dataKey="date" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="availableHours" name="Available Hours" fill="#e5e7eb" />
                  <Bar dataKey="dutyHours" name="Duty Hours" fill="#2563eb" />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div style={{ fontSize: 12, color: "#16a34a", marginTop: 6 }}>
              ↑ {Math.round((data.kpis?.dutyPctVsPrev || 0) * 100) / 100}% compared to previous period
            </div>
          </section>

          {/* Overlaps */}
          <section style={styles.card}>
            <div style={styles.cardTitle}>BUS & CREW OVERLAP</div>
            <div style={styles.chartBox}>
              <ResponsiveContainer width="100%" height={180}>
                <LineChart data={overlapChartData}>
                  <XAxis dataKey="date" />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="count" name="Overlaps" stroke="#ef4444" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div style={{ fontSize: 12, color: "#ef4444", marginTop: 6 }}>
              {data.kpis?.overlapPctChange >= 0 ? "↑" : "↓"} {Math.abs(Math.round((data.kpis?.overlapPctChange || 0) * 100) / 100)}% change vs previous period
            </div>
          </section>

          {/* Conflicts */}
          <section style={styles.card}>
            <div style={styles.cardTitle}>CONFLICT LOG SUMMARY</div>
            <div style={styles.chartBox}>
              <ResponsiveContainer width="100%" height={180}>
                <PieChart>
                  <Pie data={conflictPieData} dataKey="value" cx="50%" cy="50%" outerRadius={70} label>
                    {conflictPieData.map((entry, i) => (
                      <Cell key={i} fill={entry.fill} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div style={{ fontSize: 12, color: "#6b7280", marginTop: 6 }}>
              {data.conflictSummary?.newLast24h || 0} new conflicts in the last 24 hours
            </div>
          </section>

          {/* Fleet Utilization */}
          <section style={styles.card}>
            <div style={styles.cardTitle}>BUS FLEET UTILIZATION</div>
            <div style={styles.chartBoxCenter}>
              <ResponsiveContainer width="100%" height={180}>
                <RadialBarChart
                  innerRadius="60%"
                  outerRadius="100%"
                  data={[{ name: "Utilization", value: avgUtil }]}
                  startAngle={90}
                  endAngle={-270}
                >
                  <RadialBar minAngle={15} background dataKey="value" cornerRadius={10} fill="#10b981" />
                </RadialBarChart>
              </ResponsiveContainer>
              <div style={{ position: "absolute", textAlign: "center" }}>
                <div style={{ fontSize: 28, fontWeight: 800 }}>{avgUtil}%</div>
                <div style={{ fontSize: 12, color: "#6b7280" }}>Avg Daily Utilization</div>
              </div>
            </div>
            <div style={{ fontSize: 12, color: "#16a34a", marginTop: 6 }}>
              {data.fleet?.comparePctVsPrev >= 0 ? "↑" : "↓"} {Math.abs(Math.round((data.fleet?.comparePctVsPrev || 0) * 100) / 100)}% vs previous period
            </div>
          </section>
        </div>
      </div>
    </Layout>
  );
}

function uiStyles() {
  return {
    wrap: { padding: "24px 28px" },
    headerBar: {
      background: "#fff",
      border: "1px solid #eee",
      borderRadius: 12,
      padding: 12,
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 14
    },
    search: {
      width: 280,
      border: "1px solid #f1f5f9",
      background: "#f8fafc",
      borderRadius: 10,
      padding: "10px 12px",
      outline: "none"
    },
    filters: {
      display: "flex",
      alignItems: "center",
      gap: 12,
      margin: "8px 0 16px"
    },
    input: {
      border: "1px solid #e5e7eb",
      background: "#fff",
      padding: "10px 12px",
      borderRadius: 10,
      outline: "none"
    },
    btnPrimary: {
      background: "#2563eb",
      color: "#fff",
      border: "none",
      borderRadius: 10,
      padding: "10px 16px",
      fontWeight: 700,
      cursor: "pointer"
    },
    btnGhost: {
      background: "#fff",
      color: "#111",
      border: "1px solid #e5e7eb",
      borderRadius: 10,
      padding: "8px 12px",
      fontWeight: 700,
      cursor: "pointer",
      marginLeft: 8
    },
    grid: {
      display: "grid",
      gridTemplateColumns: "1fr 1fr",
      gap: 18,
      alignItems: "stretch"
    },
    card: {
      background: "#fbfbfd",
      border: "1px solid #eee",
      borderRadius: 14,
      padding: 16,
      boxShadow: "0 1px 4px rgba(0,0,0,0.04)"
    },
    cardTitle: {
      fontSize: 12,
      fontWeight: 800,
      color: "#9aa1ab",
      letterSpacing: "0.08em",
      textTransform: "uppercase",
      marginBottom: 10
    },
    chartBox: { width: "100%", height: 200 },
    chartBoxCenter: {
      position: "relative",
      width: "100%",
      height: 200,
      display: "flex",
      justifyContent: "center",
      alignItems: "center"
    }
  };
}