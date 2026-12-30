import { useCallback, useEffect, useMemo, useState } from "react";
import { MdSystemUpdate,
  MdCloudUpload,
  MdRefresh,
  MdRocketLaunch,
  MdSync,
  MdCancel,
  MdCheckCircle,
  MdErrorOutline,
  MdEdit,
  MdSave,
  MdClose,
  MdDeleteOutline,
} from "react-icons/md";
import { toast } from "react-toastify";
import {
  getOtaHealth,
  listFirmwareReleases,
  uploadFirmwareRelease,
  deleteFirmwareRelease,
  listOtaJobs,
  createOtaJob,
  refreshOtaJobStatus,
  cancelOtaJob,
  deleteOtaJob,
  clearFinishedOtaJobs,
  syncDeviceInfo,
  updateDeviceOtaMeta,
} from "../../api/adminOtaApi";
import { getAdminDevices } from "../../api/adminDevicesApi";
import { extractErrorMessage } from "../../api/apiClient";
import PageHeader from "../../components/common/PageHeader";
import StatusBadge from "../../components/common/StatusBadge";
import Pagination from "../../components/common/Pagination";
import EmptyState from "../../components/common/EmptyState";
import ConfirmDialog from "../../components/common/ConfirmDialog";

const DEVICE_LIMIT = 15;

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
  const [loading, setLoading] = useState(true);

  // Paginated & searchable devices for OTA Identity table
  const [devices, setDevices] = useState([]);
  const [deviceTotal, setDeviceTotal] = useState(0);
  const [deviceOffset, setDeviceOffset] = useState(0);
  const [deviceSearch, setDeviceSearch] = useState("");
  const [syncFilter, setSyncFilter] = useState("synced"); // "" | "synced" | "pending"
  const [syncingUid, setSyncingUid] = useState("");

  // Target devices for Deploy OTA Job
  const [targetDevices, setTargetDevices] = useState([]);
  const [targetSearch, setTargetSearch] = useState("");
  const [onlySyncedTargets, setOnlySyncedTargets] = useState(true);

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

  // Confirmation dialog state
  const [confirmState, setConfirmState] = useState(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  const loadOtaCore = useCallback(async () => {
    try {
      setLoading(true);
      const [hRes, rRes, jRes] = await Promise.all([
        getOtaHealth().catch(() => null),
        listFirmwareReleases(),
        listOtaJobs(),
      ]);
      if (hRes?.health) setHealth(hRes.health);
      const relList = rRes?.releases || [];
      setReleases(relList);
      if (!selectedReleaseId && relList.length > 0) {
        setSelectedReleaseId(relList[0]._id);
      }
      setJobs(jRes?.jobs || []);
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to load OTA data."));
    } finally {
      setLoading(false);
    }
  }, [selectedReleaseId]);

  const loadIdentityDevices = useCallback(async () => {
    try {
      const res = await getAdminDevices({
        limit: DEVICE_LIMIT,
        offset: deviceOffset,
        q: deviceSearch.trim(),
      });
      const list =
        res?.devices || res?.data?.devices || res?.data || (Array.isArray(res) ? res : []);
      const count =
        res?.total ?? res?.pagination?.total ?? res?.data?.total ?? list.length;
      setDevices(Array.isArray(list) ? list : []);
      setDeviceTotal(Number(count) || 0);
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to load devices."));
    }
  }, [deviceOffset, deviceSearch]);

  const loadTargetDevices = useCallback(async () => {
    try {
      const res = await getAdminDevices({
        limit: 100,
        offset: 0,
        q: targetSearch.trim(),
      });
      const list =
        res?.devices || res?.data?.devices || res?.data || (Array.isArray(res) ? res : []);
      setTargetDevices(Array.isArray(list) ? list : []);
    } catch {
      // ignore target lookup errors
    }
  }, [targetSearch]);

  const loadAll = useCallback(async () => {
    await Promise.all([loadOtaCore(), loadIdentityDevices(), loadTargetDevices()]);
  }, [loadOtaCore, loadIdentityDevices, loadTargetDevices]);

  useEffect(() => {
    loadOtaCore();
  }, [loadOtaCore]);

  useEffect(() => {
    loadIdentityDevices();
  }, [loadIdentityDevices]);

  useEffect(() => {
    loadTargetDevices();
  }, [loadTargetDevices]);

  const selectedRelease = useMemo(
    () => releases.find((r) => r._id === selectedReleaseId) || null,
    [releases, selectedReleaseId]
  );

  const visibleIdentityDevices = useMemo(() => {
    if (!syncFilter) return devices;
    if (syncFilter === "synced") return devices.filter((d) => Boolean(d.thingName));
    return devices.filter((d) => !d.thingName);
  }, [devices, syncFilter]);

  const eligibleTargetDevices = useMemo(() => {
    let list = targetDevices;
    if (selectedRelease) {
      list = list.filter(
        (d) =>
          !d.firmwareVariant ||
          d.firmwareVariant.toLowerCase() === selectedRelease.variant.toLowerCase()
      );
    }
    if (onlySyncedTargets) {
      list = list.filter((d) => Boolean(d.thingName));
    }
    // Sort synced + online devices first so ready targets are easy to spot
    return [...list].sort((a, b) => {
      const aReady = a.thingName ? 1 : 0;
      const bReady = b.thingName ? 1 : 0;
      if (aReady !== bReady) return bReady - aReady;
      return (b.online ? 1 : 0) - (a.online ? 1 : 0);
    });
  }, [targetDevices, selectedRelease, onlySyncedTargets]);

  const selectableTargetUids = useMemo(
    () => eligibleTargetDevices.filter((d) => Boolean(d.thingName)).map((d) => d.uid),
    [eligibleTargetDevices]
  );

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!variant.trim() || !version.trim() || !file) {
      toast.error("Variant, version, and .bin file are required.");
      return;
    }
    try {
      setUploading(true);
      const res = await uploadFirmwareRelease({
        variant: variant.trim().toLowerCase(),
        version: version.trim(),
        changelog: changelog.trim(),
        file,
      });
      toast.success(res?.message || "Firmware uploaded to S3.");
      if (res?.release?._id) {
        setSelectedReleaseId(res.release._id);
        setSelectedUids([]);
      }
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

  const handleSelectAllTargets = () => {
    const allSelected =
      selectableTargetUids.length > 0 &&
      selectableTargetUids.every((u) => selectedUids.includes(u));
    if (allSelected) {
      setSelectedUids((prev) => prev.filter((u) => !selectableTargetUids.includes(u)));
    } else {
      setSelectedUids((prev) => Array.from(new Set([...prev, ...selectableTargetUids])));
    }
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
      await loadOtaCore();
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to refresh job."));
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

  const handleCancelJob = (jobId) => {
    setConfirmState({
      title: "Cancel OTA Job",
      message: `Cancel active OTA job "${jobId}"? Devices that have not yet started will skip this rollout.`,
      confirmLabel: "Cancel Job",
      confirmVariant: "danger",
      action: async () => {
        try {
          await cancelOtaJob(jobId, "Canceled from Admin Console");
          toast.success(`Canceled ${jobId}`);
          await loadOtaCore();
        } catch (err) {
          toast.error(extractErrorMessage(err, "Failed to cancel job."));
        }
      },
    });
  };

  const handleDeleteRelease = (rel) => {
    setConfirmState({
      title: "Delete Firmware Binary from S3",
      message: `Permanently delete ${rel.variant} v${rel.version} (${rel.fileName}) from S3? Devices still needing this version won't be able to download it.`,
      confirmLabel: "Delete from S3",
      confirmVariant: "danger",
      action: async () => {
        try {
          const res = await deleteFirmwareRelease(rel._id);
          toast.success(res?.message || `Deleted ${rel.variant} v${rel.version}`);
          if (selectedReleaseId === rel._id) {
            setSelectedReleaseId("");
            setSelectedUids([]);
          }
          await loadOtaCore();
        } catch (err) {
          toast.error(extractErrorMessage(err, "Failed to delete release."));
        }
      },
    });
  };

  const handleDeleteJob = (jobId) => {
    setConfirmState({
      title: "Delete OTA Job",
      message: `Remove OTA job "${jobId}" from the dashboard and AWS IoT?`,
      confirmLabel: "Delete Job",
      confirmVariant: "danger",
      action: async () => {
        try {
          await deleteOtaJob(jobId);
          toast.success(`Removed job ${jobId}`);
          await loadOtaCore();
        } catch (err) {
          toast.error(extractErrorMessage(err, "Failed to delete job."));
        }
      },
    });
  };

  const handleClearFinishedJobs = () => {
    setConfirmState({
      title: "Clear Finished OTA Jobs",
      message: "Remove all completed, canceled, and failed jobs from this list?",
      confirmLabel: "Clear Finished",
      confirmVariant: "danger",
      action: async () => {
        try {
          const res = await clearFinishedOtaJobs();
          toast.success(res?.message || "Cleared finished OTA jobs.");
          await loadOtaCore();
        } catch (err) {
          toast.error(extractErrorMessage(err, "Failed to clear finished jobs."));
        }
      },
    });
  };

  const handleSyncInfo = async (uid) => {
    try {
      setSyncingUid(uid);
      const res = await syncDeviceInfo(uid);
      toast.info(res?.message || `Requested GetDeviceInfo from ${uid}. Refreshing in 2.5s...`);
      setTimeout(() => {
        loadIdentityDevices();
        loadTargetDevices();
        setSyncingUid("");
      }, 2500);
    } catch (err) {
      setSyncingUid("");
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
      await Promise.all([loadIdentityDevices(), loadTargetDevices()]);
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to update OTA metadata."));
    }
  };

  return (
    <div>
      <PageHeader
        icon={<MdSystemUpdate aria-hidden="true" />}
        tone="fleet"
        title="Firmware & OTA Rollouts"
        subtitle="Upload firmware for a hardware variant and schedule rollouts to selected devices."
        actions={
          <button
            type="button"
            className="btn btn-secondary"
            onClick={loadAll}
            disabled={loading}
          >
            <MdRefresh size={16} /> Refresh
          </button>
        }
      />

      {health && (
        <div className="card" style={{ marginBottom: 20, padding: "14px 18px" }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 18, alignItems: "center", fontSize: 13 }}>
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

      <div className="grid-2" style={{ marginBottom: 20 }}>
        {/* Upload Release */}
        <form className="card form-grid" onSubmit={handleUpload}>
          <div className="card-header" style={{ marginBottom: 4 }}>
            <h2 style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <MdCloudUpload size={20} /> Upload Firmware Binary
            </h2>
          </div>

          <div className="grid-2">
            <div className="form-field">
              <label>Hardware Variant *</label>
              <input
                type="text"
                value={variant}
                onChange={(e) => setVariant(e.target.value)}
                placeholder="biju-farmv1"
                required
              />
            </div>
            <div className="form-field">
              <label>Semver Version *</label>
              <input
                type="text"
                value={version}
                onChange={(e) => setVersion(e.target.value)}
                placeholder="1.0.9"
                required
              />
            </div>
          </div>

          <div className="form-field">
            <label>Changelog (optional)</label>
            <input
              type="text"
              value={changelog}
              onChange={(e) => setChangelog(e.target.value)}
              placeholder="Safety & sensor fixes"
            />
          </div>

          <div className="form-field">
            <label>Firmware Binary (.bin) *</label>
            <input
              type="file"
              accept=".bin"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              required
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={uploading}>
            {uploading ? "Uploading to S3..." : "Upload Release"}
          </button>
        </form>

        {/* Deploy OTA Job */}
        <form className="card form-grid" onSubmit={handleDeploy}>
          <div className="card-header" style={{ marginBottom: 4 }}>
            <h2 style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <MdRocketLaunch size={20} /> Deploy OTA Job
            </h2>
          </div>

          <div className="grid-2">
            <div className="form-field">
              <label>Select Release *</label>
              <select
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
            </div>
            <div className="form-field">
              <label>Rollout Rate (devices / min)</label>
              <input
                type="number"
                min="1"
                max="100"
                value={maxPerMinute}
                onChange={(e) => setMaxPerMinute(e.target.value)}
              />
            </div>
          </div>

          <div className="form-field">
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
              <label>Target Devices ({selectedUids.length} selected)</label>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setOnlySyncedTargets((prev) => !prev)}
                >
                  {onlySyncedTargets ? "Show All" : "Synced Only"}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={selectableTargetUids.length === 0}
                  onClick={handleSelectAllTargets}
                >
                  {selectableTargetUids.length > 0 &&
                  selectableTargetUids.every((u) => selectedUids.includes(u))
                    ? "Clear Eligible"
                    : `Select Eligible (${selectableTargetUids.length})`}
                </button>
              </div>
            </div>

            <input
              type="text"
              placeholder="Search target devices by UID, alias, or thingName..."
              value={targetSearch}
              onChange={(e) => setTargetSearch(e.target.value)}
              style={{ marginBottom: 6 }}
            />

            <div
              style={{
                maxHeight: 210,
                overflowY: "auto",
                border: "1px solid var(--border-color)",
                borderRadius: "var(--radius-sm)",
                background: "var(--bg-surface-muted)",
                padding: 8,
                display: "grid",
                gap: 6,
              }}
            >
              {eligibleTargetDevices.length === 0 ? (
                <div className="text-muted" style={{ fontSize: 13, padding: 8 }}>
                  No matching devices found.
                </div>
              ) : (
                eligibleTargetDevices.map((d) => {
                  const hasThing = Boolean(d.thingName);
                  const checked = selectedUids.includes(d.uid);
                  return (
                    <label
                      key={d.uid}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 10,
                        padding: "7px 10px",
                        borderRadius: "var(--radius-sm)",
                        border: `1px solid ${checked ? "var(--primary-color)" : "var(--border-color)"}`,
                        background: checked ? "var(--primary-soft)" : "var(--bg-surface)",
                        opacity: hasThing ? 1 : 0.6,
                        cursor: hasThing ? "pointer" : "not-allowed",
                      }}
                    >
                      <span style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                        <input
                          type="checkbox"
                          disabled={!hasThing}
                          checked={checked}
                          onChange={() => toggleUid(d.uid)}
                        />
                        <span style={{ fontSize: 13 }}>
                          <strong className="mono">{d.uid}</strong>{" "}
                          <span className="text-muted">({d.customName || d.alias || "Controller"})</span>
                          <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                            {d.thingName ? d.thingName : "No thingName synced — sync or edit below"}
                            {d.firmwareVariant ? ` • ${d.firmwareVariant}` : ""}
                            {d.firmwareVersion ? ` · v${d.firmwareVersion}` : ""}
                          </div>
                        </span>
                      </span>
                      <StatusBadge
                        status={d.online ? "online" : "offline"}
                        label={d.online ? "Online" : "Offline"}
                      />
                    </label>
                  );
                })
              )}
            </div>
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            disabled={deploying || !selectedRelease || selectedUids.length === 0}
          >
            {deploying
              ? "Creating IoT Job..."
              : selectedRelease
                ? `Start OTA Rollout — ${selectedRelease.variant} v${selectedRelease.version} (${selectedUids.length})`
                : `Start OTA Rollout (${selectedUids.length})`}
          </button>
        </form>
      </div>

      {/* Devices OTA Identity Table */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-header">
          <div>
            <h2>Device OTA Identity &amp; Versions</h2>
            <p className="text-muted" style={{ fontSize: 12.5, marginTop: 2 }}>
              New or existing devices show &ldquo;Pending sync&rdquo; until they respond to Sync (GetDeviceInfo) or have their Thing Name set via Edit.
            </p>
          </div>
        </div>

        <div className="filter-bar">
          <input
            type="text"
            className="search-input"
            placeholder="Search devices by UID, alias, or custom name..."
            value={deviceSearch}
            onChange={(e) => {
              setDeviceOffset(0);
              setDeviceSearch(e.target.value);
            }}
          />
          <select
            value={syncFilter}
            onChange={(e) => setSyncFilter(e.target.value)}
          >
            <option value="">All Sync States</option>
            <option value="synced">Synced (Has Thing Name)</option>
            <option value="pending">Pending Sync</option>
          </select>
        </div>

        {visibleIdentityDevices.length === 0 ? (
          <EmptyState
            title="No matching devices"
            description="Try adjusting your search or sync filter."
          />
        ) : (
          <>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>UID</th>
                    <th>Alias</th>
                    <th>Status</th>
                    <th>Thing Name (agr&lt;MAC&gt;)</th>
                    <th>Variant</th>
                    <th>FW Version</th>
                    <th style={{ textAlign: "right" }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleIdentityDevices.map((d) => (
                    <tr key={d.uid}>
                      <td className="mono"><strong>{d.uid}</strong></td>
                      <td>{d.customName || d.alias || "—"}</td>
                      <td>
                        <StatusBadge
                          status={d.online ? "online" : "offline"}
                          label={d.online ? "Online" : "Offline"}
                        />
                      </td>
                      <td>
                        {editingUid === d.uid ? (
                          <input
                            type="text"
                            value={editThingName}
                            onChange={(e) => setEditThingName(e.target.value)}
                            placeholder="agr28:84:85:2A:06:9C"
                            style={{ width: "100%", minWidth: 180 }}
                          />
                        ) : d.thingName ? (
                          <span className="mono">{d.thingName}</span>
                        ) : (
                          <StatusBadge status="pending" label="Pending sync" />
                        )}
                      </td>
                      <td>
                        {editingUid === d.uid ? (
                          <input
                            type="text"
                            value={editVariant}
                            onChange={(e) => setEditVariant(e.target.value)}
                            placeholder="biju-farmv1"
                            style={{ width: "100%", minWidth: 130 }}
                          />
                        ) : (
                          d.firmwareVariant || "—"
                        )}
                      </td>
                      <td className="mono">{d.firmwareVersion || "—"}</td>
                      <td>
                        <div style={{ display: "flex", justifyContent: "flex-end", gap: 6 }}>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            disabled={syncingUid === d.uid}
                            onClick={() => handleSyncInfo(d.uid)}
                            title="Publish GetDeviceInfo to esp32/{uid}/sub"
                          >
                            <MdSync size={15} />
                            {syncingUid === d.uid ? "Syncing..." : "Sync"}
                          </button>
                          {editingUid === d.uid ? (
                            <>
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                onClick={() => handleSaveMeta(d.uid)}
                              >
                                <MdSave size={15} /> Save
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => setEditingUid(null)}
                              >
                                <MdClose size={15} /> Cancel
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => {
                                setEditingUid(d.uid);
                                setEditVariant(d.firmwareVariant || "");
                                setEditThingName(d.thingName || "");
                              }}
                            >
                              <MdEdit size={15} /> Edit
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <Pagination
              offset={deviceOffset}
              limit={DEVICE_LIMIT}
              total={deviceTotal}
              onPageChange={setDeviceOffset}
            />
          </>
        )}
      </div>

      {/* Uploaded Firmware Releases Table */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-header">
          <div>
            <h2>Uploaded Firmware Releases (S3)</h2>
            <p className="text-muted" style={{ fontSize: 12.5, marginTop: 2 }}>
              Stored in S3 for OTA downloads and rollbacks. Delete old binaries once all devices have updated.
            </p>
          </div>
        </div>
        {releases.length === 0 ? (
          <EmptyState
            title="No firmware releases yet"
            description="Upload a .bin file above to store it in S3."
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Variant</th>
                  <th>Version</th>
                  <th>File</th>
                  <th>Size</th>
                  <th>Uploaded</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {releases.map((rel) => (
                  <tr key={rel._id}>
                    <td><strong>{rel.variant}</strong></td>
                    <td className="mono">v{rel.version}</td>
                    <td className="mono">{rel.fileName}</td>
                    <td>{formatBytes(rel.sizeBytes)}</td>
                    <td className="text-muted">
                      {new Date(rel.createdAt).toLocaleString()}
                    </td>
                    <td>
                      <div style={{ display: "flex", justifyContent: "flex-end" }}>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => handleDeleteRelease(rel)}
                        >
                          <MdDeleteOutline size={15} /> Delete from S3
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* OTA Jobs Table */}
      <div className="card">
        <div className="card-header" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
          <h2>Recent OTA Rollout Jobs</h2>
          {jobs.some((j) => j.awsStatus !== "IN_PROGRESS") && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleClearFinishedJobs}
            >
              <MdDeleteOutline size={15} /> Clear Finished
            </button>
          )}
        </div>
        {jobs.length === 0 ? (
          <EmptyState
            title="No OTA jobs yet"
            description="Upload a firmware binary and start a rollout above."
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Job ID</th>
                  <th>Variant / Version</th>
                  <th>AWS Status</th>
                  <th>Targets</th>
                  <th>Created</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {jobs.map((job) => (
                  <tr key={job.jobId}>
                    <td className="mono">{job.jobId}</td>
                    <td>{job.variant} v{job.version}</td>
                    <td>
                      <StatusBadge status={job.awsStatus} />
                    </td>
                    <td>
                      {(job.targets || []).map((t) => (
                        <div key={t.uid} style={{ fontSize: 12 }}>
                          <span className="mono">{t.uid}</span> ({t.thingName}):{" "}
                          <strong>{t.status}</strong>
                        </div>
                      ))}
                    </td>
                    <td className="text-muted">
                      {new Date(job.createdAt).toLocaleString()}
                    </td>
                    <td>
                      <div style={{ display: "flex", justifyContent: "flex-end", gap: 6 }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => handleRefreshJob(job.jobId)}
                        >
                          <MdRefresh size={15} /> Sync Status
                        </button>
                        {job.awsStatus === "IN_PROGRESS" ? (
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => handleCancelJob(job.jobId)}
                          >
                            <MdCancel size={15} /> Cancel
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => handleDeleteJob(job.jobId)}
                            title="Delete job from list and AWS IoT"
                          >
                            <MdDeleteOutline size={15} /> Delete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmDialog
        isOpen={Boolean(confirmState)}
        onClose={() => !confirmLoading && setConfirmState(null)}
        onConfirm={runConfirmAction}
        title={confirmState?.title}
        message={confirmState?.message || ""}
        confirmLabel={confirmState?.confirmLabel}
        confirmVariant={confirmState?.confirmVariant || "danger"}
        loading={confirmLoading}
      />
    </div>
  );
};

export default FirmwareOtaPage;
