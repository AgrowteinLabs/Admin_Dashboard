import apiClient, { unwrapData } from "./apiClient";

export const getOtaHealth = async () => {
  const response = await apiClient.get("/admin/ota/health");
  return unwrapData(response);
};

export const listFirmwareReleases = async (variant = "") => {
  const response = await apiClient.get("/admin/ota/releases", {
    params: variant ? { variant } : {},
  });
  return unwrapData(response);
};

export const uploadFirmwareRelease = async ({ variant, version, changelog, file }) => {
  const buffer = await file.arrayBuffer();
  const hashBuffer = await window.crypto.subtle.digest("SHA-256", buffer);
  const sha256 = Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  const presignRes = await apiClient.post("/admin/ota/releases/presign", {
    variant,
    version,
  });
  const { uploadUrl, s3Bucket, s3Key } = unwrapData(presignRes);

  const s3Resp = await fetch(uploadUrl, {
    method: "PUT",
    headers: {
      "Content-Type": "application/octet-stream",
    },
    body: file,
  });
  if (!s3Resp.ok) {
    throw new Error(`Direct S3 upload failed (${s3Resp.status} ${s3Resp.statusText})`);
  }

  const confirmRes = await apiClient.post("/admin/ota/releases/confirm", {
    variant,
    version,
    s3Bucket,
    s3Key,
    fileName: file.name,
    sha256,
    changelog,
  });
  return unwrapData(confirmRes);
};

export const listOtaJobs = async (variant = "") => {
  const response = await apiClient.get("/admin/ota/jobs", {
    params: variant ? { variant } : {},
  });
  return unwrapData(response);
};

export const createOtaJob = async (payload) => {
  const response = await apiClient.post("/admin/ota/jobs", payload);
  return unwrapData(response);
};

export const refreshOtaJobStatus = async (jobId) => {
  const response = await apiClient.get(
    `/admin/ota/jobs/${encodeURIComponent(jobId)}`
  );
  return unwrapData(response);
};

export const cancelOtaJob = async (jobId, reason = "") => {
  const response = await apiClient.post(
    `/admin/ota/jobs/${encodeURIComponent(jobId)}/cancel`,
    { reason }
  );
  return unwrapData(response);
};

export const deleteFirmwareRelease = async (releaseId) => {
  const response = await apiClient.delete(
    `/admin/ota/releases/${encodeURIComponent(releaseId)}`
  );
  return unwrapData(response);
};

export const deleteOtaJob = async (jobId) => {
  const response = await apiClient.delete(
    `/admin/ota/jobs/${encodeURIComponent(jobId)}`
  );
  return unwrapData(response);
};

export const clearFinishedOtaJobs = async () => {
  const response = await apiClient.delete("/admin/ota/jobs");
  return unwrapData(response);
};

export const syncDeviceInfo = async (uid) => {
  const response = await apiClient.post(
    `/admin/devices/${encodeURIComponent(uid)}/sync-info`
  );
  return unwrapData(response);
};

export const updateDeviceOtaMeta = async (uid, payload) => {
  const response = await apiClient.patch(
    `/admin/devices/${encodeURIComponent(uid)}/ota-meta`,
    payload
  );
  return unwrapData(response);
};
