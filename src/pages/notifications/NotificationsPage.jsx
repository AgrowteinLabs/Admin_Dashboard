import { useEffect, useState } from "react";
import { MdSend } from "react-icons/md";
import { toast } from "react-toastify";
import { sendAdminNotification } from "../../api/adminNotificationsApi";
import { getAdminUsers } from "../../api/adminUsersApi";
import { getAdminDevices } from "../../api/adminDevicesApi";
import { extractErrorMessage } from "../../api/apiClient";
import PageHeader from "../../components/common/PageHeader";

const NotificationsPage = () => {
  const [targetType, setTargetType] = useState("allUsers");
  const [userId, setUserId] = useState("");
  const [uid, setUid] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [severity, setSeverity] = useState("info");
  const [type, setType] = useState("");
  const [sending, setSending] = useState(false);

  const [users, setUsers] = useState([]);
  const [devices, setDevices] = useState([]);

  useEffect(() => {
    const loadTargets = async () => {
      const [uRes, dRes] = await Promise.allSettled([
        getAdminUsers({ limit: 100 }),
        getAdminDevices({ limit: 100 }),
      ]);
      if (uRes.status === "fulfilled") {
        const list = uRes.value?.users || uRes.value?.data?.users || uRes.value?.data || [];
        setUsers(Array.isArray(list) ? list : []);
      }
      if (dRes.status === "fulfilled") {
        const list = dRes.value?.devices || dRes.value?.data?.devices || dRes.value?.data || [];
        setDevices(Array.isArray(list) ? list : []);
      }
    };
    loadTargets();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) {
      toast.warning("Title and body are required.");
      return;
    }

    const payload = {
      title: title.trim(),
      body: body.trim(),
      severity,
    };
    if (type.trim()) payload.type = type.trim();

    if (targetType === "allUsers") {
      payload.allUsers = true;
    } else if (targetType === "userId") {
      if (!userId) {
        toast.warning("Please select a target user.");
        return;
      }
      payload.userId = userId;
    } else if (targetType === "uid") {
      if (!uid) {
        toast.warning("Please select a target device.");
        return;
      }
      payload.uid = uid;
    }

    try {
      setSending(true);
      await sendAdminNotification(payload);
      toast.success("Notification persisted and FCM push dispatched.");
      setTitle("");
      setBody("");
      setType("");
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to send notification."));
    } finally {
      setSending(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Push Notifications"
        subtitle="Persist in-app notifications and dispatch mobile FCM push alerts (/admin/notifications/send)"
      />

      <div className="card" style={{ maxWidth: 680 }}>
        <form onSubmit={handleSubmit} className="form-grid">
          <div className="form-field">
            <label>Target Audience</label>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              {[
                { id: "allUsers", label: "All Users" },
                { id: "userId", label: "Specific User" },
                { id: "uid", label: "Specific Device" },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`btn btn-sm ${targetType === opt.id ? "btn-primary" : "btn-secondary"}`}
                  onClick={() => setTargetType(opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {targetType === "userId" && (
            <div className="form-field">
              <label>Select User *</label>
              <select value={userId} onChange={(e) => setUserId(e.target.value)} required>
                <option value="">Choose user...</option>
                {users.map((u) => (
                  <option key={u._id || u.id} value={u._id || u.id}>
                    {u.fullName || u.email} ({u.email})
                  </option>
                ))}
              </select>
            </div>
          )}

          {targetType === "uid" && (
            <div className="form-field">
              <label>Select Device UID *</label>
              <select value={uid} onChange={(e) => setUid(e.target.value)} required>
                <option value="">Choose device...</option>
                {devices.map((d) => (
                  <option key={d.uid} value={d.uid}>
                    {d.uid} {d.alias ? `(${d.alias})` : ""}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid-2">
            <div className="form-field">
              <label>Severity *</label>
              <select value={severity} onChange={(e) => setSeverity(e.target.value)}>
                <option value="info">info</option>
                <option value="warning">warning</option>
                <option value="critical">critical</option>
              </select>
            </div>
            <div className="form-field">
              <label>Type (Optional)</label>
              <input
                type="text"
                value={type}
                onChange={(e) => setType(e.target.value)}
                placeholder="e.g. maintenance, billing, alert"
              />
            </div>
          </div>

          <div className="form-field">
            <label>Title *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Notification title"
            />
          </div>

          <div className="form-field">
            <label>Message Body *</label>
            <textarea
              rows={4}
              required
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write the notification message..."
            />
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <button type="submit" className="btn btn-primary" disabled={sending}>
              <MdSend size={16} /> {sending ? "Sending..." : "Send Notification"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default NotificationsPage;
