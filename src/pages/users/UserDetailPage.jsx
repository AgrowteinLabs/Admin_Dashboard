import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { MdPerson,
  MdArrowBack,
  MdRefresh,
  MdSecurity,
  MdBlock,
  MdCheckCircle,
  MdDeleteSweep,
  MdDeleteOutline,
} from "react-icons/md";
import { toast } from "react-toastify";
import {
  getAdminUserDetail,
  getUserSessions,
  updateUserRole,
  updateUserStatus,
  revokeAllUserSessions,
  revokeUserSession,
} from "../../api/adminUsersApi";
import { extractErrorMessage } from "../../api/apiClient";
import { useAuth } from "../../context/AuthContext";
import PageHeader from "../../components/common/PageHeader";
import StatusBadge from "../../components/common/StatusBadge";
import Modal from "../../components/common/Modal";
import ConfirmDialog from "../../components/common/ConfirmDialog";

const formatAddress = (addr) => {
  if (!addr) return "—";
  if (typeof addr === "string") return addr;
  if (typeof addr === "object") {
    const parts = [addr.street, addr.city, addr.state, addr.postalCode, addr.country].filter(Boolean);
    return parts.length ? parts.join(", ") : "—";
  }
  return String(addr);
};

const parseDeviceLabel = (ua) => {
  if (!ua || ua === "unknown") return "Unknown Device";
  const s = String(ua);
  if (/dart/i.test(s)) return "Flutter Mobile App";
  if (/okhttp|dalvik/i.test(s)) return "Android App";
  if (/cfnetwork|alamofire/i.test(s)) return "iOS App";
  if (/postman/i.test(s)) return "Postman / API Client";
  if (/curl/i.test(s)) return "cURL / CLI";

  let browser = "Browser";
  if (/edg\//i.test(s)) browser = "Edge";
  else if (/opr\/|opera/i.test(s)) browser = "Opera";
  else if (/chrome|crios/i.test(s)) browser = "Chrome";
  else if (/firefox|fxios/i.test(s)) browser = "Firefox";
  else if (/safari/i.test(s)) browser = "Safari";

  let os = "";
  if (/iphone/i.test(s)) os = "iPhone";
  else if (/ipad/i.test(s)) os = "iPad";
  else if (/android/i.test(s)) os = "Android";
  else if (/windows/i.test(s)) os = "Windows";
  else if (/macintosh|mac os x/i.test(s)) os = "macOS";
  else if (/linux/i.test(s)) os = "Linux";

  return os ? `${browser} on ${os}` : browser;
};

const UserDetailPage = () => {
  const { userId } = useParams();
  const { userId: currentUserId } = useAuth();
  const isSelf = currentUserId === userId;

  const [detail, setDetail] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);

  const [suspendOpen, setSuspendOpen] = useState(false);
  const [suspendReason, setSuspendReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirmState, setConfirmState] = useState(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  const loadData = useCallback(async () => {
    if (!userId) return;
    try {
      setLoading(true);
      const [detailRes, sessRes] = await Promise.allSettled([
        getAdminUserDetail(userId),
        getUserSessions(userId),
      ]);

      if (detailRes.status === "fulfilled") {
        setDetail(detailRes.value);
      } else {
        toast.error(extractErrorMessage(detailRes.reason, "Failed to load user details."));
      }

      if (sessRes.status === "fulfilled") {
        const sList = sessRes.value?.sessions || sessRes.value || [];
        setSessions(Array.isArray(sList) ? sList : []);
      }
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const profile = detail?.user || detail || {};
  const devices = detail?.devices || [];
  const activeSessions = sessions.length > 0 ? sessions : detail?.activeSessions || [];

  const handleRoleChange = async (newRole) => {
    if (isSelf && newRole !== "admin") {
      toast.warning("Self-demotion is blocked.");
      return;
    }
    try {
      setSubmitting(true);
      await updateUserRole(userId, newRole);
      toast.success(`Role updated to ${newRole}.`);
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to update role."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleSuspend = async (suspend, reason = "") => {
    try {
      setSubmitting(true);
      await updateUserStatus(userId, { isSuspended: suspend, reason });
      toast.success(suspend ? "Account suspended and sessions cleared." : "Account unsuspended.");
      setSuspendOpen(false);
      setSuspendReason("");
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to update account status."));
    } finally {
      setSubmitting(false);
    }
  };

  const runConfirmAction = async () => {
    if (!confirmState?.action) return;
    try {
      setConfirmLoading(true);
      await confirmState.action();
      setConfirmState(null);
    } finally {
      setConfirmLoading(false);
    }
  };

  const handleRevokeAll = () => {
    setConfirmState({
      title: "Revoke All Active Sessions",
      message: "Revoke all active sessions for this user? They will be signed out everywhere.",
      confirmLabel: "Revoke All",
      action: async () => {
        try {
          await revokeAllUserSessions(userId);
          toast.success("All sessions revoked.");
          loadData();
        } catch (err) {
          toast.error(extractErrorMessage(err, "Failed to revoke sessions."));
        }
      },
    });
  };

  const handleRevokeOne = (jti) => {
    setConfirmState({
      title: "Revoke Session",
      message: `Revoke active session "${jti}"?`,
      confirmLabel: "Revoke Session",
      action: async () => {
        try {
          await revokeUserSession(userId, jti);
          toast.success("Session revoked.");
          loadData();
        } catch (err) {
          toast.error(extractErrorMessage(err, "Failed to revoke session."));
        }
      },
    });
  };

  return (
    <div>
      <div style={{ marginBottom: 12 }}>
        <Link to="/users" className="link-primary" style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13 }}>
          <MdArrowBack size={16} /> Back to Users
        </Link>
      </div>

      <PageHeader
        icon={<MdPerson aria-hidden="true" />}
        tone="account"
        title={profile.fullName || profile.email || "User Detail"}
        subtitle={`ID: ${userId} • ${profile.email || ""}`}
        actions={
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <StatusBadge status={profile.role || "user"} />
            <StatusBadge
              status={profile.isSuspended ? "suspended" : "active"}
              label={profile.isSuspended ? "Suspended" : "Active"}
            />
            <button type="button" className="btn btn-secondary" onClick={loadData} disabled={loading}>
              <MdRefresh size={16} /> Refresh
            </button>
          </div>
        }
      />

      {loading && !detail ? (
        <div className="card loading-box">Loading user profile...</div>
      ) : (
        <div style={{ display: "grid", gap: 20 }}>
          {profile.isSuspended && (
            <div
              className="card"
              style={{
                borderColor: "var(--red-color)",
                background: "rgba(239, 68, 68, 0.06)",
              }}
            >
              <strong style={{ color: "var(--red-color)" }}>Account Suspended</strong>
              <p style={{ fontSize: 13, marginTop: 4 }}>
                Reason: {profile.suspendedReason || "No reason specified."}
              </p>
            </div>
          )}

          {/* Profile & Access Controls */}
          <div className="grid-2">
            <div className="card">
              <div className="card-header">
                <h2>Profile Details</h2>
              </div>
              <div style={{ display: "grid", gap: 10, fontSize: 13.5 }}>
                <div><span className="text-muted">Full Name:</span> <strong>{profile.fullName || "—"}</strong></div>
                <div><span className="text-muted">Email:</span> <strong>{profile.email || "—"}</strong></div>
                <div><span className="text-muted">Phone:</span> <strong>{profile.phoneNumber || "—"}</strong></div>
                <div><span className="text-muted">Address:</span> <strong>{formatAddress(profile.address)}</strong></div>
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <h2>Role & Account Governance</h2>
              </div>
              <div style={{ display: "grid", gap: 14 }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                  <div>
                    <div style={{ fontWeight: 600 }}>Role Assignment</div>
                    <div className="text-muted" style={{ fontSize: 12 }}>
                      {isSelf ? "Self-demotion is disabled for your own account." : "Grant or revoke admin privileges."}
                    </div>
                  </div>
                  <select
                    value={profile.role || "user"}
                    disabled={submitting || isSelf}
                    onChange={(e) => handleRoleChange(e.target.value)}
                  >
                    <option value="user">user</option>
                    <option value="admin">admin</option>
                  </select>
                </div>

                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                  <div>
                    <div style={{ fontWeight: 600 }}>Suspension Control</div>
                    <div className="text-muted" style={{ fontSize: 12 }}>
                      Suspending immediately clears all active sessions.
                    </div>
                  </div>
                  {profile.isSuspended ? (
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={submitting}
                      onClick={() => handleToggleSuspend(false)}
                    >
                      <MdCheckCircle size={16} /> Unsuspend
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-danger"
                      disabled={submitting || isSelf}
                      onClick={() => setSuspendOpen(true)}
                    >
                      <MdBlock size={16} /> Suspend Account
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Active Sessions */}
          <div className="card">
            <div className="card-header">
              <h2>Active Sessions ({activeSessions.length})</h2>
              {activeSessions.length > 0 && (
                <button type="button" className="btn btn-danger btn-sm" onClick={handleRevokeAll}>
                  <MdDeleteSweep size={16} /> Revoke All Sessions
                </button>
              )}
            </div>
            {activeSessions.length === 0 ? (
              <p className="text-muted">No active sessions for this user.</p>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Device / Browser</th>
                      <th>User Agent</th>
                      <th>IP</th>
                      <th>Created / Expires</th>
                      <th style={{ textAlign: "right" }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeSessions.map((s) => {
                      const jti = s.jti || s._id || s.id;
                      const ua = s.ua || s.userAgent || s.device || "";
                      const deviceLabel = parseDeviceLabel(ua);
                      return (
                        <tr key={jti}>
                          <td>
                            <div style={{ fontWeight: 600 }}>{deviceLabel}</div>
                            <div className="mono text-muted" style={{ fontSize: 11 }} title={jti}>
                              ID: {String(jti).slice(0, 8)}…
                            </div>
                          </td>
                          <td
                            className="text-muted"
                            style={{ maxWidth: 260, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 12 }}
                            title={ua || "—"}
                          >
                            {ua || "—"}
                          </td>
                          <td className="mono">{s.ip || "—"}</td>
                          <td className="text-muted">
                            {s.createdAt ? new Date(s.createdAt).toLocaleString() : "—"}
                          </td>
                          <td style={{ textAlign: "right" }}>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => handleRevokeOne(jti)}
                            >
                              <MdDeleteOutline size={15} /> Revoke
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Owned Devices */}
          <div className="card">
            <div className="card-header">
              <h2>Owned Devices ({devices.length})</h2>
            </div>
            {devices.length === 0 ? (
              <p className="text-muted">This user does not own any devices.</p>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>UID</th>
                      <th>Alias</th>
                      <th>Connectivity</th>
                      <th>Billing</th>
                    </tr>
                  </thead>
                  <tbody>
                    {devices.map((d) => {
                      const isOnline =
                        typeof d.online === "boolean"
                          ? d.online
                          : !!(d.lastSeen && Date.now() - new Date(d.lastSeen).getTime() <= 10 * 60 * 1000);
                      return (
                      <tr key={d.uid || d._id}>
                        <td>
                          <Link to={`/devices/${encodeURIComponent(d.uid)}`} className="link-primary mono">
                            {d.uid}
                          </Link>
                        </td>
                        <td>{d.alias || d.customName || "—"}</td>
                        <td>
                          <StatusBadge
                            status={isOnline ? "online" : "offline"}
                            label={isOnline ? "Online" : "Offline"}
                          />
                        </td>
                        <td>
                          <StatusBadge status={d.billingStatus || "ACTIVE"} />
                        </td>
                      </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      <Modal
        isOpen={suspendOpen}
        onClose={() => setSuspendOpen(false)}
        title="Suspend User Account"
      >
        <div className="form-grid">
          <p style={{ fontSize: 13, color: "var(--text-secondary)" }}>
            Suspending <strong>{profile.email}</strong> will immediately revoke all active sessions and block login/refresh.
          </p>
          <div className="form-field">
            <label>Suspension Reason (Optional)</label>
            <input
              type="text"
              value={suspendReason}
              onChange={(e) => setSuspendReason(e.target.value)}
              placeholder="e.g. Policy violation or billing dispute"
            />
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setSuspendOpen(false)}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-danger"
              disabled={submitting}
              onClick={() => handleToggleSuspend(true, suspendReason)}
            >
              <MdSecurity size={15} /> {submitting ? "Suspending..." : "Confirm Suspend"}
            </button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(confirmState)}
        onClose={() => !confirmLoading && setConfirmState(null)}
        onConfirm={runConfirmAction}
        title={confirmState?.title}
        message={confirmState?.message || ""}
        confirmLabel={confirmState?.confirmLabel}
        loading={confirmLoading}
      />
    </div>
  );
};

export default UserDetailPage;
