import { Link } from "react-router-dom";
import { MdAccountCircle, MdRefresh } from "react-icons/md";
import { useAuth } from "../../context/AuthContext";
import PageHeader from "../../components/common/PageHeader";
import StatusBadge from "../../components/common/StatusBadge";

const formatAddress = (addr) => {
  if (!addr) return "—";
  if (typeof addr === "string") return addr;
  if (typeof addr === "object") {
    const parts = [addr.street, addr.city, addr.state, addr.postalCode, addr.country].filter(Boolean);
    return parts.length ? parts.join(", ") : "—";
  }
  return String(addr);
};

const ProfilePage = () => {
  const { user, userId, isLoading, refreshProfile } = useAuth();

  return (
    <div>
      <PageHeader
        icon={<MdAccountCircle aria-hidden="true" />}
        tone="account"
        title="Administrator Profile"
        subtitle="Review your account details and active session."
        actions={
          <button
            type="button"
            className="btn btn-secondary"
            onClick={refreshProfile}
            disabled={isLoading}
          >
            <MdRefresh size={16} /> {isLoading ? "Refreshing..." : "Refresh"}
          </button>
        }
      />

      <div className="card" style={{ maxWidth: 620 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 20 }}>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: "50%",
              background: "var(--primary-color)",
              color: "#fff",
              fontSize: 22,
              fontWeight: 700,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {(user?.fullName || user?.email || "A").charAt(0).toUpperCase()}
          </div>
          <div>
            <h2 style={{ fontSize: 18, fontWeight: 700 }}>
              {user?.fullName || "Administrator"}
            </h2>
            <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
              <StatusBadge status={user?.role || "admin"} />
              <StatusBadge
                status={user?.isSuspended ? "suspended" : "active"}
                label={user?.isSuspended ? "Suspended" : "Active"}
              />
            </div>
          </div>
        </div>

        <div style={{ display: "grid", gap: 12, fontSize: 13.5 }}>
          <div><span className="text-muted">User ID:</span> <span className="mono">{userId || "—"}</span></div>
          <div><span className="text-muted">Email:</span> <strong>{user?.email || "—"}</strong></div>
          <div><span className="text-muted">Phone:</span> <strong>{user?.phoneNumber || "—"}</strong></div>
          <div><span className="text-muted">Address:</span> <strong>{formatAddress(user?.address)}</strong></div>
        </div>

        {userId && (
          <div style={{ marginTop: 20 }}>
            <Link to={`/users/${userId}`} className="btn btn-secondary btn-sm">
              View Active Sessions & Devices
            </Link>
          </div>
        )}
      </div>
    </div>
  );
};

export default ProfilePage;
