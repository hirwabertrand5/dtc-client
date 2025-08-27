import Layout from "../components/Layout";
import { useState, useEffect, useMemo } from "react";
import { FiEdit, FiArchive, FiCopy, FiRotateCcw, FiTrash2 } from "react-icons/fi";
import axios from "axios";
import { jwtDecode } from "jwt-decode";
import { ToastContainer, toast } from "react-toastify";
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

const QUAL_OPTIONS = ["Standard", "Mini", "AC", "EV", "Articulated"];

const getStatusStyle = (status) => {
  let base = {
    padding: "4px 10px",
    borderRadius: "999px",
    fontSize: "12px",
    fontWeight: "700",
    color: "#fff",
    display: "inline-block",
  };
  if (status === "Available") return { ...base, backgroundColor: "#22c55e" };
  if (status === "On Duty") return { ...base, backgroundColor: "#0d6efd" };
  if (status === "Resting") return { ...base, backgroundColor: "#9ca3af" };
  return { ...base, backgroundColor: "#6b7280" };
};

const qualChipStyle = (q) => {
  const base = { padding: "2px 8px", borderRadius: 999, fontSize: 12, fontWeight: 600, marginRight: 6, display: "inline-block" };
  switch (q) {
    case "AC": return { ...base, background: "#eef2ff", color: "#3730a3", border: "1px solid #e0e7ff" };
    case "EV": return { ...base, background: "#ecfeff", color: "#155e75", border: "1px solid #cffafe" };
    case "Mini": return { ...base, background: "#fff7ed", color: "#7c2d12", border: "1px solid #fed7aa" };
    case "Articulated": return { ...base, background: "#fef2f2", color: "#7f1d1d", border: "1px solid #fecaca" };
    default: return { ...base, background: "#f3f4f6", color: "#111827", border: "1px solid #e5e7eb" }; // Standard
  }
};

