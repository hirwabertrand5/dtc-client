import Layout from "../components/Layout";
import { useState, useEffect, useMemo } from "react";
import axios from "axios";
import { jwtDecode } from "jwt-decode";
import { ToastContainer, toast } from "react-toastify";
import { FiEdit, FiArchive, FiCopy, FiRotateCcw, FiTrash2 } from "react-icons/fi";
import "react-toastify/dist/ReactToastify.css";

// --- Get user role from JWT ---
let userRole = "";
const token = localStorage.getItem("token");
if (token) {
  try {
    const decoded = jwtDecode(token);
    userRole = decoded.role;
  } catch (e) {
    userRole = "";
  }
}

const getStatusPill = (status) => {
  const base = {
    padding: "4px 10px",
    borderRadius: "999px",
    fontSize: 12,
    fontWeight: 700,
    color: "#fff",
    display: "inline-block"
  };
  switch (status) {
    case "Active": return { ...base, backgroundColor: "#20c997" };
    case "Maintenance": return { ...base, backgroundColor: "#fd7e14" };
    case "Idle": return { ...base, backgroundColor: "#9ca3af" };
    case "Out of Service": return { ...base, backgroundColor: "#dc3545" };
    default: return { ...base, backgroundColor: "#6b7280" };
  }
};

// Helpers to safely read crew fields that might vary by API
const getCrewName = (c) =>
  c?.name ||
  c?.fullName ||
  (c?.firstName && c?.lastName ? `${c.firstName} ${c.lastName}` : c?.firstName || c?.lastName) ||
  c?.email ||
  c?.username ||
  c?._id ||
  "";

const getCrewRole = (c) => c?.role || c?.position || "";
const getCrewStatus = (c) => c?.status || c?.availability || "";

