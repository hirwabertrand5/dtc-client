import Layout from "../components/Layout";
import DutyCard from "../components/DutyCard";
import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { jwtDecode } from "jwt-decode";

// Helpers
const startOfWeek = (d) => {
  const date = new Date(d);
  const day = date.getDay(); // 0 Sun
  const diff = (day === 0 ? -6 : 1) - day;
  date.setDate(date.getDate() + diff);
  date.setHours(0,0,0,0);
  return date;
};
const addDays = (d, n) => { const nd = new Date(d); nd.setDate(nd.getDate() + n); return nd; };
const tzLocalDate = (date = new Date()) => {
  const tz = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return tz.toISOString().slice(0, 10);
};
const fmtTime = (d) => new Date(d).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

let userRole = "";
const t = localStorage.getItem("token");
if (t) { try { userRole = jwtDecode(t).role; } catch {} }

const formatAssignmentLabel = (a) => {
  const routeName = a.routeId?.routeName || 'Route';
  const routeNo = a.routeId?.routeNumber ? ` (${a.routeId.routeNumber})` : '';
  const busLine = a.busId?.busNumber
    ? `Bus ${a.busId.busNumber}${a.busId?.type ? ` [${a.busId.type}]` : ''}`
    : 'Bus —';
  const timeLine = `${fmtTime(a.startTime)} - ${fmtTime(a.endTime)}`;
  return `${routeName}${routeNo}\n${busLine}\n${timeLine}`;
};

