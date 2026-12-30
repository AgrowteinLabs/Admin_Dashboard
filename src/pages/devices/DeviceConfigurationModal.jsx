import { useEffect, useState } from "react";
import { MdAdd, MdDeleteOutline, MdSave, MdSensors, MdSettingsInputComponent } from "react-icons/md";
import "./DeviceConfigurationModal.scss";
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
  const [sensorQuery, setSensorQuery] = useState("");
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
    const pins = draft.map((control) => control.pin.trim().toUpperCase());
    if (pins.some((pin, index) => !pin || !draft[index].name.trim()) ||
        new Set(pins).size !== pins.length) {
      setError("Each control needs a name and a unique pin.");
      return;
    }
    const invalidRange = draft.find((row) => row.supportsAuto &&
      (Number(row.min ?? 0) > Number(row.threshHold ?? 0) ||
       Number(row.threshHold ?? 0) > Number(row.max ?? 0)));
    if (invalidRange) {
      setError(`Set the threshold between the minimum and maximum for ${invalidRange.name}.`);
      return;
    }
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

  const visibleSensors = sensorOptions.filter((sensor) =>
    `${sensor.name} ${sensor.unit || ""}`.toLowerCase().includes(sensorQuery.trim().toLowerCase())
  );

  return (
    <Modal isOpen onClose={() => !saving && onClose()} title={`Device configuration · ${uid}`} maxWidth={840}>
      <form className="device-config" onSubmit={save}>
        <p className="device-config__notice">Changes apply to the saved configuration. This editor sends no commands to the device.</p>
        <section className="device-config__section" aria-labelledby="device-controls-title">
        <header className="device-config__heading">
          <div><h4 id="device-controls-title"><MdSettingsInputComponent aria-hidden="true" /> Controls <span>{draft.length}</span></h4>
          <p>Use the pin configured on the device. Disable active schedules or timers before changing their pins.</p></div>
          <button type="button" className="btn btn-secondary" disabled={saving} onClick={() => setDraft((rows) => [
            ...rows, { key: crypto.randomUUID(), name: "", pin: "", supportsAuto: false },
          ])}><MdAdd aria-hidden="true" /> Add control</button>
        </header>
        {draft.length === 0 && <p className="device-config__empty">No controls configured. Add a control to get started.</p>}
        {draft.map((row) => (
          <fieldset key={row.key} className="device-config__control form-grid" disabled={saving}>
            <legend>{row.name || "New control"}</legend>
            <div className="grid-2">
              <label className="form-field">Control name
                <input required placeholder="e.g. Exhaust fan" value={row.name ?? ""} onChange={(event) => edit(row.key, "name", event.target.value)} />
              </label>
              <label className="form-field">Pin
                <input required placeholder="e.g. D1" value={row.pin ?? ""} onChange={(event) => edit(row.key, "pin", event.target.value)} />
              </label>
            </div>
            <label>
              <input type="checkbox" checked={row.supportsAuto} onChange={(event) => edit(row.key, "supportsAuto", event.target.checked)} /> Supports automatic control
            </label>
            {row.supportsAuto && (
              <div className="device-config__numbers">
                {numberFields.map(([field, label]) => (
                  <label className="form-field" key={field}>{label}
                    <input type="number" step="any" required value={row[field] ?? 0} onChange={(event) => edit(row.key, field, event.target.value)} />
                  </label>
                ))}
              </div>
            )}
            <button type="button" className="btn btn-secondary btn-sm device-config__remove" onClick={() => setDraft((rows) => rows.filter((item) => item.key !== row.key))}><MdDeleteOutline aria-hidden="true" /> Remove control</button>
          </fieldset>
        ))}
        </section>

        <fieldset className="device-config__section device-config__sensors" disabled={saving}>
          <legend><MdSensors aria-hidden="true" /> Sensors <span>{selected.length} assigned</span></legend>
          <p>Choose which sensor definitions to assign to this device.</p>
          {catalog && sensorOptions.length > 0 && (
            <label className="form-field">Find a sensor
              <input type="search" value={sensorQuery} onChange={(event) => setSensorQuery(event.target.value)} placeholder="Search by name or unit" />
            </label>
          )}
          {!catalog && !error && <p>Loading sensors…</p>}
          {catalog && sensorOptions.length === 0 && <p>No sensor definitions are available.</p>}
          {catalog && sensorOptions.length > 0 && visibleSensors.length === 0 && <p>No sensors match your search.</p>}
          <div className="device-config__sensor-list">
          {visibleSensors.map((sensor) => {
            const id = sensor._id || sensor.id;
            return (
              <label className="device-config__sensor" key={id}>
                <input type="checkbox" checked={selected.includes(id)} onChange={(event) => {
                  const checked = event.target.checked;
                  setSelected((ids) => checked ? [...ids, id] : ids.filter((value) => value !== id));
                }} /> {sensor.name}{sensor.unit ? ` (${sensor.unit})` : ""}
              </label>
            );
          })}
          </div>
        </fieldset>

        {error && <p className="device-config__error" role="alert">{error}</p>}
        <div className="device-config__footer modal-actions">
          <button type="button" className="btn btn-secondary" disabled={saving} onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={saving || !catalog}><MdSave aria-hidden="true" /> {saving ? "Saving…" : "Save configuration"}</button>
        </div>
      </form>
    </Modal>
  );
};

export default DeviceConfigurationModal;