const Crew = () => {
  const [crewData, setCrewData] = useState([]);
  const [archivedCrew, setArchivedCrew] = useState([]);
  const [showArchived, setShowArchived] = useState(false);

  const [showModal, setShowModal] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [editId, setEditId] = useState(null);

  const [form, setForm] = useState({
    name: "",
    role: "Driver",
    status: "Available",
    avatar: null,
    qualifications: [] // NEW
  });
  const [error, setError] = useState("");

  // Table UX state
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [sortField, setSortField] = useState("name");
  const [sortDir, setSortDir] = useState("asc"); // "asc" | "desc"

  useEffect(() => {
    if (!showArchived) fetchCrew();
    // eslint-disable-next-line
  }, [page, pageSize, showArchived, search, roleFilter, statusFilter]);

  const fetchCrew = async () => {
    try {
      const token = localStorage.getItem("token");
      const params = new URLSearchParams({
        page: String(page),
        limit: String(pageSize),
        search: search || "",
        role: roleFilter !== "All" ? roleFilter : "",
        status: statusFilter !== "All" ? statusFilter : ""
      });
      const res = await axios.get(`/api/crew?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const rows = Array.isArray(res.data.data) ? res.data.data : (Array.isArray(res.data) ? res.data : []);
      setCrewData(rows);
      setTotalPages(res.data.totalPages || 1);
    } catch (err) {
      toast.error("Failed to fetch crew");
    }
  };

  const fetchArchivedCrew = async () => {
    try {
      const token = localStorage.getItem("token");
      const res = await axios.get("/api/crew/archived", {
        headers: { Authorization: `Bearer ${token}` }
      });
      setArchivedCrew(Array.isArray(res.data) ? res.data : []);
      setShowArchived(true);
    } catch (err) {
      toast.error("Failed to fetch archived crew");
    }
  };

  // Open modal for add or edit
  const openModal = (crew = null) => {
    setError("");
    if (crew) {
      setEditMode(true);
      setEditId(crew._id);
      setForm({
        name: crew.name,
        role: crew.role,
        status: crew.status,
        avatar: crew.avatar || null,
        qualifications: Array.isArray(crew.qualifications) ? crew.qualifications : []
      });
    } else {
      setEditMode(false);
      setEditId(null);
      setForm({
        name: "",
        role: "Driver",
        status: "Available",
        avatar: null,
        qualifications: []
      });
    }
    setShowModal(true);
  };

  // Add or update crew
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      const token = localStorage.getItem("token");
      const formData = new FormData();
      formData.append("name", form.name);
      formData.append("role", form.role);
      formData.append("status", form.status);
      // send as JSON string (backend parses)
      formData.append("qualifications", JSON.stringify(form.qualifications));
      if (form.avatar && typeof form.avatar !== "string") {
        formData.append("avatar", form.avatar);
      }
      if (editMode) {
        await axios.put(`/api/crew/${editId}`, formData, {
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "multipart/form-data" }
        });
        toast.success("Crew updated!");
      } else {
        await axios.post("/api/crew", formData, {
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "multipart/form-data" }
        });
        toast.success("Crew added!");
      }
      setShowModal(false);
      setForm({ name: "", role: "Driver", status: "Available", avatar: null, qualifications: [] });
      fetchCrew();
    } catch (err) {
      setError(err.response?.data?.error || "Failed to save crew");
      toast.error(err.response?.data?.error || "Failed to save crew");
    }
  };

  const toggleQualification = (q) => {
    setForm(f => {
      const has = f.qualifications.includes(q);
      return { ...f, qualifications: has ? f.qualifications.filter(x => x !== q) : [...f.qualifications, q] };
    });
  };

  // Archive / Restore / Delete
  const handleArchive = async (id) => {
    if (!window.confirm("Archive this crew member?")) return;
    try {
      const token = localStorage.getItem("token");
      await axios.delete(`/api/crew/${id}`, { headers: { Authorization: `Bearer ${token}` } });
      toast.success("Crew archived!");
      fetchCrew();
    } catch (err) {
      toast.error(err.response?.data?.error || "Failed to archive crew");
    }
  };
  const handleRestore = async (id) => {
    try {
      const token = localStorage.getItem("token");
      await axios.put(`/api/crew/restore/${id}`, {}, { headers: { Authorization: `Bearer ${token}` } });
      toast.success("Crew restored");
      fetchArchivedCrew();
    } catch {
      toast.error("Failed to restore crew");
    }
  };
  const handleDeletePermanent = async (id) => {
    if (!window.confirm("Permanently delete this archived crew? This cannot be undone.")) return;
    try {
      const token = localStorage.getItem("token");
      await axios.delete(`/api/crew/archived/${id}`, { headers: { Authorization: `Bearer ${token}` } });
      toast.success("Deleted");
      setArchivedCrew(prev => prev.filter(c => c._id !== id));
    } catch {
      toast.error("Failed to delete");
    }
  };
  const handleClearArchived = async () => {
    if (!window.confirm("Are you sure you want to permanently delete all archived crew? This cannot be undone!")) return;
    try {
      const token = localStorage.getItem("token");
      await axios.delete("/api/crew/archived/clear", { headers: { Authorization: `Bearer ${token}` } });
      toast.success("All archived crew deleted!");
      setShowArchived(false);
      fetchCrew();
    } catch (err) {
      toast.error("Failed to clear archived crew");
    }
  };

  const handleExport = async () => {
    try {
      const token = localStorage.getItem("token");
      const res = await axios.get("/api/crew/export", {
        headers: { Authorization: `Bearer ${token}` },
        responseType: "blob"
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", "crew_export.csv");
      document.body.appendChild(link);
      link.click();
      link.remove();
      toast.success("Exported CSV!");
    } catch {
      toast.error("Failed to export CSV");
    }
  };

  const copyToClipboard = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Copied!");
    } catch {
      toast.error("Copy failed");
    }
  };

  // Client-side filter + sort for current page data
  const filteredSortedRows = useMemo(() => {
    let rows = [...crewData];
    if (search.trim()) {
      const q = search.toLowerCase();
      rows = rows.filter(r =>
        (r.name || "").toLowerCase().includes(q) ||
        (r.role || "").toLowerCase().includes(q) ||
        (r.status || "").toLowerCase().includes(q) ||
        (Array.isArray(r.qualifications) ? r.qualifications.join(',').toLowerCase().includes(q) : false) ||
        (r.crewId || r._id || "").toString().toLowerCase().includes(q)
      );
    }
    if (roleFilter !== "All") rows = rows.filter(r => r.role === roleFilter);
    if (statusFilter !== "All") rows = rows.filter(r => r.status === statusFilter);

    rows.sort((a, b) => {
      const dir = sortDir === "asc" ? 1 : -1;
      const va = (a[sortField] ?? "").toString().toLowerCase();
      const vb = (b[sortField] ?? "").toString().toLowerCase();
      if (va < vb) return -1 * dir;
      if (va > vb) return 1 * dir;
      return 0;
    });
    return rows;
  }, [crewData, search, roleFilter, statusFilter, sortField, sortDir]);

  const toggleSort = (field) => {
    if (sortField === field) setSortDir(d => (d === "asc" ? "desc" : "asc"));
    else { setSortField(field); setSortDir("asc"); }
  };

  const SortLabel = ({ field, label }) => (
    <button onClick={() => toggleSort(field)} style={thBtn} title={`Sort by ${label}`} type="button">
      {label} {sortField === field ? (sortDir === "asc" ? "▲" : "▼") : ""}
    </button>
  );

  return (
    <Layout>
      <ToastContainer position="top-right" autoClose={3000} />
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem", flexWrap: "wrap", gap: 8 }}>
        <h2 style={{ fontWeight: 700, margin: 0 }}>Crew Management</h2>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <input placeholder="Search name, ID, role, status..." value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} style={searchInput} />
          <select value={roleFilter} onChange={(e) => { setRoleFilter(e.target.value); setPage(1); }} style={filterSelect}>
            <option value="All">All Roles</option>
            <option value="Driver">Driver</option>
            <option value="Conductor">Conductor</option>
          </select>
          <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} style={filterSelect}>
            <option value="All">All Status</option>
            <option value="Available">Available</option>
            <option value="Resting">Resting</option>
            <option value="On Duty">On Duty</option>
          </select>
          <select value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }} style={filterSelect}>
            <option value={10}>10 / page</option>
            <option value={20}>20 / page</option>
            <option value={50}>50 / page</option>
          </select>

          {userRole === "Admin" && (
            <>
              <button onClick={() => openModal()} style={addBtn}>+ Add Crew</button>
              <button onClick={handleExport} style={exportBtn}>Export CSV</button>
              <button onClick={fetchArchivedCrew} style={archiveBtn}>View Archived</button>
            </>
          )}
        </div>
      </div>

      {userRole !== "Admin" && (
        <div style={{ color: "#6b7280", marginBottom: 10 }}>
          You have view-only access to crew data.
        </div>
      )}

      {!showArchived && (
        <>
          <div style={tableContainer}>
            <table style={proTable}>
              <thead>
                <tr>
                  <th style={{ ...thCell, minWidth: 300, width: 320, left: 0, position: "sticky", zIndex: 2 }}>
                    <SortLabel field="name" label="Name" />
                  </th>
                  <th style={{ ...thCell, minWidth: 140, width: 160 }}>ID</th>
                  <th style={{ ...thCell, minWidth: 120, width: 140 }}>
                    <SortLabel field="role" label="Role" />
                  </th>
                  <th style={{ ...thCell, minWidth: 220, width: 240 }}>Qualifications</th>
                  <th style={{ ...thCell, minWidth: 140, width: 160 }}>
                    <SortLabel field="status" label="Status" />
                  </th>
                  <th style={{ ...thCell, minWidth: 200, width: 220 }}>Created By</th>
                  <th style={{ ...thCell, minWidth: 200, width: 220 }}>Updated By</th>
                  <th style={{ ...thCell, minWidth: 140, width: 160, textAlign: "center" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredSortedRows.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: "center", padding: 24, color: "#6b7280" }}>
                      No crew found.
                    </td>
                  </tr>
                ) : (
                  filteredSortedRows.map((crew, idx) => {
                    const bg = idx % 2 === 0 ? "#fff" : "#fafafa";
                    const idText = crew.crewId || crew._id;
                    const avatarSrc = crew.avatar
                      ? (crew.avatar.startsWith("/uploads") ? `http://localhost:5000${crew.avatar}` : crew.avatar)
                      : "https://i.pravatar.cc/120";
                    return (
                      <tr key={crew._id} style={{ background: bg, borderBottom: "1px solid #eee" }}>
                        <td style={{ ...tdCell, minWidth: 300, width: 320, left: 0, position: "sticky", background: bg, zIndex: 1 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                            <img src={avatarSrc} alt="avatar" style={avatarStyle} />
                            <div>
                              <div style={{ fontWeight: 700, ...ellipsis }} title={crew.name}>{crew.name}</div>
                              <div style={{ fontSize: 12, color: "#6b7280" }}>{crew.role}</div>
                            </div>
                          </div>
                        </td>
                        <td style={{ ...tdCell, ...ellipsis }} title={idText}>
                          <span>{idText}</span>
                          <button type="button" onClick={() => copyToClipboard(idText)} style={iconBtn} title="Copy ID">
                            <FiCopy />
                          </button>
                        </td>
                        <td style={{ ...tdCell, ...ellipsis }} title={crew.role}>{crew.role}</td>
                        <td style={{ ...tdCell }}>
                          {Array.isArray(crew.qualifications) && crew.qualifications.length > 0
                            ? crew.qualifications.map(q => <span key={q} style={qualChipStyle(q)}>{q}</span>)
                            : <span style={{ color: "#9ca3af", fontSize: 12 }}>—</span>}
                        </td>
                        <td style={tdCell}><span style={getStatusStyle(crew.status)}>{crew.status}</span></td>
                        <td style={{ ...tdCell, ...ellipsis }} title={crew.createdBy || "-"}>{crew.createdBy || "-"}</td>
                        <td style={{ ...tdCell, ...ellipsis }} title={crew.updatedBy || "-"}>{crew.updatedBy || "-"}</td>
                        <td style={{ ...tdCell, textAlign: "center" }}>
                          {userRole === "Admin" ? (
                            <div style={{ display: "flex", justifyContent: "center", gap: 10 }}>
                              <button type="button" style={iconBtn} onClick={() => openModal(crew)} title="Edit">
                                <FiEdit />
                              </button>
                              <button type="button" style={{ ...iconBtn, color: "#dc2626" }} onClick={() => handleArchive(crew._id)} title="Archive">
                                <FiArchive />
                              </button>
                            </div>
                          ) : (
                            <div style={{ color: "#9ca3af" }}>No permission</div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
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

      {/* Archived Crew Table */}
      {showArchived && (
        <div style={{ ...cardTable, paddingTop: 12 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
            <h3 style={{ margin: 0 }}>Archived Crew</h3>
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={() => setShowArchived(false)} style={cancelBtn}>Back</button>
              <button onClick={handleClearArchived} style={dangerBtn}>Clear All</button>
            </div>
          </div>
          <div style={tableContainer}>
            <table style={proTable}>
              <thead>
                <tr>
                  <th style={{ ...thCell, minWidth: 300, width: 320 }}>Name</th>
                  <th style={{ ...thCell, minWidth: 140, width: 160 }}>ID</th>
                  <th style={{ ...thCell, minWidth: 120, width: 140 }}>Role</th>
                  <th style={{ ...thCell, minWidth: 140, width: 160 }}>Status</th>
                  <th style={{ ...thCell, minWidth: 200, width: 220 }}>Archived By</th>
                  <th style={{ ...thCell, minWidth: 200, width: 220 }}>Archived At</th>
                  <th style={{ ...thCell, minWidth: 160, width: 180, textAlign: "center" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {archivedCrew.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ textAlign: "center", padding: 24, color: "#6b7280" }}>
                      No archived crew.
                    </td>
                  </tr>
                ) : archivedCrew.map((crew, idx) => (
                  <tr key={crew._id} style={{ background: idx % 2 === 0 ? "#fff" : "#fafafa", borderBottom: "1px solid #eee" }}>
                    <td style={{ ...tdCell, ...ellipsis }} title={crew.name}>{crew.name}</td>
                    <td style={{ ...tdCell, ...ellipsis }} title={crew.crewId || crew._id}>{crew.crewId || crew._id}</td>
                    <td style={{ ...tdCell, ...ellipsis }} title={crew.role}>{crew.role}</td>
                    <td style={{ ...tdCell, ...ellipsis }} title={crew.status}>{crew.status}</td>
                    <td style={{ ...tdCell, ...ellipsis }} title={crew.updatedBy || "-"}>{crew.updatedBy || "-"}</td>
                    <td style={{ ...tdCell, ...ellipsis }} title={new Date(crew.updatedAt).toLocaleString()}>
                      {new Date(crew.updatedAt).toLocaleString()}
                    </td>
                    <td style={{ ...tdCell, textAlign: "center" }}>
                      <div style={{ display: "flex", justifyContent: "center", gap: 10 }}>
                        <button type="button" style={iconBtn} onClick={() => handleRestore(crew._id)} title="Restore">
                          <FiRotateCcw />
                        </button>
                        <button type="button" style={{ ...iconBtn, color: "#dc2626" }} onClick={() => handleDeletePermanent(crew._id)} title="Delete permanently">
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
            <h3 style={{ marginBottom: "1rem" }}>{editMode ? "Edit Crew" : "Add New Crew"}</h3>
            <form onSubmit={handleSubmit}>
              <input name="name" placeholder="Full Name" value={form.name} required style={inputField} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              <input type="file" accept="image/*" style={inputField} onChange={e => setForm({ ...form, avatar: e.target.files[0] })} />
              {editMode && form.avatar && typeof form.avatar === "string" && (
                <img src={form.avatar.startsWith("/uploads") ? `http://localhost:5000${form.avatar}` : form.avatar} alt="Current" style={{ width: 60, height: 60, borderRadius: 8, marginBottom: 10, objectFit: "cover" }} />
              )}
              <div style={{ display: "flex", gap: 8 }}>
                <select name="role" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} style={{ ...inputField, flex: 1 }}>
                  <option>Driver</option>
                  <option>Conductor</option>
                </select>
                <select name="status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} style={{ ...inputField, flex: 1 }}>
                  <option>Available</option>
                  <option>Resting</option>
                  <option>On Duty</option>
                </select>
              </div>

              {/* NEW: Qualifications */}
              <div style={{ marginTop: 8 }}>
                <div style={{ fontWeight: 600, marginBottom: 6 }}>Qualifications (for Drivers)</div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                  {QUAL_OPTIONS.map(q => (
                    <label key={q} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, border: "1px solid #e5e7eb", borderRadius: 8, padding: "6px 10px", background: "#fff" }}>
                      <input type="checkbox" checked={form.qualifications.includes(q)} onChange={() => toggleQualification(q)} />
                      {q}
                    </label>
                  ))}
                </div>
                <div style={{ color: "#6b7280", fontSize: 12, marginTop: 6 }}>
                  Tip: leave empty to allow this driver on any route type (AC/EV checks are lenient if not set).
                </div>
              </div>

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

/* ---------- Styles ---------- */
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
  minWidth: 1200,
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

const ellipsis = {
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap"
};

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
  width: 260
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

const avatarStyle = {
  width: 40, height: 40, borderRadius: "50%", objectFit: "cover"
};

const inputField = {
  padding: "10px",
  width: "100%",
  marginBottom: "10px",
  borderRadius: "8px",
  border: "1px solid " + "#e5e7eb",
  background: "#fff"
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

export default Crew;