const DutyScheduler = () => {
  // Pick a day to schedule
  const [scheduleDate, setScheduleDate] = useState(tzLocalDate());
  // Include conductor option
  const [includeConductor, setIncludeConductor] = useState(false);

  // Week grid
  const [weekStart, setWeekStart] = useState(startOfWeek(new Date()));
  const weekDays = useMemo(() => [...Array(7)].map((_, i) => addDays(weekStart, i)), [weekStart]);

  // Data
  const [crew, setCrew] = useState([]);
  const [assignments, setAssignments] = useState([]);

  // Preview & generate
  const [previewPlan, setPreviewPlan] = useState([]);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);

  const [generating, setGenerating] = useState(false);
  const [generateSummary, setGenerateSummary] = useState(null);

  const auth = { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } };

  useEffect(() => { loadCrew(); }, []);

  // When date changes, align the visible week and reload assignments
  useEffect(() => {
    if (scheduleDate) {
      setWeekStart(startOfWeek(new Date(scheduleDate)));
    }
  }, [scheduleDate]);

  useEffect(() => { loadAssignmentsForWeek(); }, [weekStart]);

  async function loadCrew() {
    try {
      const res = await axios.get(`/api/crew?limit=1000`, auth);
      const rows = res.data?.data || res.data || [];
      setCrew(Array.isArray(rows) ? rows : []);
    } catch {
      toast.error("Failed to load crew");
    }
  }

  async function loadAssignmentsForWeek() {
    try {
      const start = new Date(weekStart);
      const end = addDays(weekStart, 7);
      const startISO = new Date(start.getTime() - start.getTimezoneOffset() * 60000).toISOString();
      const endISO = new Date(end.getTime() - end.getTimezoneOffset() * 60000).toISOString();
      const res = await axios.get(`/api/assignments/range?start=${encodeURIComponent(startISO)}&end=${encodeURIComponent(endISO)}`, auth);
      setAssignments(res.data || []);
    } catch {
      toast.error("Failed to load assignments");
    }
  }

  // Preview schedule for selected date
  async function handlePreview() {
    try {
      setPreviewLoading(true);
      setGenerateSummary(null);
      const { data } = await axios.post(`/api/schedule/preview`, { date: scheduleDate }, auth);
      setPreviewPlan(data?.plan || []);
      setPreviewOpen(true);
      toast.success(`Preview ready for ${data?.date || scheduleDate}`);
    } catch (e) {
      toast.error(e.response?.data?.error || "Preview failed");
    } finally {
      setPreviewLoading(false);
    }
  }

  // Generate & commit schedule for selected date
  async function handleGenerate() {
    try {
      setGenerating(true);
      setPreviewOpen(false);
      const { data } = await axios.post(`/api/schedule/generate`, { date: scheduleDate, includeConductor }, auth);
      setGenerateSummary({
        ok: data?.ok || 0,
        failed: data?.failed || 0,
        results: data?.results || [],
        failures: data?.failures || [],
        batchId: data?.batchId || null
      });
      toast.success(`Generated: ${data?.ok || 0} ok, ${data?.failed || 0} failed`);
      // Refresh week grid for selected date
      setWeekStart(startOfWeek(new Date(scheduleDate)));
      await loadAssignmentsForWeek();
    } catch (e) {
      console.error('Generate error:', e?.response?.data || e.message);
      toast.error(e.response?.data?.error || e.message || "Generate failed");
    } finally {
      setGenerating(false);
    }
  }

  // Undo batch helper
  async function undoBatch(batchId, mode = 'delete') {
    try {
      await axios.delete(`/api/schedule/batch/${batchId}?mode=${mode}`, auth);
      toast.success(mode === 'delete' ? 'Undone (deleted batch)' : 'Batch canceled');
      setGenerateSummary(null);
      await loadAssignmentsForWeek();
    } catch (e) {
      toast.error(e.response?.data?.error || e.message || 'Undo failed');
    }
  }

  // Regenerate day helper (delete then generate)
  async function regenerateDay() {
    try {
      await axios.delete(`/api/schedule/day?date=${encodeURIComponent(scheduleDate)}&mode=delete`, auth);
      const { data } = await axios.post(`/api/schedule/generate`, { date: scheduleDate, includeConductor }, auth);
      setGenerateSummary({
        ok: data?.ok || 0,
        failed: data?.failed || 0,
        results: data?.results || [],
        failures: data?.failures || [],
        batchId: data?.batchId || null
      });
      toast.success(`Regenerated: ${data?.ok || 0} ok, ${data?.failed || 0} failed`);
      await loadAssignmentsForWeek();
    } catch (e) {
      toast.error(e.response?.data?.error || e.message || 'Regenerate failed');
    }
  }

  // Group assignments by crew and day index
  const assignmentsByCrewDay = useMemo(() => {
    const map = {};
    for (const a of assignments) {
      const crewId = a.crewId?._id || a.crewId;
      if (!crewId) continue;
      const idx = weekDays.findIndex(d => {
        const ds = new Date(d); ds.setHours(0,0,0,0);
        const nx = new Date(ds); nx.setDate(ds.getDate() + 1);
        return new Date(a.startTime) < nx && new Date(a.endTime) > ds;
      });
      if (idx === -1) continue;
      map[crewId] = map[crewId] || {};
      map[crewId][idx] = map[crewId][idx] || [];
      map[crewId][idx].push(a);
    }
    return map;
  }, [assignments, weekDays]);

  // Show only Drivers as rows
  const gridCrew = useMemo(() => crew.filter(c => c.role === "Driver"), [crew]);

  // Group preview by slot
  const groupedPreview = useMemo(() => {
    const out = {};
    for (const p of previewPlan) {
      out[p.slot] = out[p.slot] || [];
      out[p.slot].push(p);
    }
    return out;
  }, [previewPlan]);

  return (
    <Layout>
      <ToastContainer position="top-right" autoClose={3000} />
      <div style={{ padding: "2rem", display: "flex", gap: "2rem" }}>
        {/* Main */}
        <div style={{ flex: 3, minWidth: 0 }}>
          {/* Controls */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
            <h2 style={{ margin: 0 }}>Duty Scheduler</h2>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <label style={{ fontSize: 14, color: "#111" }}>
                Date:&nbsp;
                <input
                  type="date"
                  value={scheduleDate}
                  onChange={e => setScheduleDate(e.target.value)}
                  style={dateInput}
                />
              </label>
              <label style={{ fontSize: 14 }}>
                <input
                  type="checkbox"
                  checked={includeConductor}
                  onChange={e => setIncludeConductor(e.target.checked)}
                  style={{ marginRight: 6 }}
                />
                Include Conductor
              </label>
              <button onClick={handlePreview} style={btnGhost} disabled={previewLoading || generating}>
                {previewLoading ? "Previewing..." : "Preview"}
              </button>
              <button onClick={handleGenerate} style={btnPrimary} disabled={generating}>
                {generating ? "Generating..." : "Generate Schedule"}
              </button>
              <button onClick={regenerateDay} style={btnDark}>Regenerate Day</button>
              <div style={{ width: 12 }} />
              <button onClick={() => setWeekStart(startOfWeek(new Date()))} style={btnGhost}>Today</button>
              <button onClick={() => setWeekStart(addDays(weekStart, -7))} style={btnGhost}>‹ Prev</button>
              <button onClick={() => setWeekStart(addDays(weekStart, 7))} style={btnGhost}>Next ›</button>
            </div>
          </div>

          {/* Preview / Results Panel */}
          {(previewOpen || generateSummary) && (
            <div style={panel}>
              {previewOpen && (
                <>
                  <div style={panelHeader}>
                    <b>Preview: {scheduleDate}</b>
                    <button onClick={() => { setPreviewOpen(false); setPreviewPlan([]); }} style={btnLink}>Close</button>
                  </div>
                  {previewPlan.length === 0 ? (
                    <div style={{ color: "#6b7280" }}>No routes scheduled for this date.</div>
                  ) : (
                    Object.keys(groupedPreview).map(slot => (
                      <div key={slot} style={{ marginTop: 8 }}>
                        <div style={{ fontWeight: 700, marginBottom: 6 }}>{slot.toUpperCase()}</div>
                        <ul style={{ margin: 0, paddingLeft: 18 }}>
                          {groupedPreview[slot].map((p, i) => (
                            <li key={`${slot}-${i}`}>
                              {p.routeName} {p.routeNumber ? `(${p.routeNumber})` : ""} — {new Date(p.startTime).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}
                              {" - "}
                              {new Date(p.endTime).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}
                              {p.busTypeRequired ? ` • Requires ${p.busTypeRequired}` : ""}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))
                  )}
                </>
              )}

              {generateSummary && (
                <>
                  <div style={panelHeader}>
                    <b>Generated for {scheduleDate}</b>
                    <button onClick={() => setGenerateSummary(null)} style={btnLink}>Close</button>
                  </div>
                  <div style={{ marginBottom: 8 }}>
                    <span style={{ color: "#16a34a", fontWeight: 700 }}>OK: {generateSummary.ok}</span>
                    <span style={{ marginLeft: 12, color: "#dc2626", fontWeight: 700 }}>Failed: {generateSummary.failed}</span>
                  </div>
                  {generateSummary.results?.length > 0 && (
                    <div style={{ marginTop: 8 }}>
                      <div style={{ fontWeight: 700, marginBottom: 6 }}>Assignments</div>
                      <ul style={{ margin: 0, paddingLeft: 18 }}>
                        {generateSummary.results.map((r, i) => (
                          <li key={`ok-${i}`}>
                            [{r.slot}] {r.routeName} → Bus {r.bus?.busNumber}{r.bus?.type ? ` [${r.bus.type}]` : ""}, Driver {r.driver?.name}{r.conductor ? `, Conductor ${r.conductor.name}` : ""}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {generateSummary.failures?.length > 0 && (
                    <div style={{ marginTop: 12 }}>
                      <div style={{ fontWeight: 700, marginBottom: 6, color: "#dc2626" }}>Unassigned</div>
                      <ul style={{ margin: 0, paddingLeft: 18, color: "#dc2626" }}>
                        {generateSummary.failures.map((f, i) => (
                          <li key={`fail-${i}`}>
                            [{f.slot}] {f.routeName} — {f.error || "failed"}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {generateSummary?.batchId && (
                    <div style={{ marginTop: 8, display: "flex", gap: 8 }}>
                      <button onClick={() => undoBatch(generateSummary.batchId, 'delete')} style={btnDanger}>Undo This Generate</button>
                      <button onClick={regenerateDay} style={btnDark}>Regenerate Day</button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* Weekly Grid */}
          <div style={{ background: "#fff", borderRadius: 16, boxShadow: "0 1px 4px rgba(0,0,0,0.04)", overflowX: "auto", paddingBottom: "1rem", marginTop: 12 }}>
            <div style={{ display: "grid", gridTemplateColumns: "260px repeat(7, 1fr)", borderBottom: "1px solid #eee", fontWeight: 600, color: "#888", fontSize: 15, padding: "16px 0 8px 0" }}>
              <div style={{ paddingLeft: 24 }}>CREW</div>
              {weekDays.map((d, i) => (
                <div key={i} style={{ textAlign: "center" }}>
                  <div>{d.toLocaleDateString(undefined, { weekday: "short" }).toUpperCase()}</div>
                  <div style={{ fontSize: 13, color: "#bbb" }}>{d.getDate().toString().padStart(2, "0")}</div>
                </div>
              ))}
            </div>

            {gridCrew.map(c => (
              <div key={c._id} style={{ display: "grid", gridTemplateColumns: "260px repeat(7, 1fr)", alignItems: "stretch", minHeight: 72, borderBottom: "1px solid #f3f4f6" }}>
                {/* Crew info */}
                <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "8px 0 8px 24px" }}>
                  <img src="https://i.pravatar.cc/44" alt={c.name} style={{ borderRadius: "50%", width: 44, height: 44 }} />
                  <div>
                    <div style={{ fontWeight: 600 }}>{c.name}</div>
                    <div style={{ fontSize: 13, color: "#888" }}>{c.role} • {c.status}</div>
                  </div>
                </div>

                {/* Day cells */}
                {weekDays.map((d, dayIdx) => {
                  const list = (assignmentsByCrewDay[c._id]?.[dayIdx]) || [];
                  return (
                    <div key={dayIdx} style={{ minHeight: 60, display: "flex", alignItems: "center", justifyContent: "center", padding: 6, gap: 6 }}>
                      {list.length === 0 ? (
                        <div style={{ fontSize: 12, color: "#ccc" }}>—</div>
                      ) : (
                        list.map(a => {
                          const label = formatAssignmentLabel(a);
                          const type = a.conflicts?.length ? "Conflict" : "Linked";
                          return (<DutyCard key={a._id} label={label} type={type} />);
                        })
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {/* Right rail */}
        <div style={{ flex: 1, background: "#fafbfc", borderRadius: 16, boxShadow: "0 1px 4px rgba(0,0,0,0.04)", padding: 24, minWidth: 260, maxWidth: 320, height: "fit-content" }}>
          <h3 style={{ fontWeight: 600, marginBottom: 18 }}>Notes</h3>
          <div style={{ color: "#6b7280", fontSize: 14, lineHeight: 1.5 }}>
            - Pick a date, Preview to see planned route windows.<br />
            - Generate to auto-assign buses and drivers for that day.<br />
            - The grid refreshes to show the week containing your selected date.<br />
            - Undo wrong schedules via the Undo button. Regenerate a day in one click.<br />
            - Failed items typically mean insufficient buses/drivers or rest conflicts.
          </div>
        </div>
      </div>
    </Layout>
  );
};

const btnPrimary = { background: "#2563eb", color: "#fff", border: "none", borderRadius: 8, padding: "8px 18px", fontWeight: 600, cursor: "pointer" };
const btnGhost = { background: "#fff", color: "#111", border: "1px solid #e5e7eb", borderRadius: 8, padding: "8px 18px", fontWeight: 600, cursor: "pointer" };
const btnLink = { background: "transparent", color: "#2563eb", border: "none", padding: 0, fontWeight: 700, cursor: "pointer" };
const btnDanger = { background: "#dc2626", color: "#fff", border: "none", borderRadius: 8, padding: "6px 12px", fontWeight: 700, cursor: "pointer" };
const btnDark = { background: "#111827", color: "#fff", border: "none", borderRadius: 8, padding: "6px 12px", fontWeight: 700, cursor: "pointer" };
const dateInput = { padding: "8px 10px", borderRadius: 8, border: "1px solid #e5e7eb" };
const panel = { marginTop: 12, background: "#fff", borderRadius: 12, border: "1px solid #e5e7eb", padding: 12 };
const panelHeader = { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 };

export default DutyScheduler;