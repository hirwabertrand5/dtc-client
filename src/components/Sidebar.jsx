import React from "react";
import { NavLink } from "react-router-dom";

// Icons
import { MdOutlineSpaceDashboard, MdOutlineRoute, MdOutlineSettings, MdOutlineAnalytics, MdOutlineSchedule } from "react-icons/md";
import { FiUsers, FiUser } from "react-icons/fi";
import { HiOutlineUserGroup } from "react-icons/hi";
import { FaBus } from "react-icons/fa";
import { RiPlayCircleLine } from "react-icons/ri";

const Sidebar = ({ user }) => {
  const currentUser = user || { name: "John Doe", role: "Admin", avatar: "https://i.pravatar.cc/40" };

  // Update to your actual logo in /public (e.g., /dtc-logo.png or /logo.svg)
  const logoSrc = "/dtc-logo.png";

  const colors = {
    bg: "#fbfbfe",        // subtle off-white that fits the overall UI
    border: "#e6e8ec",
    text: "#374151",
    textDark: "#111827",
    muted: "#6b7280",
    hover: "#f4f6fa",
    active: "#eceff5",    // pill-style active background
    accent: "#1a73e8"     // brand blue
  };

  const styles = {
    sidebar: {
      width: 260,
      background: colors.bg,
      borderRight: `1px solid ${colors.border}`,
      height: "100vh",
      position: "sticky",
      top: 0,
      display: "flex",
      flexDirection: "column",
      justifyContent: "space-between"
    },
    top: { padding: "18px 16px 8px" },

    // Brand area
    brandRow: {
      display: "flex",
      alignItems: "center",
      gap: 12,
      margin: "8px 8px 22px"
    },
    brandLogo: {
      width: 48,                 // bigger logo for visibility
      height: 48,
      borderRadius: 12,
      objectFit: "contain",
      background: "#eef2ff",
      border: "1px solid #e2e8ff",
      padding: 6,
      boxShadow: "0 6px 14px rgba(26,115,232,0.12)"
    },
    brandTextWrap: {
      display: "flex",
      flexDirection: "column",
      lineHeight: 1.05,
      whiteSpace: "nowrap"
    },
    brandTitle: {
      fontWeight: 800,
      fontSize: 18,
      color: colors.accent,
      letterSpacing: "-0.015em"
    },
    brandSubtitle: {
      fontWeight: 600,
      fontSize: 12.5,
      color: colors.text
    },

    // Nav
    nav: {
      display: "flex",
      flexDirection: "column",
      gap: 6,
      padding: "0 8px",
      overflowY: "auto",
      maxHeight: "calc(100vh - 160px)"
    },
    link: {
      display: "flex",
      alignItems: "center",
      gap: 12,
      padding: "10px 12px",
      margin: "2px 6px",
      borderRadius: 12,
      color: colors.text,
      textDecoration: "none",
      transition: "background 140ms ease, color 140ms ease"
    },
    linkHover: { background: colors.hover },
    linkActive: {
      background: colors.active,
      fontWeight: 600,
      color: colors.textDark
    },
    icon: {
      fontSize: "1.15rem",
      color: colors.muted
    },
    iconActive: {
      color: colors.accent
    },
    label: {
      whiteSpace: "nowrap",
      overflow: "hidden",
      textOverflow: "ellipsis"
    },

    // Footer user card
    footer: {
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 10,
      borderTop: `1px solid ${colors.border}`,
      padding: "14px 16px"
    },
    userBlock: { display: "flex", alignItems: "center", gap: 10 },
    avatar: {
      width: 40,
      height: 40,
      borderRadius: 999
    },
    userName: {
      fontWeight: 600,
      color: colors.textDark,
      lineHeight: 1.1
    },
    roleBadge: {
      display: "inline-block",
      fontSize: 11,
      padding: "2px 8px",
      borderRadius: 999,
      background: "#e7f0ff",
      color: "#2159d1",
      border: "1px solid #d6e6ff",
      marginTop: 2
    }
  };

  const menus = [
    { name: "Dashboard",       path: "/dashboard",   Icon: MdOutlineSpaceDashboard },
    { name: "Crew Management", path: "/crew",        Icon: FiUsers },
    { name: "Bus Management",  path: "/buses",       Icon: FaBus },
    { name: "Duty Scheduler",  path: "/duties",      Icon: MdOutlineSchedule },
    { name: "Route Planner",   path: "/routes",      Icon: MdOutlineRoute },
    { name: "Reports",         path: "/reports",     Icon: MdOutlineAnalytics },
    { name: "Admin Settings",  path: "/settings",    Icon: MdOutlineSettings },
    { name: "Users & Roles",   path: "/users",       Icon: HiOutlineUserGroup },
    { name: "Simulation",      path: "/simulation",  Icon: RiPlayCircleLine },
    { name: "Profile & Logout",path: "/profile",     Icon: FiUser }
  ];

  // Hover effect (inline)
  const [hovered, setHovered] = React.useState(null);

  return (
    <aside style={styles.sidebar}>
      <div style={styles.top}>
        {/* Brand with larger logo + two-line title */}
        <div style={styles.brandRow}>
          <img src={logoSrc} alt="DTC Logo" style={styles.brandLogo} loading="lazy" />
          <div style={styles.brandTextWrap}>
            <div style={styles.brandTitle}>DTC Automated</div>
            <div style={styles.brandSubtitle}>Bus Scheduling System</div>
          </div>
        </div>

        {/* Nav */}
        <nav style={styles.nav}>
          {menus.map(({ name, path, Icon }) => (
            <NavLink
              key={path}
              to={path}
              end={path === "/dashboard"}
              style={({ isActive }) => ({
                ...styles.link,
                ...(isActive ? styles.linkActive : {}),
                ...(!isActive && hovered === path ? styles.linkHover : {})
              })}
              onMouseEnter={() => setHovered(path)}
              onMouseLeave={() => setHovered(null)}
            >
              {({ isActive }) => (
                <>
                  <Icon style={isActive ? { ...styles.icon, ...styles.iconActive } : styles.icon} />
                  <span style={styles.label}>{name}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>
      </div>

      {/* Footer user card */}
      <div style={styles.footer}>
        <div style={styles.userBlock}>
          <img src={currentUser.avatar} alt="Profile" style={styles.avatar} />
          <div>
            <div style={styles.userName}>{currentUser.name}</div>
            <span style={styles.roleBadge}>{currentUser.role}</span>
          </div>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;