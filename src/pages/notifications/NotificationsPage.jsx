import { useEffect, useState } from "react";
import { MdNotificationsActive, MdSend } from "react-icons/md";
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
        icon={<MdNotificationsActive aria-hidden="true" />}
        tone="communication"
        title="Push Notifications"
        subtitle="Choose an audience and compose an in-app and mobile push notification."
      />

      <section className="card admin-compose" aria-labelledby="compose-heading">
        <div className="card-header"><h2 id="compose-heading">Compose notification</h2></div>
        <form onSubmit={handleSubmit} className="form-grid">
          <div className="form-field">
            <span id="notification-audience">Target audience</span>
            <div className="admin-page-actions" role="group" aria-labelledby="notification-audience">
              {[
                { id: "allUsers", label: "All Users" },
                { id: "userId", label: "Specific User" },
                { id: "uid", label: "Specific Device" },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`btn btn-sm ${targetType === opt.id ? "btn-primary" : "btn-secondary"}`}
                  aria-pressed={targetType === opt.id}
                  onClick={() => setTargetType(opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {targetType === "userId" && (
            <div className="form-field">
              <label htmlFor="notification-user">Select User *</label>
              <select id="notification-user" value={userId} onChange={(e) => setUserId(e.target.value)} required>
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
              <label htmlFor="notification-device">Select Device UID *</label>
              <select id="notification-device" value={uid} onChange={(e) => setUid(e.target.value)} required>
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
              <label htmlFor="notification-severity">Severity *</label>
              <select id="notification-severity" value={severity} onChange={(e) => setSeverity(e.target.value)}>
                <option value="info">info</option>
                <option value="warning">warning</option>
                <option value="critical">critical</option>
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="notification-type">Type (Optional)</label>
              <input
                type="text"
                id="notification-type" value={type}
                onChange={(e) => setType(e.target.value)}
                placeholder="e.g. maintenance, billing, alert"
              />
            </div>
          </div>

          <div className="form-field">
            <label htmlFor="notification-title">Title *</label>
            <input
              type="text"
              required
              id="notification-title" value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Notification title"
            />
          </div>

          <div className="form-field">
            <label htmlFor="notification-body">Message Body *</label>
            <textarea
              rows={4}
              required
              id="notification-body" value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write the notification message..."
            />
          </div>

          <div className="admin-form-actions">
            <button type="submit" className="btn btn-primary" disabled={sending}>
              <MdSend size={16} /> {sending ? "Sending..." : "Send Notification"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
};

export default NotificationsPage;
