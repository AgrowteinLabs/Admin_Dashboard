import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { MdPeople, MdAdd, MdEdit, MdDelete, MdOpenInNew, MdRefresh } from "react-icons/md";
import { toast } from "react-toastify";
import {
  getAdminUsers,
  createUser,
  updateUser,
  deleteUser,
} from "../../api/adminUsersApi";
import { extractErrorMessage } from "../../api/apiClient";
import PageHeader from "../../components/common/PageHeader";
import StatusBadge from "../../components/common/StatusBadge";
import Pagination from "../../components/common/Pagination";
import Modal from "../../components/common/Modal";
import EmptyState from "../../components/common/EmptyState";

const LIMIT = 20;

const emptyAddress = {
  city: "",
  state: "",
  country: "India",
  postalCode: "",
};

const emptyUserForm = {
  fullName: "",
  email: "",
  password: "",
  phoneNumber: "",
  address: { ...emptyAddress },
  role: "user",
};

const normalizeAddress = (addr) => {
  if (!addr) return { ...emptyAddress };
  if (typeof addr === "string") return { ...emptyAddress, city: addr };
  return {
    city: addr.city || "",
    state: addr.state || "",
    country: addr.country || "India",
    postalCode: addr.postalCode || "",
  };
};

const UsersPage = () => {
  const [users, setUsers] = useState([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);

  const [q, setQ] = useState("");
  const [roleFilter, setRoleFilter] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [form, setForm] = useState(emptyUserForm);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [wipeUserData, setWipeUserData] = useState(false);
  const [deletingUser, setDeletingUser] = useState(false);

  const loadUsers = useCallback(async () => {
    try {
      setLoading(true);
      const res = await getAdminUsers({
        limit: LIMIT,
        offset,
        q: q.trim(),
        role: roleFilter,
      });
      const list = res?.users || res?.data?.users || res?.data || (Array.isArray(res) ? res : []);
      const count = res?.total ?? res?.pagination?.total ?? res?.data?.total ?? list.length;
      setUsers(Array.isArray(list) ? list : []);
      setTotal(Number(count) || 0);
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to load users."));
    } finally {
      setLoading(false);
    }
  }, [offset, q, roleFilter]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const openCreateModal = () => {
    setEditingUser(null);
    setForm({ ...emptyUserForm, address: { ...emptyAddress } });
    setModalOpen(true);
  };

  const openEditModal = (u) => {
    setEditingUser(u);
    setForm({
      fullName: u.fullName || "",
      email: u.email || "",
      password: "",
      phoneNumber: u.phoneNumber || "",
      address: normalizeAddress(u.address),
      role: u.role || "user",
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const cleanedAddress = {
      city: form.address.city.trim(),
      state: form.address.state.trim(),
      country: form.address.country.trim(),
      postalCode: form.address.postalCode.trim(),
    };
    try {
      setSaving(true);
      if (editingUser) {
        const payload = {
          fullName: form.fullName.trim(),
          email: form.email.trim(),
          phoneNumber: form.phoneNumber.trim(),
          address: cleanedAddress,
        };
        if (form.password) payload.password = form.password;
        await updateUser(editingUser._id || editingUser.id, payload);
        toast.success("User updated.");
      } else {
        await createUser({
          fullName: form.fullName.trim(),
          email: form.email.trim(),
          password: form.password,
          phoneNumber: form.phoneNumber.trim(),
          address: cleanedAddress,
          role: form.role,
        });
        toast.success("User created.");
      }
      setModalOpen(false);
      loadUsers();
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to save user."));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (u) => {
    setDeleteTarget(u);
    setWipeUserData(false);
  };

  const confirmDeleteUser = async () => {
    if (!deleteTarget) return;
    const id = deleteTarget._id || deleteTarget.id;
    try {
      setDeletingUser(true);
      await deleteUser(id, wipeUserData);
      toast.success(
        wipeUserData
          ? "User, owned devices, and all data wiped."
          : "User deleted and devices unclaimed."
      );
      setDeleteTarget(null);
      loadUsers();
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to delete user."));
    } finally {
      setDeletingUser(false);
    }
  };

  return (
    <div>
      <PageHeader
        icon={<MdPeople aria-hidden="true" />}
        tone="account"
        title="Users & Sessions"
        subtitle="Find accounts and manage roles, suspensions, and sessions."
        actions={
          <>
            <button type="button" className="btn btn-secondary" onClick={loadUsers}>
              <MdRefresh size={16} /> Refresh
            </button>
            <button type="button" className="btn btn-primary" onClick={openCreateModal}>
              <MdAdd size={16} /> Create User
            </button>
          </>
        }
      />

      <div className="filter-bar">
        <input
          type="text"
          className="search-input"
          placeholder="Search by name, email, or phone..."
          value={q}
          onChange={(e) => {
            setOffset(0);
            setQ(e.target.value);
          }}
        />
        <select
          value={roleFilter}
          onChange={(e) => {
            setOffset(0);
            setRoleFilter(e.target.value);
          }}
        >
          <option value="">All Roles</option>
          <option value="user">User</option>
          <option value="admin">Admin</option>
        </select>
      </div>

      {loading ? (
        <div className="card loading-box">Loading users...</div>
      ) : users.length === 0 ? (
        <EmptyState title="No users found" description="Try adjusting your search or role filter." />
      ) : (
        <>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Phone</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const id = u._id || u.id;
                  return (
                    <tr key={id}>
                      <td>
                        <Link to={`/users/${id}`} className="link-primary">
                          {u.fullName || "Unnamed User"}
                        </Link>
                      </td>
                      <td>{u.email}</td>
                      <td>{u.phoneNumber || "—"}</td>
                      <td>
                        <StatusBadge status={u.role || "user"} />
                      </td>
                      <td>
                        <StatusBadge
                          status={u.isSuspended ? "suspended" : "active"}
                          label={u.isSuspended ? "Suspended" : "Active"}
                        />
                      </td>
                      <td>
                        <div style={{ display: "flex", justifyContent: "flex-end", gap: 6 }}>
                          <Link to={`/users/${id}`} className="btn btn-secondary btn-sm">
                            <MdOpenInNew size={14} /> Manage
                          </Link>
                          <button
                            type="button"
                            className="btn-icon"
                            onClick={() => openEditModal(u)}
                            title="Edit user"
                          >
                            <MdEdit size={16} />
                          </button>
                          <button
                            type="button"
                            className="btn-icon"
                            onClick={() => handleDelete(u)}
                            title="Delete user"
                            style={{ color: "var(--red-color)" }}
                          >
                            <MdDelete size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <Pagination offset={offset} limit={LIMIT} total={total} onPageChange={setOffset} />
        </>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingUser ? "Edit User" : "Create User"}
      >
        <form onSubmit={handleSave} className="form-grid">
          <div className="form-field">
            <label>Full Name *</label>
            <input
              type="text"
              required
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            />
          </div>
          <div className="grid-2">
            <div className="form-field">
              <label>Email *</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div className="form-field">
              <label>Phone Number</label>
              <input
                type="text"
                value={form.phoneNumber}
                onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })}
              />
            </div>
          </div>
          <div className="grid-2">
            <div className="form-field">
              <label>{editingUser ? "New Password (optional)" : "Password *"}</label>
              <input
                type="password"
                required={!editingUser}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
            </div>
            {!editingUser && (
              <div className="form-field">
                <label>Role</label>
                <select
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value })}
                >
                  <option value="user">User</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
            )}
          </div>
          <div className="grid-2">
            <div className="form-field">
              <label>City</label>
              <input
                type="text"
                value={form.address.city}
                onChange={(e) =>
                  setForm({ ...form, address: { ...form.address, city: e.target.value } })
                }
              />
            </div>
            <div className="form-field">
              <label>State</label>
              <input
                type="text"
                value={form.address.state}
                onChange={(e) =>
                  setForm({ ...form, address: { ...form.address, state: e.target.value } })
                }
              />
            </div>
          </div>
          <div className="grid-2">
            <div className="form-field">
              <label>Country</label>
              <input
                type="text"
                value={form.address.country}
                onChange={(e) =>
                  setForm({ ...form, address: { ...form.address, country: e.target.value } })
                }
              />
            </div>
            <div className="form-field">
              <label>Postal Code</label>
              <input
                type="text"
                value={form.address.postalCode}
                onChange={(e) =>
                  setForm({ ...form, address: { ...form.address, postalCode: e.target.value } })
                }
              />
            </div>
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 6 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Saving..." : editingUser ? "Update User" : "Create User"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete User Modal */}
      <Modal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title={`Delete User: ${deleteTarget?.fullName || deleteTarget?.email || ""}`}
      >
        <div className="form-grid">
          <p style={{ fontSize: 13.5, color: "var(--text-secondary)" }}>
            By default, deleting a user unclaims their devices and stops active schedules/timers.
          </p>
          <label
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: 10,
              padding: 12,
              borderRadius: "var(--radius-sm)",
              border: "1px solid var(--border-color)",
              background: "var(--bg-surface-muted)",
              cursor: "pointer",
            }}
          >
            <input
              type="checkbox"
              checked={wipeUserData}
              onChange={(e) => setWipeUserData(e.target.checked)}
              style={{ marginTop: 3 }}
            />
            <div>
              <div style={{ fontWeight: 600, fontSize: 13 }}>Full Data Wipe</div>
              <div className="text-muted" style={{ fontSize: 12 }}>
                Also permanently delete all owned devices, telemetry (ProductData), CommandHistory, ActivityLog, enquiries, and feedback.
              </div>
            </div>
          </label>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 6 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setDeleteTarget(null)}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-danger"
              disabled={deletingUser}
              onClick={confirmDeleteUser}
            >
              {deletingUser ? "Deleting..." : wipeUserData ? "Delete & Full Wipe" : "Delete User"}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default UsersPage;
