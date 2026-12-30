import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { MdSpaceDashboard,
  MdOutlinePeople,
  MdOutlineDevices,
  MdOutlineBolt,
  MdOutlineSchedule,
  MdRefresh,
  MdAdd,
  MdOutlineNotificationsActive,
  MdOutlineSupportAgent,
  MdOutlineHistory,
} from "react-icons/md";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { getPlatformOverview } from "../../api/adminOverviewApi";
import { extractErrorMessage } from "../../api/apiClient";
import PageHeader from "../../components/common/PageHeader";
import StatCard from "../../components/common/StatCard";
import StatusBadge from "../../components/common/StatusBadge";

const formatUptime = (seconds) => {
  if (typeof seconds !== "number" || Number.isNaN(seconds)) return "—";
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return `${d}d ${h}h ${m}m`;
};

const OverviewPage = () => {
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadOverview = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const data = await getPlatformOverview();
      setOverview(data);
    } catch (err) {
      setError(extractErrorMessage(err, "Failed to load platform overview."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const users = overview?.users || {};
  const devices = overview?.devices || {};
  const commands24h = overview?.commands24h || {};
  const automation = overview?.automation || {};
  const services = overview?.services || {};
  const billing = devices.billingBreakdown || {};

  const billingChartData = Object.entries(billing).map(([name, count]) => ({
    name: name.replace(/_/g, " "),
    count: Number(count) || 0,
  }));

  const commandChartData = Object.entries(commands24h)
    .filter(([k]) => k !== "total")
    .map(([status, count]) => ({
      status,
      count: Number(count) || 0,
    }));

  const totalUsers = users.total ?? users.count ?? Object.values(users).reduce((a, b) => (typeof b === "number" ? a + b : a), 0);
  const totalDevices = devices.total ?? ((devices.online || 0) + (devices.offline || 0));
  const totalCommands = commands24h.total ?? commandChartData.reduce((s, d) => s + d.count, 0);

  return (
    <div>
      <PageHeader
        icon={<MdSpaceDashboard aria-hidden="true" />}
        tone="overview"
        title="Platform Overview"
        subtitle="Monitor fleet health, user activity, recent commands, and billing status."
        actions={
          <button type="button" className="btn btn-secondary" onClick={loadOverview} disabled={loading}>
            <MdRefresh size={16} />
            {loading ? "Refreshing..." : "Refresh"}
          </button>
        }
      />

      {error && (
        <div className="card" style={{ borderColor: "var(--red-color)", color: "var(--red-color)", marginBottom: 16 }}>
          {error}
        </div>
      )}

      {/* KPI Row */}
      <div className="grid-4" style={{ marginBottom: 20 }}>
        <StatCard
          title="Total Users"
          value={loading ? "…" : totalUsers}
          subtitle={
            users.admins !== undefined
              ? `${users.admins} admins • ${users.suspended ?? 0} suspended`
              : "Registered accounts"
          }
          icon={<MdOutlinePeople size={22} />}
          accent="blue"
        />
        <StatCard
          title="Fleet Devices"
          value={loading ? "…" : totalDevices}
          subtitle={`${devices.online ?? 0} online • ${devices.offline ?? 0} offline (10m window)`}
          icon={<MdOutlineDevices size={22} />}
          accent="primary"
        />
        <StatCard
          title="Commands (24h)"
          value={loading ? "…" : totalCommands}
          subtitle={
            commands24h.failed !== undefined
              ? `${commands24h.acked ?? commands24h.success ?? 0} ok • ${commands24h.failed} failed`
              : "Last 24 hours"
          }
          icon={<MdOutlineBolt size={22} />}
          accent="orange"
        />
        <StatCard
          title="Automation"
          value={loading ? "…" : (automation.activeSchedules ?? automation.schedules ?? 0)}
          subtitle={`Active timers: ${automation.activeTimers ?? automation.timers ?? 0}`}
          icon={<MdOutlineSchedule size={22} />}
          accent="purple"
        />
      </div>

      {/* Charts & Service Health */}
      <div className="grid-2" style={{ marginBottom: 20 }}>
        <div className="card">
          <div className="card-header">
            <h2>Device Billing Breakdown</h2>
            <Link to="/devices" className="link-primary" style={{ fontSize: 12.5 }}>
              Manage Fleet →
            </Link>
          </div>
          {billingChartData.length > 0 ? (
            <div style={{ width: "100%", height: 220 }}>
              <ResponsiveContainer>
                <BarChart data={billingChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: "var(--text-secondary)" }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "var(--text-secondary)" }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#03856d" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="text-muted" style={{ padding: "24px 0" }}>
              No billing breakdown data available.
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h2>24h Command Breakdown & Services</h2>
            <StatusBadge
              status={services.mqttConnected ? "online" : "offline"}
              label={services.mqttConnected ? "MQTT Connected" : "MQTT Offline"}
            />
          </div>

          <div style={{ display: "grid", gap: 10, marginBottom: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
              <span className="text-muted">Backend Uptime</span>
              <strong>{formatUptime(services.uptimeSeconds)}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
              <span className="text-muted">Claimed / Unclaimed Devices</span>
              <strong>
                {devices.claimed ?? "—"} / {devices.unclaimed ?? "—"}
              </strong>
            </div>
          </div>

          {commandChartData.length > 0 ? (
            <div style={{ width: "100%", height: 160 }}>
              <ResponsiveContainer>
                <BarChart data={commandChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                  <XAxis dataKey="status" tick={{ fontSize: 12, fill: "var(--text-secondary)" }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "var(--text-secondary)" }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="text-muted" style={{ fontSize: 13 }}>
              No 24h command status breakdown reported.
            </div>
          )}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="card">
        <div className="card-header">
          <h2>Quick Operations</h2>
        </div>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          <Link to="/devices" className="btn btn-primary">
            <MdAdd size={16} /> Fleet & Pre-Provisioning
          </Link>
          <Link to="/notifications" className="btn btn-secondary">
            <MdOutlineNotificationsActive size={16} /> Send Push Notification
          </Link>
          <Link to="/enquiries" className="btn btn-secondary">
            <MdOutlineSupportAgent size={16} /> Support Enquiries
          </Link>
          <Link to="/audit-logs" className="btn btn-secondary">
            <MdOutlineHistory size={16} /> Audit Logs
          </Link>
        </div>
      </div>
    </div>
  );
};

export default OverviewPage;
