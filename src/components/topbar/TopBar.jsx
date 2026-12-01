import { useContext, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { MdMenu, MdOutlineDarkMode, MdOutlineLightMode, MdCircle } from "react-icons/md";
import { SidebarContext } from "../../context/SidebarContext";
import { ThemeContext } from "../../context/ThemeContext";
import { useAuth } from "../../context/AuthContext";
import { LIGHT_THEME } from "../../constants/themeConstants";
import { getPlatformOverview } from "../../api/adminOverviewApi";
import "./TopBar.scss";

const formatUptime = (seconds) => {
  if (typeof seconds !== "number" || Number.isNaN(seconds)) return null;
  const days = Math.floor(seconds / 86400);
  const hrs = Math.floor((seconds % 86400) / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (days > 0) return `${days}d ${hrs}h`;
  if (hrs > 0) return `${hrs}h ${mins}m`;
  return `${mins}m`;
};

const TopBar = () => {
  const { toggleSidebar } = useContext(SidebarContext);
  const { theme, toggleTheme } = useContext(ThemeContext);
  const { user } = useAuth();
  const [services, setServices] = useState(null);

  useEffect(() => {
    let active = true;
    const loadHealth = async () => {
      try {
        const data = await getPlatformOverview();
        if (active && data?.services) {
          setServices(data.services);
        }
      } catch {
        // Ignore background health poll errors
      }
    };
    loadHealth();
    const timer = setInterval(loadHealth, 60000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const mqttUp = services?.mqttConnected;
  const uptimeText = formatUptime(services?.uptimeSeconds);

  return (
    <header className="admin-topbar">
      <div className="topbar-left">
        <button
          type="button"
          className="menu-toggle-btn"
          onClick={toggleSidebar}
          aria-label="Open menu"
        >
          <MdMenu size={22} />
        </button>

        {services && (
          <div className="health-pill" title="Platform service status">
            <MdCircle
              size={9}
              style={{ color: mqttUp ? "var(--green-color)" : "var(--red-color)" }}
            />
            <span>MQTT {mqttUp ? "Connected" : "Disconnected"}</span>
            {uptimeText && <span className="health-sep">• Uptime {uptimeText}</span>}
          </div>
        )}
      </div>

      <div className="topbar-right">
        <button
          type="button"
          className="btn-icon"
          onClick={toggleTheme}
          title="Toggle color theme"
          aria-label="Toggle color theme"
        >
          {theme === LIGHT_THEME ? <MdOutlineDarkMode size={18} /> : <MdOutlineLightMode size={18} />}
        </button>

        <Link to="/profile" className="admin-chip">
          <div className="admin-avatar">
            {(user?.fullName || user?.email || "A").charAt(0).toUpperCase()}
          </div>
          <div className="admin-meta">
            <span className="admin-name">{user?.fullName || "Administrator"}</span>
            <span className="admin-role">{user?.role || "admin"}</span>
          </div>
        </Link>
      </div>
    </header>
  );
};

export default TopBar;
