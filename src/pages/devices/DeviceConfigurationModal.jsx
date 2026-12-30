import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import Modal from "../../components/common/Modal";
import { getSensors } from "../../api/sensorsApi";
import { extractErrorMessage } from "../../api/apiClient";
import { updateDeviceConfiguration } from "../../api/adminDevicesApi";

const numberFields = [
  ["min", "Minimum"], ["max", "Maximum"], ["threshHold", "Threshold"], ["offset", "Offset"],
];

const DeviceConfigurationModal = ({ uid, controls, sensors, onClose, onSaved }) => {
  const [draft, setDraft] = useState(() => controls.map((control) => ({
    ...control,
    key: control._id || crypto.randomUUID(),
    supportsAuto: control.supportsAuto !== false,
  })));
  const [selected, setSelected] = useState(() => sensors
    .map((sensor) => sensor.sensorId?._id ?? sensor.sensorId)
    .filter((id) => typeof id === "string"));
  const [catalog, setCatalog] = useState(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    getSensors().then((response) => {
      const rows = response?.sensors ?? response;
      if (!Array.isArray(rows)) throw new Error("Unexpected sensor list.");
      if (active) setCatalog(rows);
    }).catch((err) => {
      if (active) setError(extractErrorMessage(err, "Could not load sensors."));
    });
    return () => { active = false; };
  }, []);

  function edit(key, field, value) {
    setDraft((rows) => rows.map((row) => row.key === key ? { ...row, [field]: value } : row));
  }

  async function save(event) {
    event.preventDefault();
    if (saving || !catalog) return;
    setError("");
    setSaving(true);
    try {
      const controls = draft.map(({ _id, pin, name, supportsAuto, ...values }) => ({
        _id, pin, name, supportsAuto,
        ...(supportsAuto && Object.fromEntries(numberFields.map(([field]) => [field, Number(values[field] ?? 0)]))),
      }));
      await updateDeviceConfiguration(uid, { controls, sensorIds: selected });
      toast.success("Device configuration saved.");
      onSaved();
    } catch (err) {
      setError(extractErrorMessage(err, "Could not save the device configuration."));
    } finally {
      setSaving(false);
    }
  }

  const sensorOptions = [...(catalog || [])];
  for (const id of selected) {
    if (!sensorOptions.some((sensor) => (sensor._id || sensor.id) === id)) {
      sensorOptions.push({ _id: id, name: "Unavailable sensor (" + id + ")" });
    }
  }

  return (
    <Modal isOpen onClose={() => !saving && onClose()} title={`Edit configuration for ${uid}`} maxWidth={780}>
      <form className="form-grid" onSubmit={save}>
        <p className="text-muted">Changes update the saved device configuration. No commands are sent to the device.</p>
        <h4>Controls</h4>
        {draft.map((row) => (
          <fieldset key={row.key} className="form-grid" disabled={saving}>
            <legend>{row.name || "New control"}</legend>
            <div className="grid-2">
              <label className="form-field">Name
                <input required value={row.name ?? ""} onChange={(event) => edit(row.key, "name", event.target.value)} />
              </label>
              <label className="form-field">Pin
                <input required value={row.pin ?? ""} onChange={(event) => edit(row.key, "pin", event.target.value)} />
              </label>
            </div>
            <label>
              <input type="checkbox" checked={row.supportsAuto} onChange={(event) => edit(row.key, "supportsAuto", event.target.checked)} /> Supports automatic control
            </label>
            {row.supportsAuto && (
              <div className="grid-2">
                {numberFields.map(([field, label]) => (
                  <label className="form-field" key={field}>{label}
                    <input type="number" step="any" required value={row[field] ?? 0} onChange={(event) => edit(row.key, field, event.target.value)} />
                  </label>
                ))}
              </div>
            )}
            <button type="button" className="btn btn-danger btn-sm" onClick={() => setDraft((rows) => rows.filter((item) => item.key !== row.key))}>Remove control</button>
          </fieldset>
        ))}
        <button type="button" className="btn btn-secondary" disabled={saving} onClick={() => setDraft((rows) => [
          ...rows, { key: crypto.randomUUID(), name: "", pin: "", supportsAuto: false },
        ])}>Add control</button>

        <fieldset className="form-grid" disabled={saving}>
          <legend>Assigned sensors</legend>
          {!catalog && !error && <p>Loading sensors…</p>}
          {catalog && sensorOptions.length === 0 && <p>No sensor definitions are available.</p>}
          {sensorOptions.map((sensor) => {
            const id = sensor._id || sensor.id;
            return (
              <label key={id}>
                <input type="checkbox" checked={selected.includes(id)} onChange={(event) => {
                  const checked = event.target.checked;
                  setSelected((ids) => checked ? [...ids, id] : ids.filter((value) => value !== id));
                }} /> {sensor.name}{sensor.unit ? ` (${sensor.unit})` : ""}
              </label>
            );
          })}
        </fieldset>

        {error && <p role="alert">{error}</p>}
        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" disabled={saving} onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={saving || !catalog}>{saving ? "Saving…" : "Save configuration"}</button>
        </div>
      </form>
    </Modal>
  );
};

export default DeviceConfigurationModal;
