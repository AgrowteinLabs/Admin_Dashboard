import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { MdRouter,
  MdArrowBack,
  MdRefresh,
  MdPowerSettingsNew,
  MdDeleteOutline,
  MdSave,
} from "react-icons/md";
import { toast } from "react-toastify";
import {
  getDeviceDiagnostics,
  getDeviceTelemetry,
  sendDeviceCommand,
  deleteDeviceSchedule,
  getDeviceBillingStatus,
  updateDeviceBillingStatus,
} from "../../api/adminDevicesApi";
import { extractErrorMessage } from "../../api/apiClient";
import PageHeader from "../../components/common/PageHeader";
import StatusBadge from "../../components/common/StatusBadge";
import DeviceConfigurationModal from "./DeviceConfigurationModal";
import ConfirmDialog from "../../components/common/ConfirmDialog";

const DeviceDetailPage = () => {
  const { uid } = useParams();
  const decodedUid = decodeURIComponent(uid || "");

  const [editingConfiguration, setEditingConfiguration] = useState(false);
  const [diagnostics, setDiagnostics] = useState(null);
  const [telemetry, setTelemetry] = useState([]);
  const [billingForm, setBillingForm] = useState({
    billingStatus: "ACTIVE",
    holdType: "",
    reason: "",
  });
  const [loading, setLoading] = useState(true);
  const [commandingPin, setCommandingPin] = useState("");
  const [savingBilling, setSavingBilling] = useState(false);
  const [deleteScheduleId, setDeleteScheduleId] = useState("");
  const [deletingSchedule, setDeletingSchedule] = useState(false);

  const loadAll = useCallback(async () => {
    if (!decodedUid) return;
    try {
      setLoading(true);
      const [diagRes, telRes, billRes] = await Promise.allSettled([
        getDeviceDiagnostics(decodedUid),
        getDeviceTelemetry(decodedUid, 25),
        getDeviceBillingStatus(decodedUid),
      ]);

      if (diagRes.status === "fulfilled") {
        setDiagnostics(diagRes.value);
      } else {
        toast.error(extractErrorMessage(diagRes.reason, "Failed to load diagnostics."));
      }

      if (telRes.status === "fulfilled") {
        const rows = telRes.value?.telemetry || telRes.value?.rows || telRes.value || [];
        setTelemetry(Array.isArray(rows) ? rows : []);
      }

      if (billRes.status === "fulfilled" && billRes.value) {
        setBillingForm({
          billingStatus: billRes.value.billingStatus || "ACTIVE",
          holdType: billRes.value.holdType || "",
          reason: billRes.value.reason || "",
        });
      }
    } finally {
      setLoading(false);
    }
  }, [decodedUid]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleCommand = async (pin, state) => {
    try {
      setCommandingPin(pin);
      await sendDeviceCommand(decodedUid, { pin, state });
      toast.success(`Sent ${pin} -> ${state}`);
      loadAll();
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to send command."));
    } finally {
      setCommandingPin("");
    }
  };

  const handleDeleteSchedule = (scheduleId) => {
    setDeleteScheduleId(scheduleId);
  };

  const confirmDeleteSchedule = async () => {
    if (!deleteScheduleId) return;
    try {
      setDeletingSchedule(true);
      await deleteDeviceSchedule(decodedUid, deleteScheduleId);
      toast.success("Schedule deleted.");
      setDeleteScheduleId("");
      loadAll();
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to delete schedule."));
    } finally {
      setDeletingSchedule(false);
    }
  };

  const handleBillingSave = async (e) => {
    e.preventDefault();
    try {
      setSavingBilling(true);
      await updateDeviceBillingStatus(decodedUid, billingForm);
      toast.success("Billing status updated.");
      loadAll();
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to update billing status."));
    } finally {
      setSavingBilling(false);
    }
  };

  const deviceMeta = diagnostics?.device || diagnostics || {};
  const controls = diagnostics?.controls || deviceMeta.controls || [];
  const sensors = diagnostics?.sensors || deviceMeta.sensors || [];
  const commandHistory = diagnostics?.commandHistory || diagnostics?.CommandHistory || [];
  const schedules = diagnostics?.schedules || [];
  const activeTimers = diagnostics?.activeTimers || [];

  // Derive telemetry columns dynamically from latest row
  const telemetryKeys =
    telemetry.length > 0
      ? Object.keys(telemetry[0]).filter((k) => !["_id", "__v", "uid"].includes(k)).slice(0, 8)
      : [];

  return (
    <div>
      <div style={{ marginBottom: 12 }}>
        <Link to="/devices" className="link-primary" style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13 }}>
          <MdArrowBack size={16} /> Back to Fleet
        </Link>
      </div>

      <PageHeader
        icon={<MdRouter aria-hidden="true" />}
        tone="fleet"
        title={`Device Console: ${decodedUid}`}
        subtitle={`State Version: ${deviceMeta.stateVersion ?? "—"} • Last Seen: ${
          deviceMeta.lastSeen ? new Date(deviceMeta.lastSeen).toLocaleString() : "Never"
        }`}
        actions={
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <StatusBadge
              status={deviceMeta.online ? "online" : "offline"}
              label={deviceMeta.online ? "Online" : "Offline"}
            />
            <StatusBadge status={billingForm.billingStatus} />
            <button type="button" className="btn btn-primary" disabled={loading || deviceMeta.uid !== decodedUid} onClick={() => setEditingConfiguration(true)}>
              Edit configuration
            </button>
            <button type="button" className="btn btn-secondary" onClick={loadAll} disabled={loading}>
              <MdRefresh size={16} /> Refresh
            </button>
          </div>
        }
      />

      {loading && !diagnostics ? (
        <div className="card loading-box">Loading device diagnostics & telemetry...</div>
      ) : (
        <div style={{ display: "grid", gap: 20 }}>
          {/* Controls & Billing */}
          <div className="grid-2">
            <div className="card">
              <div className="card-header">
                <h2>Remote Controls (SetPower)</h2>
              </div>
              {Array.isArray(controls) && controls.length > 0 ? (
                <div style={{ display: "grid", gap: 10 }}>
                  {controls.map((ctrl, idx) => {
                    const pin = ctrl.pin || ctrl.id || `P${idx + 1}`;
                    const currentState = String(ctrl.state || ctrl.status || "OFF").toUpperCase();
                    return (
                      <div
                        key={pin}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          padding: "10px 12px",
                          border: "1px solid var(--border-color)",
                          borderRadius: "var(--radius-sm)",
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 600 }}>
                            {ctrl.name || pin} <span className="mono text-muted">({pin})</span>
                          </div>
                          <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                            Current: <StatusBadge status={currentState} />
                          </div>
                        </div>
                        <div style={{ display: "flex", gap: 6 }}>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={commandingPin === pin}
                            onClick={() => handleCommand(pin, "ON")}
                          >
                            <MdPowerSettingsNew size={14} /> ON
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            disabled={commandingPin === pin}
                            onClick={() => handleCommand(pin, "OFF")}
                          >
                            OFF
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-muted">No control pins configured on this device.</p>
              )}
            </div>

            <div className="card">
              <div className="card-header">
                <h2>Billing & Hold Status</h2>
              </div>
              <form onSubmit={handleBillingSave} className="form-grid">
                <div className="grid-2">
                  <div className="form-field">
                    <label>Billing Status</label>
                    <select
                      value={billingForm.billingStatus}
                      onChange={(e) => setBillingForm({ ...billingForm, billingStatus: e.target.value })}
                    >
                      <option value="ACTIVE">ACTIVE</option>
                      <option value="GRACE">GRACE</option>
                      <option value="SUSPENDED_BLOCKED">SUSPENDED_BLOCKED</option>
                    </select>
                  </div>
                  <div className="form-field">
                    <label>Hold Type (Optional)</label>
                    <input
                      type="text"
                      value={billingForm.holdType}
                      onChange={(e) => setBillingForm({ ...billingForm, holdType: e.target.value })}
                      placeholder="e.g. overdue_invoice"
                    />
                  </div>
                </div>
                <div className="form-field">
                  <label>Reason</label>
                  <input
                    type="text"
                    value={billingForm.reason}
                    onChange={(e) => setBillingForm({ ...billingForm, reason: e.target.value })}
                    placeholder="Reason for status or hold change"
                  />
                </div>
                <div style={{ display: "flex", justifyContent: "flex-end" }}>
                  <button type="submit" className="btn btn-primary" disabled={savingBilling}>
                    <MdSave size={16} /> {savingBilling ? "Saving..." : "Update Billing"}
                  </button>
                </div>
              </form>
            </div>
          </div>

          {/* Schedules & Active Timers */}
          <div className="grid-2">
            <div className="card">
              <div className="card-header">
                <h2>Schedules ({schedules.length})</h2>
              </div>
              {schedules.length === 0 ? (
                <p className="text-muted">No schedules configured.</p>
              ) : (
                <div style={{ display: "grid", gap: 8 }}>
                  {schedules.map((sch) => {
                    const id = sch._id || sch.id;
                    return (
                      <div
                        key={id}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          padding: "8px 12px",
                          border: "1px solid var(--border-color)",
                          borderRadius: "var(--radius-sm)",
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 600 }}>
                            {sch.name || sch.pin || "Schedule"} — {sch.action || sch.state || ""}
                          </div>
                          <div className="text-muted" style={{ fontSize: 12 }}>
                            {sch.cron || sch.time || JSON.stringify(sch)}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => handleDeleteSchedule(id)}
                        >
                          <MdDeleteOutline size={15} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="card">
              <div className="card-header">
                <h2>Active Timers ({activeTimers.length}) & Sensors ({sensors.length})</h2>
              </div>
              {activeTimers.length === 0 ? (
                <p className="text-muted" style={{ marginBottom: 12 }}>No active timers running.</p>
              ) : (
                <ul style={{ marginBottom: 12, paddingLeft: 18 }}>
                  {activeTimers.map((t, i) => (
                    <li key={t._id || i} style={{ fontSize: 13 }}>
                      {t.pin || "Timer"} — expires {t.expiresAt ? new Date(t.expiresAt).toLocaleString() : JSON.stringify(t)}
                    </li>
                  ))}
                </ul>
              )}
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {sensors.map((s, idx) => (
                  <StatusBadge
                    key={idx}
                    status="info"
                    label={typeof s === "string" ? s : s.sensorId?.name || s.name || s.type || "Sensor"}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Command History */}
          <div className="card">
            <div className="card-header">
              <h2>Recent Command History (Last 20)</h2>
            </div>
            {commandHistory.length === 0 ? (
              <p className="text-muted">No recent commands recorded.</p>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Time</th>
                      <th>Pin / Command</th>
                      <th>State / Payload</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {commandHistory.map((cmd, idx) => (
                      <tr key={cmd._id || idx}>
                        <td className="text-muted">
                          {cmd.createdAt ? new Date(cmd.createdAt).toLocaleString() : "—"}
                        </td>
                        <td className="mono">{cmd.pin || cmd.command || "—"}</td>
                        <td>{cmd.state || JSON.stringify(cmd.payload || {})}</td>
                        <td>
                          <StatusBadge status={cmd.status || "success"} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Telemetry */}
          <div className="card">
            <div className="card-header">
              <h2>Latest Telemetry (ProductData)</h2>
            </div>
            {telemetry.length === 0 ? (
              <p className="text-muted">No telemetry rows found for this device.</p>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      {telemetryKeys.map((key) => (
                        <th key={key}>{key}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {telemetry.map((row, idx) => (
                      <tr key={row._id || idx}>
                        {telemetryKeys.map((key) => {
                          const val = row[key];
                          const isDateCol = ["timestamp", "createdAt", "updatedAt"].includes(key) || /At$/i.test(key);
                          if (key === "data" && val && typeof val === "object" && !Array.isArray(val)) {
                            const entries = Object.entries(val);
                            return (
                              <td key={key}>
                                {entries.length === 0 ? (
                                  "—"
                                ) : (
                                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                                    {entries.map(([k, v]) => (
                                      <span
                                        key={k}
                                        className="status-badge badge-gray"
                                        style={{ textTransform: "none", fontWeight: 500 }}
                                      >
                                        {k}: <strong style={{ marginLeft: 3 }}>{typeof v === "number" ? Number(v.toFixed(2)) : String(v)}</strong>
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </td>
                            );
                          }
                          const formatted = isDateCol
                            ? val
                              ? new Date(val).toLocaleString()
                              : "—"
                            : typeof val === "object" && val !== null
                            ? JSON.stringify(val)
                            : String(val ?? "—");
                          return <td key={key}>{formatted}</td>;
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {editingConfiguration && (
        <DeviceConfigurationModal
          key={decodedUid}
          uid={decodedUid}
          controls={controls}
          sensors={sensors}
          onClose={() => setEditingConfiguration(false)}
          onSaved={() => {
            setEditingConfiguration(false);
            loadAll();
          }}
        />
      )}

      <ConfirmDialog
        isOpen={Boolean(deleteScheduleId)}
        onClose={() => !deletingSchedule && setDeleteScheduleId("")}
        onConfirm={confirmDeleteSchedule}
        title="Delete Schedule"
        message="Permanently delete this schedule from the device?"
        confirmLabel="Delete Schedule"
        loading={deletingSchedule}
      />
    </div>
  );
};

export default DeviceDetailPage;
