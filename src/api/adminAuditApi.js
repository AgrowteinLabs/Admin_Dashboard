import apiClient from "./apiClient";

const cleanParams = (params = {}) => {
  const cleaned = {};
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      cleaned[key] = value;
    }
  });
  return cleaned;
};

export const getAuditLogs = async (params = {}) => {
  const response = await apiClient.get("/admin/audit-logs", {
    params: cleanParams(params),
  });
  return response.data;
};
