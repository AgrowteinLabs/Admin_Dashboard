import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import QRCode from "qrcode";
import leafLogo from "../../assets/images/leaf.png";
import { MdRouter,
  MdAdd,
  MdRefresh,
  MdOpenInNew,
  MdLink,
  MdLinkOff,
  MdDelete,
  MdQrCode2,
  MdDownload,
  MdContentCopy,
} from "react-icons/md";
import { toast } from "react-toastify";
import {
  getAdminDevices,
  preProvisionDevice,
  assignDevice,
  unclaimDevice,
  rotateClaimCode,
  deleteDevice,
} from "../../api/adminDevicesApi";
import { getAdminUsers } from "../../api/adminUsersApi";
import { getProducts } from "../../api/productsApi";
import { getSensors } from "../../api/sensorsApi";
import { extractErrorMessage } from "../../api/apiClient";
import PageHeader from "../../components/common/PageHeader";
import StatusBadge from "../../components/common/StatusBadge";
import Pagination from "../../components/common/Pagination";
import Modal from "../../components/common/Modal";
import EmptyState from "../../components/common/EmptyState";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import PreProvisionModal from "./PreProvisionModal";

const LIMIT = 20;

const DevicesPage = () => {
  const [devices, setDevices] = useState([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);

  const [q, setQ] = useState("");
  const [billingStatus, setBillingStatus] = useState("");
  const [online, setOnline] = useState("");
  const [claimed, setClaimed] = useState("");

  // Lookup lists for modals
  const [usersList, setUsersList] = useState([]);
  const [productsList, setProductsList] = useState([]);
  const [sensorsList, setSensorsList] = useState([]);

  const emptyControl = (pin = "P1") => ({
    pin,
    name: pin,
    supportsAuto: false,
    min: 0,
    max: 100,
    threshHold: 0,
    offset: 0,
  });

  // Pre-provision modal
  const [provisionOpen, setProvisionOpen] = useState(false);
  const [provisionForm, setProvisionForm] = useState({
    uid: "",
    productId: "",
    userId: "",
    alias: "",
    billingStatus: "ACTIVE",
    controls: [emptyControl("P1"), emptyControl("P2")],
    selectedSensorIds: [],
  });
  const [savingProvision, setSavingProvision] = useState(false);

  // QR modal
  const [qrTarget, setQrTarget] = useState(null);
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [rotatingCode, setRotatingCode] = useState(false);

  // Assign modal
  const [assignTarget, setAssignTarget] = useState(null);
  const [assignForm, setAssignForm] = useState({ userId: "", alias: "" });
  const [savingAssign, setSavingAssign] = useState(false);

  // Delete modal
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [wipeDeviceData, setWipeDeviceData] = useState(false);
  const [deletingDevice, setDeletingDevice] = useState(false);

  // Unclaim confirmation
  const [unclaimTargetUid, setUnclaimTargetUid] = useState("");
  const [unclaiming, setUnclaiming] = useState(false);

  const loadDevices = useCallback(async () => {
    try {
      setLoading(true);
      const res = await getAdminDevices({
        limit: LIMIT,
        offset,
        q: q.trim(),
        billingStatus,
        online,
        claimed,
      });
      const list = res?.devices || res?.data?.devices || res?.data || (Array.isArray(res) ? res : []);
      const count = res?.total ?? res?.pagination?.total ?? res?.data?.total ?? list.length;
      setDevices(Array.isArray(list) ? list : []);
      setTotal(Number(count) || 0);
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to load devices."));
    } finally {
      setLoading(false);
    }
  }, [offset, q, billingStatus, online, claimed]);

  useEffect(() => {
    loadDevices();
  }, [loadDevices]);

  useEffect(() => {
    if (!qrTarget?.uid) {
      setQrDataUrl("");
      return;
    }
    let cancelled = false;
    const payload = qrTarget.claimCode
      ? JSON.stringify({ uid: qrTarget.uid, code: qrTarget.claimCode })
      : JSON.stringify({ uid: qrTarget.uid });

    const renderBrandedQr = async () => {
      try {
        const qrCanvas = document.createElement("canvas");
        await QRCode.toCanvas(qrCanvas, payload, {
          width: 440,
          margin: 2,
          errorCorrectionLevel: "H",
          color: { dark: "#0f172a", light: "#ffffff" },
        });

        const W = 600;
        const H = 740;
        const card = document.createElement("canvas");
        card.width = W;
        card.height = H;
        const ctx = card.getContext("2d");

        // Card background
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, W, H);

        // Top emerald header bar
        const grad = ctx.createLinearGradient(0, 0, W, 110);
        grad.addColorStop(0, "#03856d");
        grad.addColorStop(1, "#026b57");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, 112);

        // Load Agrowtein leaf logo
        const logoImg = await new Promise((resolve) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = () => resolve(null);
          img.src = leafLogo;
        });

        // Header brand text + small leaf
        if (logoImg) {
          ctx.fillStyle = "rgba(255,255,255,0.18)";
          ctx.beginPath();
          ctx.roundRect(36, 26, 58, 58, 14);
          ctx.fill();
          ctx.drawImage(logoImg, 45, 35, 40, 40);
        }
        ctx.fillStyle = "#ffffff";
        ctx.font = "700 28px Inter, -apple-system, sans-serif";
        ctx.fillText("AGROWTEIN", logoImg ? 110 : 36, 56);
        ctx.fillStyle = "rgba(255,255,255,0.85)";
        ctx.font = "500 16px Inter, -apple-system, sans-serif";
        ctx.fillText("Smart Farm Controller • Official Claim QR", logoImg ? 110 : 36, 82);

        // Draw QR centered
        const qrX = (W - qrCanvas.width) / 2;
        const qrY = 148;
        ctx.drawImage(qrCanvas, qrX, qrY);

        // Center logo badge inside QR (safe with errorCorrectionLevel: "H")
        if (logoImg) {
          const badgeSize = 86;
          const bx = W / 2 - badgeSize / 2;
          const by = qrY + qrCanvas.height / 2 - badgeSize / 2;
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.roundRect(bx - 6, by - 6, badgeSize + 12, badgeSize + 12, 18);
          ctx.fill();
          ctx.strokeStyle = "#e2e8f0";
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.drawImage(logoImg, bx + 11, by + 11, badgeSize - 22, badgeSize - 22);
        }

        // Bottom info box
        ctx.fillStyle = "#f8fafc";
        ctx.beginPath();
        ctx.roundRect(48, 608, W - 96, 94, 14);
        ctx.fill();
        ctx.strokeStyle = "#e2e8f0";
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.textAlign = "center";
        ctx.fillStyle = "#0f172a";
        ctx.font = "700 22px ui-monospace, Menlo, monospace";
        const formattedCode = qrTarget.claimCode
          ? qrTarget.claimCode.replace(/(.{4})(?=.)/g, "$1-")
          : "NO SECRET CODE";
        ctx.fillText(`UID: ${qrTarget.uid}  •  ${formattedCode}`, W / 2, 648);

        ctx.fillStyle = "#64748b";
        ctx.font = "500 14px Inter, -apple-system, sans-serif";
        ctx.fillText("Scan this QR in the Agrowtein Mobile App to claim your controller", W / 2, 680);

        if (!cancelled) setQrDataUrl(card.toDataURL("image/png"));
      } catch {
        if (!cancelled) setQrDataUrl("");
      }
    };

    renderBrandedQr();
    return () => {
      cancelled = true;
    };
  }, [qrTarget]);

  const loadLookups = async () => {
    try {
      const [uRes, pRes, sRes] = await Promise.allSettled([
        getAdminUsers({ limit: 100 }),
        getProducts(),
        getSensors(),
      ]);
      if (uRes.status === "fulfilled") {
        const uList = uRes.value?.users || uRes.value?.data?.users || uRes.value?.data || [];
        setUsersList(Array.isArray(uList) ? uList : []);
      }
      if (pRes.status === "fulfilled") {
        const pList = pRes.value?.products || pRes.value || [];
        setProductsList(Array.isArray(pList) ? pList : []);
      }
      if (sRes.status === "fulfilled") {
        const sList = sRes.value?.sensors || sRes.value || [];
        setSensorsList(Array.isArray(sList) ? sList : []);
      }
    } catch {
      // ignore lookup errors
    }
  };

  const openProvisionModal = () => {
    loadLookups();
    setProvisionOpen(true);
  };

  const openAssignModal = (device) => {
    loadLookups();
    setAssignTarget(device);
    setAssignForm({
      userId: device.userId?._id || device.userId || "",
      alias: device.alias || "",
    });
  };

  const handleProvisionSubmit = async (e) => {
    e.preventDefault();
    if (!provisionForm.uid.trim()) {
      toast.warning("Device UID is required.");
      return;
    }
    try {
      setSavingProvision(true);
      const payload = {
        uid: provisionForm.uid.trim(),
        billingStatus: provisionForm.billingStatus,
      };
      if (provisionForm.productId) payload.productId = provisionForm.productId;
      if (provisionForm.userId) payload.userId = provisionForm.userId;
      if (provisionForm.alias.trim()) payload.alias = provisionForm.alias.trim();
      const validControls = (provisionForm.controls || [])
        .filter((c) => c.pin && c.pin.trim())
        .map((c) => ({
          pin: c.pin.trim(),
          name: (c.name || c.pin).trim(),
          supportsAuto: Boolean(c.supportsAuto),
          min: c.supportsAuto ? Number(c.min) || 0 : 0,
          max: c.supportsAuto ? Number(c.max) || 100 : 100,
          threshHold: c.supportsAuto ? Number(c.threshHold) || 0 : 0,
          offset: c.supportsAuto ? Number(c.offset) || 0 : 0,
        }));
      if (validControls.length) payload.controls = validControls;
      if (provisionForm.selectedSensorIds.length) {
        payload.sensors = provisionForm.selectedSensorIds.map((sensorId) => ({
          sensorId,
          state: "OFF",
        }));
      }

      const created = await preProvisionDevice(payload);
      toast.success(`Device ${payload.uid} pre-provisioned.`);
      setProvisionOpen(false);
      setProvisionForm({
        uid: "",
        productId: "",
        userId: "",
        alias: "",
        billingStatus: "ACTIVE",
        controls: [emptyControl("P1"), emptyControl("P2")],
        selectedSensorIds: [],
      });
      loadDevices();
      if (!payload.userId) {
        setQrTarget(created || { uid: payload.uid });
      }
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to pre-provision device."));
    } finally {
      setSavingProvision(false);
    }
  };

  const handleAssignSubmit = async (e) => {
    e.preventDefault();
    if (!assignForm.userId) {
      toast.warning("Please select a user.");
      return;
    }
    try {
      setSavingAssign(true);
      const payload = { userId: assignForm.userId };
      if (assignForm.alias.trim()) payload.alias = assignForm.alias.trim();
      await assignDevice(assignTarget.uid, payload);
      toast.success(`Device ${assignTarget.uid} assigned.`);
      setAssignTarget(null);
      loadDevices();
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to assign device."));
    } finally {
      setSavingAssign(false);
    }
  };

  const handleUnclaim = (uid) => {
    setUnclaimTargetUid(uid);
  };

  const confirmUnclaim = async () => {
    if (!unclaimTargetUid) return;
    try {
      setUnclaiming(true);
      await unclaimDevice(unclaimTargetUid);
      toast.success(`Device ${unclaimTargetUid} unclaimed.`);
      setUnclaimTargetUid("");
      loadDevices();
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to unclaim device."));
    } finally {
      setUnclaiming(false);
    }
  };

  return (
    <div>
      <PageHeader
        icon={<MdRouter aria-hidden="true" />}
        tone="fleet"
        title="Fleet & Devices"
        subtitle="Find devices, manage ownership, and pre-provision new hardware."
        actions={
          <>
            <button type="button" className="btn btn-secondary" onClick={loadDevices}>
              <MdRefresh size={16} /> Refresh
            </button>
            <button type="button" className="btn btn-primary" onClick={openProvisionModal}>
              <MdAdd size={16} /> Pre-Provision Device
            </button>
          </>
        }
      />

      {/* Filters */}
      <div className="filter-bar">
        <input
          type="text"
          className="search-input"
          placeholder="Search by UID, alias, or custom name..."
          value={q}
          onChange={(e) => {
            setOffset(0);
            setQ(e.target.value);
          }}
        />
        <select
          value={billingStatus}
          onChange={(e) => {
            setOffset(0);
            setBillingStatus(e.target.value);
          }}
        >
          <option value="">All Billing Statuses</option>
          <option value="ACTIVE">ACTIVE</option>
          <option value="GRACE">GRACE</option>
          <option value="SUSPENDED_BLOCKED">SUSPENDED_BLOCKED</option>
        </select>
        <select
          value={online}
          onChange={(e) => {
            setOffset(0);
            setOnline(e.target.value);
          }}
        >
          <option value="">All Connectivity</option>
          <option value="true">Online</option>
          <option value="false">Offline</option>
        </select>
        <select
          value={claimed}
          onChange={(e) => {
            setOffset(0);
            setClaimed(e.target.value);
          }}
        >
          <option value="">All Claim States</option>
          <option value="true">Claimed</option>
          <option value="false">Unclaimed</option>
        </select>
      </div>

      {loading ? (
        <div className="card loading-box">Loading fleet devices...</div>
      ) : devices.length === 0 ? (
        <EmptyState
          title="No devices match your filters"
          description="Try clearing filters or pre-provision a new device."
        />
      ) : (
        <>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>UID</th>
                  <th>Alias / Name</th>
                  <th>Connectivity</th>
                  <th>Billing</th>
                  <th>Owner</th>
                  <th>Last Seen</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {devices.map((d) => {
                  const ownerId = d.userId?._id || d.userId;
                  const ownerLabel =
                    d.userId?.fullName || d.userId?.email || d.ownerEmail || ownerId;
                  return (
                    <tr key={d._id || d.uid}>
                      <td>
                        <Link to={`/devices/${encodeURIComponent(d.uid)}`} className="link-primary mono">
                          {d.uid}
                        </Link>
                      </td>
                      <td>{d.alias || d.customName || "—"}</td>
                      <td>
                        <StatusBadge
                          status={d.online ? "online" : "offline"}
                          label={d.online ? "Online" : "Offline"}
                        />
                      </td>
                      <td>
                        <StatusBadge status={d.billingStatus || "ACTIVE"} />
                      </td>
                      <td>
                        {ownerId ? (
                          <Link to={`/users/${ownerId}`} className="link-primary">
                            {ownerLabel}
                          </Link>
                        ) : (
                          <StatusBadge status="unclaimed" label="Unclaimed" />
                        )}
                      </td>
                      <td className="text-muted">
                        {d.lastSeen ? new Date(d.lastSeen).toLocaleString() : "Never"}
                      </td>
                      <td>
                        <div style={{ display: "flex", justifyContent: "flex-end", gap: 6 }}>
                          <Link
                            to={`/devices/${encodeURIComponent(d.uid)}`}
                            className="btn btn-secondary btn-sm"
                            title="Open device console"
                          >
                            <MdOpenInNew size={14} /> Console
                          </Link>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => setQrTarget(d)}
                            title="Show Claim QR Code"
                          >
                            <MdQrCode2 size={14} /> QR
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => openAssignModal(d)}
                            title="Assign owner"
                          >
                            <MdLink size={14} /> Assign
                          </button>
                          {ownerId && (
                            <button
                              type="button"
                              className="btn btn-warning btn-sm"
                              onClick={() => handleUnclaim(d.uid)}
                              title="Unclaim device"
                            >
                              <MdLinkOff size={14} /> Unclaim
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => {
                              setDeleteTarget(d);
                              setWipeDeviceData(false);
                            }}
                            title="Delete device"
                          >
                            <MdDelete size={14} /> Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <Pagination
            offset={offset}
            limit={LIMIT}
            total={total}
            onPageChange={setOffset}
          />
        </>
      )}

      <PreProvisionModal
        isOpen={provisionOpen}
        onClose={() => setProvisionOpen(false)}
        form={provisionForm}
        setForm={setProvisionForm}
        emptyControl={emptyControl}
        productsList={productsList}
        usersList={usersList}
        sensorsList={sensorsList}
        saving={savingProvision}
        onSubmit={handleProvisionSubmit}
      />

      {/* Assign Modal */}
      <Modal
        isOpen={Boolean(assignTarget)}
        onClose={() => setAssignTarget(null)}
        title={`Assign Device ${assignTarget?.uid || ""}`}
      >
        <form onSubmit={handleAssignSubmit} className="form-grid">
          <div className="form-field">
            <label>Target User *</label>
            <select
              required
              value={assignForm.userId}
              onChange={(e) => setAssignForm({ ...assignForm, userId: e.target.value })}
            >
              <option value="">Select user...</option>
              {usersList.map((u) => (
                <option key={u._id || u.id} value={u._id || u.id}>
                  {u.fullName || u.email} ({u.email})
                </option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label>Device Alias (Optional)</label>
            <input
              type="text"
              value={assignForm.alias}
              onChange={(e) => setAssignForm({ ...assignForm, alias: e.target.value })}
              placeholder="e.g. North Polyhouse"
            />
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 6 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setAssignTarget(null)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={savingAssign}>
              {savingAssign ? "Assigning..." : "Assign Device"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Device Modal */}
      <Modal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title={`Delete Device: ${deleteTarget?.uid || ""}`}
      >
        <div className="form-grid">
          <p style={{ fontSize: 13.5, color: "var(--text-secondary)" }}>
            This will permanently delete the device record (<strong>{deleteTarget?.uid}</strong>) along with its controls, sensors, schedules, timers, and shares so it can be freshly provisioned later.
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
              checked={wipeDeviceData}
              onChange={(e) => setWipeDeviceData(e.target.checked)}
              style={{ marginTop: 3 }}
            />
            <div>
              <div style={{ fontWeight: 600, fontSize: 13 }}>Full Data Wipe</div>
              <div className="text-muted" style={{ fontSize: 12 }}>
                Also delete all historical telemetry (ProductData), CommandHistory, and ActivityLog entries for this UID.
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
              disabled={deletingDevice}
              onClick={async () => {
                if (!deleteTarget) return;
                try {
                  setDeletingDevice(true);
                  await deleteDevice(deleteTarget.uid, wipeDeviceData);
                  toast.success(
                    wipeDeviceData
                      ? `Device ${deleteTarget.uid} and all data wiped.`
                      : `Device ${deleteTarget.uid} deleted.`
                  );
                  setDeleteTarget(null);
                  loadDevices();
                } catch (err) {
                  toast.error(extractErrorMessage(err, "Failed to delete device."));
                } finally {
                  setDeletingDevice(false);
                }
              }}
            >
              {deletingDevice ? "Deleting..." : wipeDeviceData ? "Delete & Full Wipe" : "Delete Device"}
            </button>
          </div>
        </div>
      </Modal>

      {/* Claim QR Code Modal */}
      <Modal
        isOpen={!!qrTarget}
        onClose={() => setQrTarget(null)}
        title={`Official Claim QR: ${qrTarget?.uid || ""}`}
        maxWidth={440}
      >
        <div style={{ display: "grid", gap: 14, justifyItems: "center", textAlign: "center" }}>
          {qrDataUrl && (
            <div
              style={{
                borderRadius: "var(--radius-md)",
                overflow: "hidden",
                border: "1px solid var(--border-color)",
                boxShadow: "var(--shadow-md)",
              }}
            >
              <img
                src={qrDataUrl}
                alt={`QR for ${qrTarget?.uid}`}
                style={{ display: "block", width: 290, height: "auto" }}
              />
            </div>
          )}
          <div className="mono text-muted" style={{ fontSize: 12, wordBreak: "break-all" }}>
            {qrTarget?.claimCode
              ? JSON.stringify({ uid: qrTarget.uid, code: qrTarget.claimCode })
              : JSON.stringify({ uid: qrTarget?.uid })}
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={rotatingCode}
              onClick={async () => {
                if (!qrTarget?.uid) return;
                try {
                  setRotatingCode(true);
                  const res = await rotateClaimCode(qrTarget.uid);
                  const nextCode = res?.claimCode;
                  setQrTarget((prev) => (prev ? { ...prev, claimCode: nextCode } : prev));
                  loadDevices();
                  toast.success("Generated fresh Claim Code.");
                } catch (err) {
                  toast.error(extractErrorMessage(err, "Failed to generate claim code."));
                } finally {
                  setRotatingCode(false);
                }
              }}
            >
              <MdRefresh size={15} /> {qrTarget?.claimCode ? "Rotate Code" : "Generate Code"}
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                const txt = qrTarget?.claimCode
                  ? JSON.stringify({ uid: qrTarget.uid, code: qrTarget.claimCode })
                  : JSON.stringify({ uid: qrTarget?.uid });
                navigator.clipboard?.writeText(txt || "");
                toast.success("Copied QR payload.");
              }}
            >
              <MdContentCopy size={15} /> Copy Payload
            </button>
            {qrDataUrl && (
              <a
                href={qrDataUrl}
                download={`agrowtein-qr-${qrTarget?.uid}.png`}
                className="btn btn-primary btn-sm"
              >
                <MdDownload size={15} /> Download Sticker PNG
              </a>
            )}
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(unclaimTargetUid)}
        onClose={() => !unclaiming && setUnclaimTargetUid("")}
        onConfirm={confirmUnclaim}
        title={`Unclaim Device: ${unclaimTargetUid}`}
        message={`Unclaim device "${unclaimTargetUid}"? This detaches the owner, disables active schedules, and cancels active timers.`}
        confirmLabel="Unclaim Device"
        confirmVariant="warning"
        loading={unclaiming}
      />
    </div>
  );
};

export default DevicesPage;
