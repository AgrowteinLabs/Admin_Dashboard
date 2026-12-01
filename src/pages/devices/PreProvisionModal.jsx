import PropTypes from "prop-types";
import { MdAdd, MdCheck, MdDelete } from "react-icons/md";
import Modal from "../../components/common/Modal";
import "./PreProvisionModal.scss";

const PreProvisionModal = ({
  isOpen,
  onClose,
  form,
  setForm,
  emptyControl,
  productsList,
  usersList,
  sensorsList,
  saving,
  onSubmit,
}) => {
  const updateControl = (idx, patch) => {
    setForm((prev) => {
      const next = [...prev.controls];
      next[idx] = { ...next[idx], ...patch };
      return { ...prev, controls: next };
    });
  };

  const toggleSensor = (id) => {
    setForm((prev) => {
      const exists = prev.selectedSensorIds.includes(id);
      const next = exists
        ? prev.selectedSensorIds.filter((x) => x !== id)
        : [...prev.selectedSensorIds, id];
      return { ...prev, selectedSensorIds: next };
    });
  };

  const allSensorIds = sensorsList.map((s) => s._id || s.id);
  const allSelected =
    allSensorIds.length > 0 &&
    allSensorIds.every((id) => form.selectedSensorIds.includes(id));

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Pre-Provision New Device"
      maxWidth={780}
    >
      <form onSubmit={onSubmit} className="preprovision-form">
        {/* Section 1: Identity & Ownership */}
        <div className="pp-section">
          <div className="pp-section-header">
            <span className="pp-section-title">1. Device Identity & Ownership</span>
          </div>

          <div className="grid-2">
            <div className="form-field">
              <label>Device UID *</label>
              <input
                type="text"
                required
                placeholder="e.g. abc001"
                value={form.uid}
                onChange={(e) => setForm({ ...form, uid: e.target.value })}
              />
            </div>
            <div className="form-field">
              <label>Alias (Optional)</label>
              <input
                type="text"
                placeholder="Greenhouse Pump 1"
                value={form.alias}
                onChange={(e) => setForm({ ...form, alias: e.target.value })}
              />
            </div>
          </div>

          <div className="grid-3">
            <div className="form-field">
              <label>Product Model</label>
              <select
                value={form.productId}
                onChange={(e) => setForm({ ...form, productId: e.target.value })}
              >
                <option value="">None</option>
                {productsList.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name} ({p.modelNumber})
                  </option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <label>Billing Status</label>
              <select
                value={form.billingStatus}
                onChange={(e) => setForm({ ...form, billingStatus: e.target.value })}
              >
                <option value="ACTIVE">ACTIVE</option>
                <option value="GRACE">GRACE</option>
                <option value="SUSPENDED_BLOCKED">SUSPENDED_BLOCKED</option>
              </select>
            </div>
            <div className="form-field">
              <label>Assign User (Optional)</label>
              <select
                value={form.userId}
                onChange={(e) => setForm({ ...form, userId: e.target.value })}
              >
                <option value="">Leave Unclaimed</option>
                {usersList.map((u) => (
                  <option key={u._id || u.id} value={u._id || u.id}>
                    {u.fullName || u.email} ({u.email})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Section 2: Controls / Relays */}
        <div className="pp-section">
          <div className="pp-section-header">
            <span className="pp-section-title">
              2. Controls / Relays
              <span className="pp-count-pill">{form.controls.length} configured</span>
            </span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() =>
                setForm((prev) => ({
                  ...prev,
                  controls: [
                    ...prev.controls,
                    emptyControl(`P${prev.controls.length + 1}`),
                  ],
                }))
              }
            >
              <MdAdd size={15} /> Add Relay
            </button>
          </div>

          {form.controls.length === 0 ? (
            <p className="text-muted" style={{ fontSize: 12.5 }}>
              No relays configured. Click &ldquo;Add Relay&rdquo; to add a control pin.
            </p>
          ) : (
            <div className="pp-controls-list">
              {form.controls.map((ctrl, idx) => (
                <div
                  key={idx}
                  className={`pp-control-card ${ctrl.supportsAuto ? "is-auto" : ""}`}
                >
                  <div className="pp-control-row">
                    <input
                      type="text"
                      placeholder="Pin (P1)"
                      value={ctrl.pin}
                      onChange={(e) => updateControl(idx, { pin: e.target.value })}
                    />
                    <input
                      type="text"
                      placeholder="Control Name (e.g. Fan, Pump)"
                      value={ctrl.name}
                      onChange={(e) => updateControl(idx, { name: e.target.value })}
                    />
                    <button
                      type="button"
                      role="switch"
                      aria-checked={Boolean(ctrl.supportsAuto)}
                      className={`pp-auto-toggle ${ctrl.supportsAuto ? "active" : ""}`}
                      onClick={() =>
                        updateControl(idx, { supportsAuto: !ctrl.supportsAuto })
                      }
                    >
                      <span>Auto</span>
                      <span className="pp-switch-track" />
                    </button>
                    <button
                      type="button"
                      className="btn-icon"
                      title="Remove relay"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          controls: prev.controls.filter((_, i) => i !== idx),
                        }))
                      }
                    >
                      <MdDelete size={15} />
                    </button>
                  </div>

                  {ctrl.supportsAuto && (
                    <div className="pp-auto-params">
                      <label className="pp-mini-field">
                        <span>Min</span>
                        <input
                          type="number"
                          step="any"
                          value={ctrl.min}
                          onChange={(e) => updateControl(idx, { min: e.target.value })}
                        />
                      </label>
                      <label className="pp-mini-field">
                        <span>Max</span>
                        <input
                          type="number"
                          step="any"
                          value={ctrl.max}
                          onChange={(e) => updateControl(idx, { max: e.target.value })}
                        />
                      </label>
                      <label className="pp-mini-field">
                        <span>Threshold</span>
                        <input
                          type="number"
                          step="any"
                          value={ctrl.threshHold}
                          onChange={(e) => updateControl(idx, { threshHold: e.target.value })}
                        />
                      </label>
                      <label className="pp-mini-field">
                        <span>Offset</span>
                        <input
                          type="number"
                          step="any"
                          value={ctrl.offset}
                          onChange={(e) => updateControl(idx, { offset: e.target.value })}
                        />
                      </label>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Section 3: Sensor Catalog Picker */}
        <div className="pp-section">
          <div className="pp-section-header">
            <span className="pp-section-title">
              3. Sensors (from Catalog)
              <span className="pp-count-pill">
                {form.selectedSensorIds.length} selected
              </span>
            </span>
            {sensorsList.length > 0 && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() =>
                  setForm((prev) => ({
                    ...prev,
                    selectedSensorIds: allSelected ? [] : allSensorIds,
                  }))
                }
              >
                {allSelected ? "Clear All" : "Select All"}
              </button>
            )}
          </div>

          {sensorsList.length === 0 ? (
            <p className="text-muted" style={{ fontSize: 12.5 }}>
              No sensors found in catalog.
            </p>
          ) : (
            <div className="pp-sensor-grid">
              {sensorsList.map((s) => {
                const id = s._id || s.id;
                const selected = form.selectedSensorIds.includes(id);
                return (
                  <button
                    key={id}
                    type="button"
                    className={`pp-sensor-card ${selected ? "selected" : ""}`}
                    onClick={() => toggleSensor(id)}
                  >
                    <span className="pp-check-box">
                      {selected && <MdCheck size={13} />}
                    </span>
                    <span className="pp-sensor-info">
                      <span className="pp-sensor-name">{s.name}</span>
                      <span className="pp-sensor-unit">
                        {s.unit || s.type || "Sensor"}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="pp-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Provisioning..." : "Pre-Provision Device"}
          </button>
        </div>
      </form>
    </Modal>
  );
};

PreProvisionModal.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  form: PropTypes.object.isRequired,
  setForm: PropTypes.func.isRequired,
  emptyControl: PropTypes.func.isRequired,
  productsList: PropTypes.array.isRequired,
  usersList: PropTypes.array.isRequired,
  sensorsList: PropTypes.array.isRequired,
  saving: PropTypes.bool.isRequired,
  onSubmit: PropTypes.func.isRequired,
};

export default PreProvisionModal;
