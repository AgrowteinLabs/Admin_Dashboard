import { useCallback, useEffect, useMemo, useState } from "react";
import {
  MdCloudUpload,
  MdRefresh,
  MdRocketLaunch,
  MdSync,
  MdCancel,
  MdCheckCircle,
  MdErrorOutline,
} from "react-icons/md";
import { toast } from "react-toastify";
import {
  getOtaHealth,
  listFirmwareReleases,
  uploadFirmwareRelease,
  listOtaJobs,
  createOtaJob,
  refreshOtaJobStatus,
  cancelOtaJob,
  syncDeviceInfo,
  updateDeviceOtaMeta,
} from "../../api/adminOtaApi";
import { getAdminDevices } from "../../api/adminDevicesApi";
import { extractErrorMessage } from "../../api/apiClient";
import PageHeader from "../../components/common/PageHeader";
import EmptyState from "../../components/common/EmptyState";

const formatBytes = (bytes) => {
  if (!bytes) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const FirmwareOtaPage = () => {
  const [health, setHealth] = useState(null);
  const [releases, setReleases] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [devices, setDevices] = useState([]);
  const [loading, setLoading] = useState(true);

  // Upload form
  const [variant, setVariant] = useState("");
  const [version, setVersion] = useState("");
  const [changelog, setChangelog] = useState("");
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);

  // Deploy job form
  const [selectedReleaseId, setSelectedReleaseId] = useState("");
  const [selectedUids, setSelectedUids] = useState([]);
  const [maxPerMinute, setMaxPerMinute] = useState("5");
  const [deploying, setDeploying] = useState(false);

  // Edit device OTA metadata inline
  const [editingUid, setEditingUid] = useState(null);
  const [editVariant, setEditVariant] = useState("");
  const [editThingName, setEditThingName] = useState("");

  const loadAll = useCallback(async () => {
    try {
      setLoading(true);
      const [hRes, rRes, jRes, dRes] = await Promise.all([
        getOtaHealth().catch(() => null),
        listFirmwareReleases(),
        listOtaJobs(),
        getAdminDevices({ limit: 100, offset: 0 }),
      ]);
      if (hRes?.health) setHealth(hRes.health);
      const relList = rRes?.releases || [];
      setReleases(relList);
      if (!selectedReleaseId && relList.length > 0) {
        setSelectedReleaseId(relList[0]._id);
      }
      setJobs(jRes?.jobs || []);
      const devList = dRes?.devices || dRes?.data?.devices || [];
      setDevices(Array.isArray(devList) ? devList : []);
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to load OTA data."));
    } finally {
      setLoading(false);
    }
  }, [selectedReleaseId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const selectedRelease = useMemo(
    () => releases.find((r) => r._id === selectedReleaseId) || null,
    [releases, selectedReleaseId]
  );

  const eligibleDevices = useMemo(() => {
    if (!selectedRelease) return devices;
    return devices.filter(
      (d) =>
        !d.firmwareVariant ||
        d.firmwareVariant.toLowerCase() === selectedRelease.variant.toLowerCase()
    );
  }, [devices, selectedRelease]);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!variant.trim() || !version.trim() || !file) {
      toast.error("Variant, version, and .bin file are required.");
      return;
    }
    try {
      setUploading(true);
      const fd = new FormData();
      fd.append("variant", variant.trim().toLowerCase());
      fd.append("version", version.trim());
      fd.append("changelog", changelog.trim());
      fd.append("firmware", file);
      const res = await uploadFirmwareRelease(fd);
      toast.success(res?.message || "Firmware uploaded to S3.");
      setVersion("");
      setChangelog("");
      setFile(null);
      await loadAll();
    } catch (err) {
      toast.error(extractErrorMessage(err, "Firmware upload failed."));
    } finally {
      setUploading(false);
    }
  };

  const toggleUid = (uid) => {
    setSelectedUids((prev) =>
      prev.includes(uid) ? prev.filter((u) => u !== uid) : [...prev, uid]
    );
  };

  const handleDeploy = async (e) => {
    e.preventDefault();
    if (!selectedReleaseId || selectedUids.length === 0) {
      toast.error("Select a firmware release and at least one device.");
      return;
    }
    try {
      setDeploying(true);
      const res = await createOtaJob({
        releaseId: selectedReleaseId,
        uids: selectedUids,
        maxPerMinute: Number(maxPerMinute) || undefined,
      });
      toast.success(res?.message || "AWS IoT OTA Job created.");
      setSelectedUids([]);
      await loadAll();
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to start OTA job."));
    } finally {
      setDeploying(false);
    }
  };

  const handleRefreshJob = async (jobId) => {
    try {
      await refreshOtaJobStatus(jobId);
      toast.success(`Refreshed ${jobId}`);
      await loadAll();
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to refresh job."));
    }
  };

  const handleCancelJob = async (jobId) => {
    try {
      await cancelOtaJob(jobId, "Canceled from Admin Console");
      toast.success(`Canceled ${jobId}`);
      await loadAll();
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to cancel job."));
    }
  };

  const handleSyncInfo = async (uid) => {
    try {
      const res = await syncDeviceInfo(uid);
      toast.info(res?.message || `Requested info from ${uid}`);
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to send GetDeviceInfo."));
    }
  };

  const handleSaveMeta = async (uid) => {
    try {
      await updateDeviceOtaMeta(uid, {
        firmwareVariant: editVariant.trim() || null,
        thingName: editThingName.trim() || null,
      });
      toast.success(`Updated OTA metadata for ${uid}`);
      setEditingUid(null);
      await loadAll();
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to update OTA metadata."));
    }
  };

  return (
    <div className="page-container">
      <PageHeader
        title="Firmware & OTA Rollouts"
        subtitle="Manage per-variant ESP32-S3 binaries on S3 and deploy AWS IoT Jobs"
        actions={
          <button
            type="button"
            className="btn btn-outline"
            onClick={loadAll}
            disabled={loading}
          >
            <MdRefresh size={18} />
            Refresh
          </button>
        }
      />

      {health && (
        <div className="surface-card" style={{ marginBottom: 16, padding: 14 }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 18, alignItems: "center" }}>
            <strong>AWS OTA Status ({health.region}):</strong>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              {health.s3?.ok ? <MdCheckCircle color="#16a34a" /> : <MdErrorOutline color="#dc2626" />}
              S3 ({health.bucket}){health.s3?.error ? `: ${health.s3.error}` : ""}
            </span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              {health.iot?.ok ? <MdCheckCircle color="#16a34a" /> : <MdErrorOutline color="#dc2626" />}
              AWS IoT Jobs{health.iot?.error ? `: ${health.iot.error}` : ""}
            </span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              {health.presignRole?.ok ? <MdCheckCircle color="#16a34a" /> : <MdErrorOutline color="#dc2626" />}
              Presign Role{health.presignRole?.error ? `: ${health.presignRole.error}` : ""}
            </span>
          </div>
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))", gap: 16, marginBottom: 20 }}>
        {/* Upload Release */}
        <form className="surface-card" onSubmit={handleUpload} style={{ padding: 18 }}>
          <h3 style={{ marginTop: 0, display: "flex", alignItems: "center", gap: 8 }}>
            <MdCloudUpload size={20} /> Upload Firmware Binary
          </h3>
          <div style={{ display: "grid", gap: 10 }}>
            <label>
              <span>Hardware Variant (e.g. biju-farmv1)</span>
              <input
                type="text"
                className="form-input"
                value={variant}
                onChange={(e) => setVariant(e.target.value)}
                placeholder="biju-farmv1"
                required
              />
            </label>
            <label>
              <span>Semver Version (e.g. 1.0.9)</span>
              <input
                type="text"
                className="form-input"
                value={version}
                onChange={(e) => setVersion(e.target.value)}
                placeholder="1.0.9"
                required
              />
            </label>
            <label>
              <span>Changelog (optional)</span>
              <input
                type="text"
                className="form-input"
                value={changelog}
                onChange={(e) => setChangelog(e.target.value)}
                placeholder="Safety & sensor fixes"
              />
            </label>
            <label>
              <span>Firmware Binary (.bin)</span>
              <input
                type="file"
                accept=".bin"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                required
              />
            </label>
            <button type="submit" className="btn btn-primary" disabled={uploading}>
              {uploading ? "Uploading to S3..." : "Upload Release"}
            </button>
          </div>
        </form>

        {/* Deploy OTA Job */}
        <form className="surface-card" onSubmit={handleDeploy} style={{ padding: 18 }}>
          <h3 style={{ marginTop: 0, display: "flex", alignItems: "center", gap: 8 }}>
            <MdRocketLaunch size={20} /> Deploy OTA Job
          </h3>
          <div style={{ display: "grid", gap: 10 }}>
            <label>
              <span>Select Release</span>
              <select
                className="form-input"
                value={selectedReleaseId}
                onChange={(e) => {
                  setSelectedReleaseId(e.target.value);
                  setSelectedUids([]);
                }}
              >
                <option value="">-- Choose release --</option>
                {releases.map((r) => (
                  <option key={r._id} value={r._id}>
                    {r.variant} v{r.version} ({formatBytes(r.sizeBytes)})
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Rollout Rate (devices / minute)</span>
              <input
                type="number"
                min="1"
                max="100"
                className="form-input"
                value={maxPerMinute}
                onChange={(e) => setMaxPerMinute(e.target.value)}
              />
            </label>
            <div>
              <div style={{ fontWeight: 600, marginBottom: 6 }}>
                Target Devices ({selectedUids.length} selected)
              </div>
              <div style={{ maxHeight: 160, overflowY: "auto", border: "1px solid var(--border-color, #e5e7eb)", borderRadius: 6, padding: 8 }}>
                {eligibleDevices.length === 0 ? (
                  <div style={{ opacity: 0.7, fontSize: 13 }}>No matching devices found.</div>
                ) : (
                  eligibleDevices.map((d) => (
                    <label
                      key={d.uid}
                      style={{ display: "flex", alignItems: "center", gap: 8, padding: "4px 0", opacity: d.thingName ? 1 : 0.55 }}
                    >
                      <input
                        type="checkbox"
                        disabled={!d.thingName}
                        checked={selectedUids.includes(d.uid)}
                        onChange={() => toggleUid(d.uid)}
                      />
                      <span>
                        <strong>{d.uid}</strong> ({d.alias || "Controller"}) —{" "}
                        {d.thingName ? d.thingName : "No thingName synced"}
                        {d.firmwareVersion ? ` · v${d.firmwareVersion}` : ""}
                      </span>
                    </label>
                  ))
                )}
              </div>
            </div>
            <button type="submit" className="btn btn-primary" disabled={deploying || selectedUids.length === 0}>
              {deploying ? "Creating IoT Job..." : "Start OTA Rollout"}
            </button>
          </div>
        </form>
      </div>

      {/* Devices OTA Identity Table */}
      <div className="surface-card" style={{ padding: 18, marginBottom: 20 }}>
        <h3 style={{ marginTop: 0 }}>Device OTA Identity & Versions</h3>
        {devices.length === 0 ? (
          <EmptyState title="No devices" message="Pre-provision devices first." />
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>UID</th>
                  <th>Alias</th>
                  <th>Thing Name (agr&lt;MAC&gt;)</th>
                  <th>Variant</th>
                  <th>FW Version</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {devices.map((d) => (
                  <tr key={d.uid}>
                    <td><strong>{d.uid}</strong></td>
                    <td>{d.customName || d.alias || "-"}</td>
                    <td>
                      {editingUid === d.uid ? (
                        <input
                          type="text"
                          className="form-input"
                          value={editThingName}
                          onChange={(e) => setEditThingName(e.target.value)}
                          placeholder="agr28:84:85:2A:06:9C"
                        />
                      ) : (
                        d.thingName || <span style={{ opacity: 0.6 }}>Pending sync</span>
                      )}
                    </td>
                    <td>
                      {editingUid === d.uid ? (
                        <input
                          type="text"
                          className="form-input"
                          value={editVariant}
                          onChange={(e) => setEditVariant(e.target.value)}
                          placeholder="biju-farmv1"
                        />
                      ) : (
                        d.firmwareVariant || "-"
                      )}
                    </td>
                    <td>{d.firmwareVersion || "-"}</td>
                    <td style={{ display: "flex", gap: 6 }}>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => handleSyncInfo(d.uid)}
                        title="Publish GetDeviceInfo to esp32/{uid}/sub"
                      >
                        <MdSync size={16} /> Sync
                      </button>
                      {editingUid === d.uid ? (
                        <>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => handleSaveMeta(d.uid)}
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => setEditingUid(null)}
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => {
                            setEditingUid(d.uid);
                            setEditVariant(d.firmwareVariant || "");
                            setEditThingName(d.thingName || "");
                          }}
                        >
                          Edit
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* OTA Jobs Table */}
      <div className="surface-card" style={{ padding: 18 }}>
        <h3 style={{ marginTop: 0 }}>Recent OTA Rollout Jobs</h3>
        {jobs.length === 0 ? (
          <EmptyState title="No OTA jobs yet" message="Upload a firmware binary and start a rollout above." />
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Job ID</th>
                  <th>Variant / Version</th>
                  <th>AWS Status</th>
                  <th>Targets</th>
                  <th>Created</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {jobs.map((job) => (
                  <tr key={job.jobId}>
                    <td><code>{job.jobId}</code></td>
                    <td>{job.variant} v{job.version}</td>
                    <td><strong>{job.awsStatus}</strong></td>
                    <td>
                      {(job.targets || []).map((t) => (
                        <div key={t.uid} style={{ fontSize: 12 }}>
                          {t.uid} ({t.thingName}): <strong>{t.status}</strong>
                        </div>
                      ))}
                    </td>
                    <td>{new Date(job.createdAt).toLocaleString()}</td>
                    <td style={{ display: "flex", gap: 6 }}>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => handleRefreshJob(job.jobId)}
                      >
                        <MdRefresh size={16} /> Sync Status
                      </button>
                      {job.awsStatus === "IN_PROGRESS" && (
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => handleCancelJob(job.jobId)}
                        >
                          <MdCancel size={16} /> Cancel
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default FirmwareOtaPage;
