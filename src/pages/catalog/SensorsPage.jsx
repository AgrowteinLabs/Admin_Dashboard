import { useCallback, useEffect, useState } from "react";
import { MdSensors, MdAdd, MdEdit, MdDelete, MdRefresh } from "react-icons/md";
import { toast } from "react-toastify";
import {
  getSensors,
  createSensor,
  updateSensor,
  deleteSensor,
} from "../../api/sensorsApi";
import { extractErrorMessage } from "../../api/apiClient";
import PageHeader from "../../components/common/PageHeader";
import Modal from "../../components/common/Modal";
import EmptyState from "../../components/common/EmptyState";
import ConfirmDialog from "../../components/common/ConfirmDialog";

const emptyForm = { name: "", type: "", unit: "", description: "" };

const SensorsPage = () => {
  const [sensors, setSensors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadSensors = useCallback(async () => {
    try {
      setLoading(true);
      const data = await getSensors();
      const list = data?.sensors || data || [];
      setSensors(Array.isArray(list) ? list : []);
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to load sensors."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSensors();
  }, [loadSensors]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (s) => {
    setEditing(s);
    setForm({
      name: s.name || "",
      type: s.type || "",
      unit: s.unit || "",
      description: s.description || "",
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      if (editing) {
        await updateSensor(editing._id, form);
        toast.success("Sensor updated.");
      } else {
        await createSensor(form);
        toast.success("Sensor created.");
      }
      setModalOpen(false);
      loadSensors();
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to save sensor."));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (s) => {
    setDeleteTarget(s);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      await deleteSensor(deleteTarget._id);
      toast.success("Sensor deleted.");
      setDeleteTarget(null);
      loadSensors();
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to delete sensor."));
    } finally {
      setDeleting(false);
    }
  };

  const filtered = sensors.filter((s) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      s.name?.toLowerCase().includes(q) ||
      s.type?.toLowerCase().includes(q) ||
      s.unit?.toLowerCase().includes(q)
    );
  });

  return (
    <div>
      <PageHeader
        icon={<MdSensors aria-hidden="true" />}
        tone="catalog"
        title="Sensor Catalog"
        subtitle="Define the sensors available for device configuration."
        actions={
          <>
            <button type="button" className="btn btn-secondary" onClick={loadSensors}>
              <MdRefresh size={16} /> Refresh
            </button>
            <button type="button" className="btn btn-primary" onClick={openCreate}>
              <MdAdd size={16} /> Add Sensor
            </button>
          </>
        }
      />

      <div className="filter-bar">
        <input
          type="text"
          className="search-input"
          placeholder="Search sensors by name, type, or unit..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {loading ? (
        <div className="card loading-box">Loading sensor catalog...</div>
      ) : filtered.length === 0 ? (
        <EmptyState title="No sensors found" description="Add a sensor definition to get started." />
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Type</th>
                <th>Unit</th>
                <th>Description</th>
                <th style={{ textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((s) => (
                <tr key={s._id}>
                  <td style={{ fontWeight: 600 }}>{s.name}</td>
                  <td>{s.type || "—"}</td>
                  <td className="mono">{s.unit || "—"}</td>
                  <td className="text-muted">{s.description || "—"}</td>
                  <td>
                    <div style={{ display: "flex", justifyContent: "flex-end", gap: 6 }}>
                      <button type="button" className="btn-icon" onClick={() => openEdit(s)}>
                        <MdEdit size={16} />
                      </button>
                      <button
                        type="button"
                        className="btn-icon"
                        style={{ color: "var(--red-color)" }}
                        onClick={() => handleDelete(s)}
                      >
                        <MdDelete size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Sensor" : "Add Sensor"}
      >
        <form onSubmit={handleSave} className="form-grid">
          <div className="form-field">
            <label>Sensor Name *</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
          <div className="grid-2">
            <div className="form-field">
              <label>Type</label>
              <input
                type="text"
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
                placeholder="e.g. temperature"
              />
            </div>
            <div className="form-field">
              <label>Unit</label>
              <input
                type="text"
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
                placeholder="e.g. °C, %"
              />
            </div>
          </div>
          <div className="form-field">
            <label>Description</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Saving..." : editing ? "Update" : "Create"}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        onConfirm={confirmDelete}
        title="Delete Sensor"
        message={`Permanently delete sensor "${deleteTarget?.name || ""}"?`}
        confirmLabel="Delete Sensor"
        loading={deleting}
      />
    </div>
  );
};

export default SensorsPage;
