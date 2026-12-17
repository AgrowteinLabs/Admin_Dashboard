import { useContext, useEffect, useRef } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  MdOutlineClose,
  MdOutlineDashboard,
  MdOutlineDevices,
  MdOutlineSystemUpdateAlt,
  MdOutlinePeople,
  MdOutlineInventory2,
  MdOutlineSensors,
  MdOutlineSupportAgent,
  MdOutlineRateReview,
  MdOutlineNotificationsActive,
  MdOutlineHistory,
  MdOutlinePerson,
  MdOutlineLogout,
} from "react-icons/md";
import LogoLeaf from "../../assets/images/Logo_leaf.png";
import { SidebarContext } from "../../context/SidebarContext";
import { useAuth } from "../../context/AuthContext";
import "./Sidebar.scss";

const NAV_GROUPS = [
  {
    label: "Operations",
    items: [
      { to: "/", label: "Overview", icon: MdOutlineDashboard, end: true },
      { to: "/devices", label: "Fleet & Devices", icon: MdOutlineDevices },
      { to: "/ota", label: "Firmware & OTA", icon: MdOutlineSystemUpdateAlt },
    ],
  },
  {
    label: "Users & Catalog",
    items: [
      { to: "/users", label: "Users & Sessions", icon: MdOutlinePeople },
      { to: "/products", label: "Product Catalog", icon: MdOutlineInventory2 },
      { to: "/sensors", label: "Sensor Catalog", icon: MdOutlineSensors },
    ],
  },
  {
    label: "Support & Governance",
    items: [
      { to: "/enquiries", label: "Enquiries", icon: MdOutlineSupportAgent },
      { to: "/feedback", label: "Feedback", icon: MdOutlineRateReview },
      { to: "/notifications", label: "Push Notifications", icon: MdOutlineNotificationsActive },
      { to: "/audit-logs", label: "Audit Logs", icon: MdOutlineHistory },
    ],
  },
];

const Sidebar = () => {
  const { isSidebarOpen, closeSidebar } = useContext(SidebarContext);
  const { logout } = useAuth();
  const navigate = useNavigate();
  const sidebarRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (
        isSidebarOpen &&
        sidebarRef.current &&
        !sidebarRef.current.contains(e.target)
      ) {
        closeSidebar();
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [isSidebarOpen, closeSidebar]);

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <>
      {isSidebarOpen && <div className="sidebar-backdrop" onClick={closeSidebar} />}
      <aside
        ref={sidebarRef}
        className={`admin-sidebar ${isSidebarOpen ? "is-open" : ""}`}
      >
        <div className="sidebar-header">
          <NavLink to="/" className="brand-link" onClick={closeSidebar}>
            <img src={LogoLeaf} alt="Agrowtein" className="brand-logo" />
            <div>
              <div className="brand-name">AGROWTEIN</div>
              <div className="brand-sub">Admin Console</div>
            </div>
          </NavLink>
          <button
            type="button"
            className="sidebar-close"
            onClick={closeSidebar}
            aria-label="Close navigation"
          >
            <MdOutlineClose size={20} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className="nav-group">
              <div className="nav-group-label">{group.label}</div>
              <ul className="nav-list">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        end={item.end}
                        onClick={closeSidebar}
                        className={({ isActive }) =>
                          `nav-item ${isActive ? "active" : ""}`
                        }
                      >
                        <Icon size={18} />
                        <span>{item.label}</span>
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <NavLink
            to="/profile"
            onClick={closeSidebar}
            className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
          >
            <MdOutlinePerson size={18} />
            <span>Profile</span>
          </NavLink>
          <button type="button" className="nav-item logout-btn" onClick={handleLogout}>
            <MdOutlineLogout size={18} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
