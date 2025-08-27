import React, { useEffect, useState } from "react";
import Layout from "../components/Layout";
import axios from "axios";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

export default function AdminSettings() {
  const auth = { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } };

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    maxShiftHours: 8,
    minRestHours: 12,
    timeFormat: "24h",                 // '24h' | '12h'
    routeColorLogic: "",               // free text
    defaultLanguage: "English",
    notificationPreferences: ""        // comma-separated, e.g. "Email,SMS"
  });

  async function loadSettings() {
    try {
      setLoading(true);
      // Try your existing route first; adjust if your route differs
      const { data } = await axios.get("/api/settings", auth);
      const s = data?.data || data || {};
      setForm({
        maxShiftHours: s.maxShiftHours ?? 8,
        minRestHours: s.minRestHours ?? 12,
        timeFormat: s.timeFormat || "24h",
        routeColorLogic: s.routeColorLogic || "",
        defaultLanguage: s.defaultLanguage || "English",
        notificationPreferences: Array.isArray(s.notificationPreferences)
          ? s.notificationPreferences.join(",")
          : (s.notificationPreferences || "")
      });
    } catch (e) {
      toast.error(e.response?.data?.error || "Failed to load settings");
    } finally {
      setLoading(false);
    }
  }

  async function saveSettings() {
    try {
      setSaving(true);
      const payload = {
        ...form,
        // If backend expects array, you can split here:
        // notificationPreferences: form.notificationPreferences.split(",").map(x => x.trim()).filter(Boolean)
      };
      const { data } = await axios.put("/api/settings", payload, auth);
      toast.success("Settings saved");
      // refresh with whatever backend persisted (source of truth)
      await loadSettings();
    } catch (e) {
      toast.error(e.response?.data?.error || "Failed to save settings");
    } finally {
      setSaving(false);
    }
  }

  useEffect(() => { loadSettings(); }, []);

  const styles = uiStyles();

  return (
    <Layout>
      <ToastContainer position="top-right" autoClose={2500} />
      <div style={styles.wrap}>
        {/* Optional top searchbar space to match mock */}
        <div style={styles.headerBar}>
          <input placeholder="Search..." style={styles.search} />
          <div />
        </div>

        <h2 style={{ margin: "16px 0 18px" }}>Admin Settings</h2>

        <div style={styles.grid}>
          {/* Duty & Rest Rules */}
          <section style={styles.card}>
            <div style={styles.cardTitle}>DUTY & REST RULES</div>
            <div style={styles.group}>
              <label style={styles.label}>Maximum Duty Duration (hours)</label>
              <input
                type="number"
                min={1}
                value={form.maxShiftHours}
                onChange={e => setForm({ ...form, maxShiftHours: Number(e.target.value) })}
                style={styles.input}
              />
            </div>
            <div style={styles.group}>
              <label style={styles.label}>Required Rest Period (hours)</label>
              <input
                type="number"
                min={1}
                value={form.minRestHours}
                onChange={e => setForm({ ...form, minRestHours: Number(e.target.value) })}
                style={styles.input}
              />
            </div>
          </section>

          {/* Display & Format */}
          <section style={styles.card}>
            <div style={styles.cardTitle}>DISPLAY & FORMAT</div>
            <div style={styles.group}>
              <label style={styles.label}>Time Format</label>
              <select
                value={form.timeFormat}
                onChange={e => setForm({ ...form, timeFormat: e.target.value })}
                style={styles.select}
              >
                <option value="24h">24-hour (HH:mm)</option>
                <option value="12h">12-hour (hh:mm a)</option>
              </select>
            </div>
            <div style={styles.group}>
              <label style={styles.label}>Route Color Logic</label>
              <input
                type="text"
                placeholder="e.g., 'By Route Type', 'By Congestion'"
                value={form.routeColorLogic}
                onChange={e => setForm({ ...form, routeColorLogic: e.target.value })}
                style={styles.input}
              />
            </div>
          </section>

          {/* General System Settings */}
          <section style={styles.card}>
            <div style={styles.cardTitle}>GENERAL SYSTEM SETTINGS</div>
            <div style={styles.group}>
              <label style={styles.label}>Default Language</label>
              <select
                value={form.defaultLanguage}
                onChange={e => setForm({ ...form, defaultLanguage: e.target.value })}
                style={styles.select}
              >
                {["English", "हिन्दी (Hindi)", "தமிழ் (Tamil)", "తెలుగు (Telugu)"].map(opt => (
                  <option key={opt} value={opt}>{opt}</option>
                ))}
              </select>
            </div>
            <div style={styles.group}>
              <label style={styles.label}>Notification Preferences</label>
              <input
                type="text"
                placeholder="e.g., 'Email, SMS'"
                value={form.notificationPreferences}
                onChange={e => setForm({ ...form, notificationPreferences: e.target.value })}
                style={styles.input}
              />
            </div>
          </section>
        </div>

        <div style={styles.actions}>
          <button style={styles.btnGhost} onClick={loadSettings} disabled={loading || saving}>
            Reset
          </button>
          <button style={styles.btnPrimary} onClick={saveSettings} disabled={loading || saving}>
            {saving ? "Saving..." : "Save Changes"}
          </button>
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
    grid: {
      display: "grid",
      gridTemplateColumns: "1fr 1fr",
      gap: 18,
      alignItems: "start"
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
    group: { margin: "10px 0 12px" },
    label: { display: "block", fontSize: 13, color: "#374151", marginBottom: 6 },
    input: {
      width: "100%",
      border: "1px solid #e5e7eb",
      background: "#fff",
      padding: "10px 12px",
      borderRadius: 10,
      outline: "none"
    },
    select: {
      width: "100%",
      border: "1px solid #e5e7eb",
      background: "#fff",
      padding: "10px 12px",
      borderRadius: 10,
      outline: "none"
    },
    actions: { display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 18 },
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
      padding: "10px 16px",
      fontWeight: 700,
      cursor: "pointer"
    }
  };
}