const Buses = () => {
  const [busData, setBusData] = useState([]);
  const [archivedBuses, setArchivedBuses] = useState([]);
  const [showArchived, setShowArchived] = useState(false);

  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [editId, setEditId] = useState(null);

  const [form, setForm] = useState({
    busNumber: "",
    capacity: "",
    type: "Standard",
    status: "Idle",
    assignedCrew: "",
    assignedRoute: ""
  });
  const [error, setError] = useState("");

  // Table UX state
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [typeFilter, setTypeFilter] = useState("All");
  const [sortField, setSortField] = useState("busNumber");
  const [sortDir, setSortDir] = useState("asc");

  // Options for selects
  const [crewOptions, setCrewOptions] = useState([]);
  const [routeOptions, setRouteOptions] = useState([]);
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [showOnlyAvailableCrew, setShowOnlyAvailableCrew] = useState(true);

  useEffect(() => {
    if (!showArchived) fetchBuses();
    // eslint-disable-next-line
  }, [page, pageSize, showArchived, search, statusFilter, typeFilter]);

  useEffect(() => {
    loadOptions();
  }, []);

  const loadOptions = async () => {
    setLoadingOptions(true);
    try {
      const auth = { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } };
      let crewRes = await axios.get(`/api/crew?limit=1000`, auth).catch(() => null);
      if (!crewRes) crewRes = await axios.get(`/api/crew`, auth);
      const routesRes = await axios.get(`/api/routes?page=1&limit=1000`, auth);

      const crewRaw = crewRes?.data?.data ?? crewRes?.data?.crew ?? crewRes?.data ?? [];
      const routesRaw = routesRes?.data?.data ?? routesRes?.data ?? [];

      setCrewOptions(Array.isArray(crewRaw) ? crewRaw : []);
      setRouteOptions(Array.isArray(routesRaw) ? routesRaw : []);
    } catch (err) {
      console.error(err);
      toast.error("Failed to load crew/routes options");
    } finally {
      setLoadingOptions(false);
    }
  };

  const fetchBuses = async () => {
    try {
      const token = localStorage.getItem("token");
      const params = new URLSearchParams({
        page: String(page),
        limit: String(pageSize),
        search: search || "",
        status: statusFilter !== "All" ? statusFilter : "",
        type: typeFilter !== "All" ? typeFilter : ""
      });
      const res = await axios.get(`/api/buses?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setBusData(Array.isArray(res.data.data) ? res.data.data : []);
      setTotalPages(res.data.totalPages || 1);
    } catch (err) {
      toast.error("Failed to fetch buses");
    }
  };

  const fetchArchivedBuses = async () => {
    try {
      const token = localStorage.getItem("token");
      const res = await axios.get("/api/buses/archived", {
        headers: { Authorization: `Bearer ${token}` }
      });
      setArchivedBuses(Array.isArray(res.data) ? res.data : []);
      setShowArchived(true);
    } catch (err) {
      toast.error("Failed to fetch archived buses");
    }
  };

  // Open modal
  const openModal = (bus = null) => {
    setError("");
    if (bus) {
      setEditMode(true);
      setEditId(bus._id);
      setForm({
        busNumber: bus.busNumber,
        capacity: bus.capacity,
        type: bus.type,
        status: bus.status,
        assignedCrew: bus.assignedCrew || "",
        assignedRoute: bus.assignedRoute || ""
      });
    } else {
      setEditMode(false);
      setEditId(null);
      setForm({
        busNumber: "",
        capacity: "",
        type: "Standard",
        status: "Idle",
        assignedCrew: "",
        assignedRoute: ""
      });
    }
    setShowModal(true);
  };

  // Save
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      const token = localStorage.getItem("token");
      if (editMode) {
        await axios.put(`/api/buses/${editId}`, form, {
          headers: { Authorization: `Bearer ${token}` }
        });
        toast.success("Bus updated!");
      } else {
        await axios.post("/api/buses", form, {
          headers: { Authorization: `Bearer ${token}` }
        });
        toast.success("Bus added!");
      }
      setShowModal(false);
      setForm({
        busNumber: "",
        capacity: "",
        type: "Standard",
        status: "Idle",
        assignedCrew: "",
        assignedRoute: ""
      });
      fetchBuses();
    } catch (err) {
      setError(err.response?.data?.error || "Failed to save bus");
      toast.error(err.response?.data?.error || "Failed to save bus");
    }
  };

  // Archive (soft delete)
  const handleArchive = async (id) => {
    if (!window.confirm("Archive this bus?")) return;
    try {
      const token = localStorage.getItem("token");
      await axios.delete(`/api/buses/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success("Bus archived!");
      fetchBuses();
    } catch (err) {
      toast.error(err.response?.data?.error || "Failed to archive bus");
    }
  };

  // Restore archived
  const handleRestore = async (id) => {
    try {
      const token = localStorage.getItem("token");
      await axios.put(`/api/buses/restore/${id}`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success("Bus restored!");
      fetchArchivedBuses();
    } catch {
      toast.error("Failed to restore bus");
    }
  };

  // Permanently delete one archived bus
  const handleDeletePermanent = async (id) => {
    if (!window.confirm("Permanently delete this archived bus? This cannot be undone.")) return;
    try {
      const token = localStorage.getItem("token");
      await axios.delete(`/api/buses/archived/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success("Deleted");
      setArchivedBuses(prev => prev.filter(b => b._id !== id));
    } catch {
      toast.error("Failed to delete");
    }
  };

  // Clear all archived buses
  const handleClearArchived = async () => {
    if (!window.confirm("Are you sure you want to permanently delete all archived buses? This cannot be undone!")) return;
    try {
      const token = localStorage.getItem("token");
      await axios.delete("/api/buses/archived/clear", {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success("All archived buses deleted!");
      setShowArchived(false);
      fetchBuses();
    } catch (err) {
      toast.error("Failed to clear archived buses");
    }
  };

  // Export to CSV
  const handleExport = async () => {
    try {
      const token = localStorage.getItem("token");
      const res = await axios.get("/api/buses/export", {
        headers: { Authorization: `Bearer ${token}` },
        responseType: "blob"
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", "buses_export.csv");
      document.body.appendChild(link);
      link.click();
      link.remove();
      toast.success("Exported CSV!");
    } catch (err) {
      toast.error("Failed to export CSV");
    }
  };

  // Select options filtering
  const crewListForSelect = (showOnlyAvailableCrew
    ? crewOptions.filter(c => (getCrewStatus(c) || "").toLowerCase().startsWith("avail"))
    : crewOptions
  );
  const assignedRouteInOptions = form.assignedRoute && routeOptions.some(r => r.routeName === form.assignedRoute);
  const assignedCrewInOptions = form.assignedCrew && crewOptions.some(c => getCrewName(c) === form.assignedCrew);

  // Client-side filter/sort fallback
  const filteredSortedRows = useMemo(() => {
    let rows = [...busData];
    if (search.trim()) {
      const q = search.toLowerCase();
      rows = rows.filter(r =>
        (r.busNumber || "").toLowerCase().includes(q) ||
        (String(r.capacity) || "").toLowerCase().includes(q) ||
        (r.type || "").toLowerCase().includes(q) ||
        (r.status || "").toLowerCase().includes(q) ||
        (r.assignedCrew || "").toLowerCase().includes(q) ||
        (r.assignedRoute || "").toLowerCase().includes(q)
      );
    }
    if (statusFilter !== "All") rows = rows.filter(r => r.status === statusFilter);
    if (typeFilter !== "All") rows = rows.filter(r => r.type === typeFilter);

    rows.sort((a, b) => {
      const dir = sortDir === "asc" ? 1 : -1;
      const va = (a[sortField] ?? "").toString().toLowerCase();
      const vb = (b[sortField] ?? "").toString().toLowerCase();
      if (va < vb) return -1 * dir;
      if (va > vb) return 1 * dir;
      return 0;
    });
    return rows;
  }, [busData, search, statusFilter, typeFilter, sortField, sortDir]);

  const toggleSort = (field) => {
    if (sortField === field) {
      setSortDir(d => d === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDir("asc");
    }
  };

  const SortLabel = ({ field, label }) => (
    <button
      onClick={() => toggleSort(field)}
      style={thBtn}
      title={`Sort by ${label}`}
      type="button"
    >
      {label} {sortField === field ? (sortDir === "asc" ? "▲" : "▼") : ""}
    </button>
  );

  const copyToClipboard = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Copied!");
    } catch {
      toast.error("Copy failed");
    }
  };

  return (
    <Layout>
      <ToastContainer position="top-right" autoClose={3000} />
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem", flexWrap: "wrap", gap: 8 }}>
        <h2 style={{ fontWeight: 700, margin: 0 }}>Bus Management</h2>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          {/* Filters */}
          <input
            placeholder="Search number, type, status, crew, route..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            style={searchInput}
          />
          <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} style={filterSelect}>
            <option value="All">All Status</option>
            <option value="Active">Active</option>
            <option value="Idle">Idle</option>
            <option value="Maintenance">Maintenance</option>
            <option value="Out of Service">Out of Service</option>
          </select>
          <select value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }} style={filterSelect}>
            <option value="All">All Types</option>
            <option value="Standard">Standard</option>
            <option value="Mini">Mini</option>
            <option value="AC">AC</option>
          </select>
          <select value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }} style={filterSelect}>
            <option value={10}>10 / page</option>
            <option value={20}>20 / page</option>
            <option value={50}>50 / page</option>
          </select>

          {/* Actions */}
          {userRole === "Admin" && (
            <>
              <button onClick={() => openModal()} style={addBtn}>+ Add New Bus</button>
              <button onClick={handleExport} style={exportBtn}>Export CSV</button>
              <button onClick={fetchArchivedBuses} style={archiveBtn}>View Archived</button>
            </>
          )}
        </div>
      </div>

      {userRole !== "Admin" && (
        <div style={{ color: "#6b7280", marginBottom: 10 }}>
          You have view-only access to bus data.
        </div>
      )}

      {!showArchived && (
        <>
          <div style={tableContainer}>
            <table style={proTable}>
              <thead>
                <tr>
                  <th style={{ ...thCell, minWidth: 180, width: 200, left: 0, position: "sticky", zIndex: 2 }}>
                    <SortLabel field="busNumber" label="Bus Number" />
                  </th>
                  <th style={{ ...thCell, minWidth: 120, width: 140 }}>Capacity</th>
                  <th style={{ ...thCell, minWidth: 120, width: 140 }}>
                    <SortLabel field="type" label="Type" />
                  </th>
                  <th style={{ ...thCell, minWidth: 160, width: 180 }}>
                    <SortLabel field="status" label="Status" />
                  </th>
                  <th style={{ ...thCell, minWidth: 220, width: 240 }}>Assigned Crew</th>
                  <th style={{ ...thCell, minWidth: 220, width: 240 }}>Assigned Route</th>
                  <th style={{ ...thCell, minWidth: 200, width: 220 }}>Created By</th>
                  <th style={{ ...thCell, minWidth: 200, width: 220 }}>Updated By</th>
                  <th style={{ ...thCell, minWidth: 140, width: 160, textAlign: "center" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredSortedRows.length === 0 ? (
                  <tr>
                    <td colSpan={9} style={{ textAlign: "center", padding: 24, color: "#6b7280" }}>No buses found.</td>
                  </tr>
                ) : filteredSortedRows.map((bus, idx) => {
                  const bg = idx % 2 === 0 ? "#fff" : "#fafafa";
                  const idText = bus._id;
                  return (
                    <tr key={bus._id} style={{ background: bg, borderBottom: "1px solid #eee" }}>
                      <td style={{ ...tdCell, minWidth: 180, width: 200, left: 0, position: "sticky", background: bg, zIndex: 1 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <span style={{ fontWeight: 700, ...ellipsis }} title={bus.busNumber}>{bus.busNumber}</span>
                          <button type="button" onClick={() => copyToClipboard(idText)} style={iconBtn} title="Copy ID">
                            <FiCopy />
                          </button>
                        </div>
                      </td>
                      <td style={tdCell}>{bus.capacity}</td>
                      <td style={{ ...tdCell, ...ellipsis }} title={bus.type}>{bus.type}</td>
                      <td style={tdCell}><span style={getStatusPill(bus.status)}>{bus.status}</span></td>
                      <td style={{ ...tdCell, ...ellipsis }} title={bus.assignedCrew || "-"}>
                        {bus.assignedCrew ? <span style={chip}>{bus.assignedCrew}</span> : "-"}
                      </td>
                      <td style={{ ...tdCell, ...ellipsis }} title={bus.assignedRoute || "-"}>
                        {bus.assignedRoute ? <span style={chipSecondary}>{bus.assignedRoute}</span> : "-"}
                      </td>
                      <td style={{ ...tdCell, ...ellipsis }} title={bus.createdBy || "-"}>{bus.createdBy || "-"}</td>
                      <td style={{ ...tdCell, ...ellipsis }} title={bus.updatedBy || "-"}>{bus.updatedBy || "-"}</td>
                      <td style={{ ...tdCell, textAlign: "center" }}>
                        {userRole === "Admin" ? (
                          <div style={{ display: "flex", justifyContent: "center", gap: 10 }}>
                            <button type="button" style={iconBtn} onClick={() => openModal(bus)} title="Edit">
                              <FiEdit />
                            </button>
                            <button type="button" style={{ ...iconBtn, color: "#dc2626" }} onClick={() => handleArchive(bus._id)} title="Archive">
                              <FiArchive />
                            </button>
                          </div>
                        ) : <div style={{ color: "#9ca3af" }}>No permission</div>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div style={{ marginTop: 16, display: "flex", justifyContent: "center", alignItems: "center", gap: 12 }}>
            <button disabled={page === 1} onClick={() => setPage(page - 1)} style={pagerBtn}>Prev</button>
            <span style={{ fontSize: 14, color: "#374151" }}>Page {page} of {totalPages}</span>
            <button disabled={page === totalPages} onClick={() => setPage(page + 1)} style={pagerBtn}>Next</button>
          </div>
        </>
      )}

      {/* Archived Buses */}
      {showArchived && (
        <div style={{ ...cardTable, paddingTop: 12 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
            <h3 style={{ margin: 0 }}>Archived Buses</h3>
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={() => setShowArchived(false)} style={cancelBtn}>Back</button>
              <button onClick={handleClearArchived} style={dangerBtn}>Clear All</button>
            </div>
          </div>
          <div style={tableContainer}>
            <table style={proTable}>
              <thead>
                <tr>
                  <th style={{ ...thCell, minWidth: 180, width: 200 }}>Bus Number</th>
                  <th style={{ ...thCell, minWidth: 120, width: 140 }}>Capacity</th>
                  <th style={{ ...thCell, minWidth: 120, width: 140 }}>Type</th>
                  <th style={{ ...thCell, minWidth: 160, width: 180 }}>Status</th>
                  <th style={{ ...thCell, minWidth: 220, width: 240 }}>Assigned Crew</th>
                  <th style={{ ...thCell, minWidth: 220, width: 240 }}>Assigned Route</th>
                  <th style={{ ...thCell, minWidth: 200, width: 220 }}>Archived By</th>
                  <th style={{ ...thCell, minWidth: 200, width: 220 }}>Archived At</th>
                  <th style={{ ...thCell, minWidth: 160, width: 180, textAlign: "center" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {archivedBuses.length === 0 ? (
                  <tr>
                    <td colSpan={9} style={{ textAlign: "center", padding: 24, color: "#6b7280" }}>
                      No archived buses.
                    </td>
                  </tr>
                ) : archivedBuses.map((bus, idx) => (
                  <tr key={bus._id} style={{ background: idx % 2 === 0 ? "#fff" : "#fafafa", borderBottom: "1px solid #eee" }}>
                    <td style={{ ...tdCell, ...ellipsis }} title={bus.busNumber}>{bus.busNumber}</td>
                    <td style={tdCell}>{bus.capacity}</td>
                    <td style={{ ...tdCell, ...ellipsis }} title={bus.type}>{bus.type}</td>
                    <td style={tdCell}><span style={getStatusPill(bus.status)}>{bus.status}</span></td>
                    <td style={{ ...tdCell, ...ellipsis }} title={bus.assignedCrew || "-"}>{bus.assignedCrew || "-"}</td>
                    <td style={{ ...tdCell, ...ellipsis }} title={bus.assignedRoute || "-"}>{bus.assignedRoute || "-"}</td>
                    <td style={{ ...tdCell, ...ellipsis }} title={bus.updatedBy || "-"}>{bus.updatedBy || "-"}</td>
                    <td style={{ ...tdCell, ...ellipsis }} title={new Date(bus.updatedAt).toLocaleString()}>{new Date(bus.updatedAt).toLocaleString()}</td>
                    <td style={{ ...tdCell, textAlign: "center" }}>
                      <div style={{ display: "flex", justifyContent: "center", gap: 10 }}>
                        <button type="button" style={iconBtn} onClick={() => handleRestore(bus._id)} title="Restore">
                          <FiRotateCcw />
                        </button>
                        <button type="button" style={{ ...iconBtn, color: "#dc2626" }} onClick={() => handleDeletePermanent(bus._id)} title="Delete permanently">
                          <FiTrash2 />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal */}
      {showModal && (
        <div style={modalBackdrop}>
          <div style={modalBox}>
            <h3 style={{ marginBottom: "1rem" }}>{editMode ? "Edit Bus" : "Add New Bus"}</h3>
            <form onSubmit={handleSubmit}>
              <input
                name="busNumber"
                placeholder="Bus Number"
                value={form.busNumber}
                required
                style={inputField}
                onChange={(e) => setForm({ ...form, busNumber: e.target.value })}
                disabled={editMode}
              />
              <input
                name="capacity"
                type="number"
                placeholder="Capacity"
                value={form.capacity}
                required
                style={inputField}
                onChange={(e) => setForm({ ...form, capacity: e.target.value })}
              />
              <div style={{ display: "flex", gap: 8 }}>
                <select name="type" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} style={{ ...inputField, flex: 1 }}>
                  <option>Standard</option>
                  <option>Mini</option>
                  <option>AC</option>
                </select>
                <select name="status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} style={{ ...inputField, flex: 1 }}>
                  <option>Active</option>
                  <option>Idle</option>
                  <option>Maintenance</option>
                  <option>Out of Service</option>
                </select>
              </div>

              {/* Assigned Crew */}
              <div style={{ marginBottom: 8, display: "flex", alignItems: "center", gap: 10 }}>
                <label style={{ fontSize: 13 }}>
                  <input
                    type="checkbox"
                    checked={showOnlyAvailableCrew}
                    onChange={(e) => setShowOnlyAvailableCrew(e.target.checked)}
                    style={{ marginRight: 6 }}
                  />
                  Only show available crew
                </label>
                <button type="button" onClick={loadOptions} style={smallBtn}>Reload</button>
              </div>
              <select
                name="assignedCrew"
                value={form.assignedCrew}
                onChange={(e) => setForm({ ...form, assignedCrew: e.target.value })}
                style={inputField}
                disabled={loadingOptions}
              >
                <option value="">{loadingOptions ? "Loading crew..." : "Select Crew (optional)"}</option>
                {!assignedCrewInOptions && form.assignedCrew && (
                  <option value={form.assignedCrew}>{form.assignedCrew} (not in list)</option>
                )}
                {crewListForSelect.map((c) => {
                  const name = getCrewName(c);
                  const role = getCrewRole(c);
                  const status = getCrewStatus(c);
                  return (
                    <option key={c._id || name} value={name}>
                      {name}{role ? ` - ${role}` : ""}{status ? ` [${status}]` : ""}
                    </option>
                  );
                })}
              </select>

              {/* Assigned Route */}
              <select
                name="assignedRoute"
                value={form.assignedRoute}
                onChange={(e) => setForm({ ...form, assignedRoute: e.target.value })}
                style={inputField}
                disabled={loadingOptions}
              >
                <option value="">{loadingOptions ? "Loading routes..." : "Select Route (optional)"}</option>
                {!assignedRouteInOptions && form.assignedRoute && (
                  <option value={form.assignedRoute}>{form.assignedRoute} (not in list)</option>
                )}
                {routeOptions.map((r) => (
                  <option key={r._id} value={r.routeName}>
                    {r.routeName}{r.routeNumber ? ` (${r.routeNumber})` : ""}
                  </option>
                ))}
              </select>

              {error && <div style={{ color: "red", marginBottom: 10 }}>{error}</div>}
              <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "1rem" }}>
                <button type="button" onClick={() => setShowModal(false)} style={cancelBtn}>Cancel</button>
                <button type="submit" style={saveBtn}>{editMode ? "Update" : "Save"}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
};

/* -------- Styles -------- */
const tableContainer = {
  borderRadius: "12px",
  overflowX: "auto",
  overflowY: "auto",
  maxHeight: "60vh",
  width: "100%",
  maxWidth: "100%",
  minWidth: 0,
  boxShadow: "0 0 10px rgba(0,0,0,0.05)",
  background: "#fff"
};

const proTable = {
  width: "100%",
  minWidth: 1100,
  borderCollapse: "separate",
  borderSpacing: 0,
  tableLayout: "fixed"
};

const thCell = {
  position: "sticky",
  top: 0,
  zIndex: 1,
  background: "#f8fafc",
  color: "#111827",
  textAlign: "left",
  padding: "12px 14px",
  borderBottom: "1px solid #e5e7eb",
  fontSize: 12,
  letterSpacing: 0.4,
  textTransform: "uppercase",
  fontWeight: 800
};

const tdCell = {
  padding: "12px 14px",
  fontSize: 14,
  borderBottom: "1px solid #f1f5f9",
  color: "#111827",
  verticalAlign: "middle"
};

const ellipsis = { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" };

const thBtn = {
  background: "transparent",
  border: "none",
  padding: 0,
  margin: 0,
  fontSize: 12,
  fontWeight: 800,
  letterSpacing: 0.4,
  textTransform: "uppercase",
  color: "#111827",
  cursor: "pointer"
};

const pagerBtn = {
  padding: "8px 12px",
  borderRadius: 8,
  border: "1px solid #e5e7eb",
  background: "#fff",
  cursor: "pointer"
};

const searchInput = {
  padding: "10px 12px",
  borderRadius: 8,
  border: "1px solid #e5e7eb",
  width: 280
};

const filterSelect = {
  padding: "10px 12px",
  borderRadius: 8,
  border: "1px solid #e5e7eb",
  background: "#fff"
};

const iconBtn = {
  background: "transparent",
  border: "1px solid #e5e7eb",
  borderRadius: 8,
  padding: 6,
  cursor: "pointer",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  color: "#111827"
};

const chip = {
  background: "#eef2ff",
  border: "1px solid #e0e7ff",
  color: "#3730a3",
  borderRadius: 999,
  padding: "2px 8px",
  fontSize: 12,
  fontWeight: 600
};

const chipSecondary = {
  background: "#ecfeff",
  border: "1px solid #cffafe",
  color: "#155e75",
  borderRadius: 999,
  padding: "2px 8px",
  fontSize: 12,
  fontWeight: 600
};

const addBtn = {
  padding: "10px 16px",
  borderRadius: "8px",
  background: "#0d6efd",
  color: "#fff",
  border: "none",
  fontWeight: 700,
  cursor: "pointer"
};

const exportBtn = {
  padding: "10px 16px",
  borderRadius: "8px",
  background: "#22c55e",
  color: "#fff",
  border: "none",
  fontWeight: 700,
  cursor: "pointer"
};

const archiveBtn = {
  padding: "10px 16px",
  borderRadius: "8px",
  background: "#f59e42",
  color: "#fff",
  border: "none",
  fontWeight: 700,
  cursor: "pointer"
};

const dangerBtn = {
  padding: "10px 16px",
  borderRadius: "8px",
  background: "#dc2626",
  color: "#fff",
  border: "none",
  fontWeight: 700,
  cursor: "pointer"
};

const cardTable = {
  background: "#fff",
  borderRadius: "12px",
  padding: "20px",
  boxShadow: "0 0 10px rgba(0,0,0,0.05)"
};

const inputField = {
  padding: "10px",
  width: "100%",
  marginBottom: "10px",
  borderRadius: "8px",
  border: "1px solid #e5e7eb",
  background: "#fff"
};

const smallBtn = {
  padding: "6px 10px",
  borderRadius: "6px",
  background: "#111827",
  color: "#fff",
  border: "none",
  fontWeight: 600,
  cursor: "pointer",
  fontSize: 12
};

const modalBackdrop = {
  position: "fixed",
  top: 0, left: 0, right: 0, bottom: 0,
  background: "rgba(0,0,0,0.4)",
  display: "flex",
  justifyContent: "center",
  alignItems: "center",
  zIndex: 100
};

const modalBox = {
  background: "#fff",
  borderRadius: "12px",
  padding: "24px",
  width: "440px",
  boxShadow: "0 10px 30px rgba(0,0,0,0.1)"
};

const saveBtn = {
  backgroundColor: "#0d6efd",
  padding: "10px 20px",
  color: "#fff",
  borderRadius: "8px",
  border: "none",
  fontWeight: 700
};

const cancelBtn = {
  backgroundColor: "#6b7280",
  padding: "10px 20px",
  color: "#fff",
  borderRadius: "8px",
  border: "none",
  fontWeight: 700
};

export default Buses;