import Sidebar from "./Sidebar";
import Topbar from "./Topbar";

const Layout = ({ children }) => {
  return (
    <div style={{ display: "flex", minHeight: "100vh", background: "#f5f6fa" }}>
      {/* Sidebar wrapper keeps fixed width and prevents squeezing */}
      <div style={{ width: 260, flexShrink: 0, background: "#fff", borderRight: "1px solid #e5e7eb" }}>
        <Sidebar />
      </div>

      {/* Main content column */}
      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", overflow: "hidden" }}>
        <Topbar />

        <main
          style={{
            flex: 1,
            minWidth: 0,       // <-- crucial: allow shrinking
            overflow: "hidden",// <-- keep internal sections scrollable
            padding: "2rem",
            backgroundColor: "#f5f6fa"
          }}
        >
          {children}
        </main>
      </div>
    </div>
  );
};

export default Layout;