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

export const uploadFirmwareRelease = async (formData) => {
  const response = await apiClient.post("/admin/ota/releases", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return unwrapData(response);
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
