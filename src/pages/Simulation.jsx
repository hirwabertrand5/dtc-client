import React, { useEffect, useMemo, useRef, useState } from "react";
import Layout from "../components/Layout";
import axios from "axios";
import dayjs from "dayjs";
import { MapContainer, TileLayer, Polyline, Marker, Popup } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

// Delhi center
const DELHI = { lat: 28.6139, lng: 77.2090 };

// Fix default marker icons if needed (Vite asset path issue)
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png"
});

// Simple colored bus icon
function busIcon(color = "#2563eb") {
  const html = `
    <div style="
      background:${color};
      width:18px;height:18px;border-radius:6px;
      box-shadow:0 0 0 2px #fff inset, 0 2px 8px rgba(0,0,0,.25);
      display:flex;align-items:center;justify-content:center;color:#fff;font-size:10px;font-weight:700;">
      🚌
    </div>`;
  return L.divIcon({ html, className: "", iconSize: [18, 18] });
}

// Haversine distance in meters
function haversine(a, b) {
  const toRad = x => (x * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// Given an array of [{lat,lng}], return cumulative distances + total
function prepLine(points) {
  if (!points || points.length < 2) return { cum: [0], total: 0 };
  const cum = [0];
  for (let i = 1; i < points.length; i++) {
    cum[i] = cum[i - 1] + haversine(points[i - 1], points[i]);
  }
  return { cum, total: cum[cum.length - 1] };
}

// Find a point at distance d along polyline using binary search + linear interp
function pointAtDistance(points, cum, d) {
  if (!points || points.length === 0) return null;
  if (points.length === 1) return points[0];
  const total = cum[cum.length - 1];
  if (d <= 0) return points[0];
  if (d >= total) return points[points.length - 1];

  // binary search for segment
  let lo = 0, hi = cum.length - 1;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (cum[mid] < d) lo = mid + 1;
    else hi = mid;
  }
  const i = Math.max(1, lo);
  const prevD = cum[i - 1];
  const segLen = cum[i] - prevD || 1;
  const t = (d - prevD) / segLen;

  const A = points[i - 1], B = points[i];
  return { lat: A.lat + t * (B.lat - A.lat), lng: A.lng + t * (B.lng - A.lng) };
}

// Extract [ {lat,lng}, ... ] from a Route.geoJson (LineString or MultiLineString or Feature)
function extractLatLngs(geoJson) {
  if (!geoJson) return [];
  const toLL = (coords) => coords.map(([lng, lat]) => ({ lat, lng }));
  if (geoJson.type === "LineString") return toLL(geoJson.coordinates || []);
  if (geoJson.type === "MultiLineString") return (geoJson.coordinates || []).flatMap(toLL);
  if (geoJson.type === "Feature" && geoJson.geometry) return extractLatLngs(geoJson.geometry);
  return [];
}

export default function Simulation() {
  const auth = { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } };

  const [speed, setSpeed] = useState(1); // 0.5x, 1x, 2x, 5x, 10x
  const [running, setRunning] = useState(false);
  const [simTime, setSimTime] = useState(() => Date.now());
  const baseTimeRef = useRef({ simBase: Date.now(), realBase: Date.now() });

  const [assignments, setAssignments] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [busPositions, setBusPositions] = useState({}); // assignmentId -> {lat,lng}
  const [todayKey] = useState(() => dayjs().format("YYYY-MM-DD"));

  // Load today's assignments + routes
  useEffect(() => {
    async function load() {
      try {
        // Today’s range (local)
        const start = dayjs().startOf("day").toDate();
        const end = dayjs().endOf("day").toDate();
        const startISO = new Date(start.getTime() - start.getTimezoneOffset() * 60000).toISOString();
        const endISO = new Date(end.getTime() - end.getTimezoneOffset() * 60000).toISOString();

        const [aRes, rRes] = await Promise.all([
          axios.get(`/api/assignments/range?start=${encodeURIComponent(startISO)}&end=${encodeURIComponent(endISO)}`, auth),
          axios.get(`/api/routes?limit=10000`, auth).catch(() => ({ data: [] }))
        ]);

        const as = Array.isArray(aRes.data) ? aRes.data : (aRes.data?.data || []);
        const rs = Array.isArray(rRes.data) ? rRes.data : (rRes.data?.data || []);

        // Filter to Driver assignments (avoid double-counting with conductors)
        const driverAs = as.filter(a => (a.role || a.crewId?.role) === "Driver" || a.role === "Driver");

        setAssignments(driverAs);
        setRoutes(rs);
      } catch (e) {
        console.error("Load error:", e.response?.data || e);
      }
    }
    load();
  }, []);

  // Lookup routes by id for geometry
  const routeById = useMemo(() => {
    const map = new Map();
    for (const r of routes) map.set(String(r._id), r);
    return map;
  }, [routes]);

  // Preprocess assignment tracks
  const tracks = useMemo(() => {
    return assignments.map(a => {
      const r = a.routeId && typeof a.routeId === "object" ? a.routeId : routeById.get(String(a.routeId));
      const name = r?.routeName || a.routeId?.routeName || "Route";
      const number = r?.routeNumber || a.routeId?.routeNumber || "";
      const coords = extractLatLngs(r?.geoJson);
      const { cum, total } = prepLine(coords);
      const startMs = new Date(a.startTime).getTime();
      const endMs = new Date(a.endTime).getTime();
      return {
        id: a._id,
        busNumber: a.busId?.busNumber || "—",
        busType: a.busId?.type || "",
        routeName: name,
        routeNumber: number,
        coords,
        cum,
        total,
        startMs,
        endMs,
        busStatus: a.busId?.status || "Active",
        status: a.status
      };
    }).filter(t => t.coords.length >= 2 && t.total > 0);
  }, [assignments, routeById]);

  // Animation loop
  const rafRef = useRef(null);
  useEffect(() => {
    if (!running) return;
    function tick() {
      const nowReal = Date.now();
      const elapsed = (nowReal - baseTimeRef.current.realBase) * speed;
      const nowSim = baseTimeRef.current.simBase + elapsed;
      setSimTime(nowSim);

      const next = {};
      for (const t of tracks) {
        if (t.busStatus === "Out of Service" || t.status === "Canceled") continue;
        if (nowSim < t.startMs || nowSim > t.endMs) continue;
        const p = (nowSim - t.startMs) / (t.endMs - t.startMs);
        const d = p * t.total;
        const ll = pointAtDistance(t.coords, t.cum, d);
        if (ll) next[t.id] = ll;
      }
      setBusPositions(next);

      rafRef.current = requestAnimationFrame(tick);
    }
    rafRef.current = requestAnimationFrame(tick);
    return () => rafRef.current && cancelAnimationFrame(rafRef.current);
  }, [running, speed, tracks]);

  function handleStart() {
    baseTimeRef.current = { simBase: simTime, realBase: Date.now() };
    setRunning(true);
  }
  function handlePause() { setRunning(false); }
  function handleReset() {
    const now = Date.now();
    const minStart = tracks.length ? Math.min(...tracks.map(t => t.startMs)) : now;
    setSimTime(minStart);
    baseTimeRef.current = { simBase: minStart, realBase: Date.now() };
    setBusPositions({});
    setRunning(false);
  }

  // Status list for the right panel
  const statusList = useMemo(() => {
    return tracks.map(t => {
      let state = "Not started";
      if (t.busStatus === "Out of Service") state = "Out of Service";
      else if (simTime > t.endMs) state = "Arrived";
      else if (simTime >= t.startMs && simTime <= t.endMs) state = "Running";
      return { id: t.id, name: `Bus ${t.busNumber} - ${t.routeName}`, state, color:
        state === "Running" ? "#10b981" :
        state === "Arrived" ? "#6366f1" :
        state === "Out of Service" ? "#ef4444" : "#9ca3af"
      };
    });
  }, [tracks, simTime]);

  const styles = uiStyles();

  return (
    <Layout>
      <div style={styles.wrap}>
        <div style={styles.headerBar}>
          <input placeholder="Search..." style={styles.search} />
          <div />
        </div>

        <h2 style={{ margin: "16px 0 12px" }}>Simulation</h2>

        <div style={styles.grid}>
          {/* Map */}
          <section style={styles.mapCard}>
            <MapContainer center={DELHI} zoom={12} style={{ width: "100%", height: 520, borderRadius: 16 }}>
              <TileLayer
                attribution='&copy; OpenStreetMap'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              {/* Routes */}
              {tracks.map(t => (
                <Polyline
                  key={`r-${t.id}`}
                  pathOptions={{ color: "#9ca3af", weight: 3, opacity: 0.8 }}
                  positions={t.coords}
                />
              ))}
              {/* Buses */}
              {Object.entries(busPositions).map(([id, ll]) => {
                const t = tracks.find(x => x.id === id);
                const color = "#2563eb";
                return (
                  <Marker key={`m-${id}`} position={ll} icon={busIcon(color)}>
                    <Popup>
                      <div style={{ minWidth: 180 }}>
                        <div style={{ fontWeight: 700 }}>Bus {t?.busNumber || "-"}</div>
                        <div>Route: {t?.routeName} {t?.routeNumber ? `(${t.routeNumber})` : ""}</div>
                        <div>Time: {dayjs(simTime).format("HH:mm:ss")}</div>
                      </div>
                    </Popup>
                  </Marker>
                );
              })}
            </MapContainer>
          </section>

          {/* Controls + Status */}
          <section style={styles.panel}>
            <div style={styles.cardTitle}>Simulation Controls</div>

            <div style={styles.group}>
              <label style={styles.label}>Simulation Speed</label>
              <div style={{ display: "flex", gap: 8 }}>
                {[0.5, 1, 2, 5, 10].map(v => (
                  <button
                    key={v}
                    style={{
                      ...styles.btnGhost,
                      ...(speed === v ? styles.btnActive : {})
                    }}
                    onClick={() => setSpeed(v)}
                  >
                    {v}x
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
              <button style={styles.btnPrimary} onClick={handleStart} disabled={running}>▶ Start</button>
              <button style={styles.btnGhost} onClick={handlePause} disabled={!running}>⏸ Pause</button>
              <button style={styles.btnGhost} onClick={handleReset}>↺ Reset</button>
            </div>

            <hr style={{ border: 0, borderTop: "1px solid #eee", margin: "16px 0" }} />

            <div style={styles.cardTitle}>Live Bus Status</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {statusList.length === 0 ? (
                <div style={{ color: "#6b7280", fontSize: 13 }}>No driver assignments found for {todayKey}.</div>
              ) : statusList.map(s => (
                <div key={s.id} style={styles.statusItem}>
                  <span style={{ ...styles.dot, background: s.color }} />
                  <div>
                    <div style={{ fontWeight: 600 }}>{s.name}</div>
                    <div style={{ fontSize: 12, color: "#6b7280" }}>Status: {s.state}</div>
                  </div>
                </div>
              ))}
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
    grid: {
      display: "grid",
      gridTemplateColumns: "1.6fr 1fr",
      gap: 18,
      alignItems: "start"
    },
    mapCard: {
      background: "#fff",
      border: "1px solid #eee",
      borderRadius: 16,
      padding: 8,
      boxShadow: "0 1px 4px rgba(0,0,0,0.04)"
    },
    panel: {
      background: "#fbfbfd",
      border: "1px solid #eee",
      borderRadius: 16,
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
    },
    btnActive: { borderColor: "#2563eb", color: "#2563eb", boxShadow: "0 0 0 2px rgba(37,99,235,.1)" },
    statusItem: {
      display: "flex",
      alignItems: "center",
      gap: 10,
      background: "#fff",
      border: "1px solid #eee",
      borderRadius: 12,
      padding: "10px 12px"
    },
    dot: {
      width: 10, height: 10, borderRadius: 999, flex: "0 0 auto",
      boxShadow: "0 0 0 2px #fff inset, 0 0 0 1px rgba(0,0,0,.06)"
    }
  };
}