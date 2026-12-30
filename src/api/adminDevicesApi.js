import apiClient, { unwrapData } from "./apiClient";

const cleanParams = (params = {}) => {
  const cleaned = {};
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      cleaned[key] = value;
    }
  });
  return cleaned;
};

export const getAdminDevices = async (params = {}) => {
  const response = await apiClient.get("/admin/devices", {
    params: cleanParams(params),
  });
  return response.data;
};

export const preProvisionDevice = async (payload) => {
  const response = await apiClient.post("/admin/devices", payload);
  return unwrapData(response);
};

export const assignDevice = async (uid, payload) => {
  const response = await apiClient.patch(
    `/admin/devices/${encodeURIComponent(uid)}/assign`,
    payload
  );
  return unwrapData(response);
};

export const unclaimDevice = async (uid) => {
  const response = await apiClient.patch(
    `/admin/devices/${encodeURIComponent(uid)}/unclaim`
  );
  return unwrapData(response);
};

export const rotateClaimCode = async (uid) => {
  const response = await apiClient.post(
    `/admin/devices/${encodeURIComponent(uid)}/claim-code`
  );
  return unwrapData(response);
};

export const deleteDevice = async (uid, wipeData = false) => {
  const response = await apiClient.delete(
    `/admin/devices/${encodeURIComponent(uid)}`,
    { params: { wipeData: wipeData ? "true" : "false" } }
  );
  return unwrapData(response);
};

export const getDeviceDiagnostics = async (uid) => {
  const response = await apiClient.get(
    `/admin/devices/${encodeURIComponent(uid)}/diagnostics`
  );
  return unwrapData(response);
};

export const getDeviceTelemetry = async (uid, limit = 25) => {
  const response = await apiClient.get(
    `/admin/devices/${encodeURIComponent(uid)}/telemetry`,
    { params: { limit } }
  );
  return unwrapData(response);
};

export const sendDeviceCommand = async (uid, { pin, state }) => {
  const response = await apiClient.post(
    `/admin/devices/${encodeURIComponent(uid)}/command`,
    { pin, state }
  );
  return unwrapData(response);
};

export const deleteDeviceSchedule = async (uid, scheduleId) => {
  const response = await apiClient.delete(
    `/admin/devices/${encodeURIComponent(uid)}/schedules/${encodeURIComponent(scheduleId)}`
  );
  return unwrapData(response);
};

export const getDeviceBillingStatus = async (uid) => {
  const response = await apiClient.get(
    `/admin/devices/${encodeURIComponent(uid)}/billing-status`
  );
  return unwrapData(response);
};

export const updateDeviceBillingStatus = async (uid, payload) => {
  const response = await apiClient.patch(
    `/admin/devices/${encodeURIComponent(uid)}/billing-status`,
    payload
  );
  return unwrapData(response);
};

export const updateDeviceConfiguration = async (uid, configuration) => {
  const response = await apiClient.patch(
    `/admin/devices/${encodeURIComponent(uid)}/configuration`, configuration
  );
  return unwrapData(response);
};
