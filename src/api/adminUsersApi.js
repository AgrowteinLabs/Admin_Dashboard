import apiClient, { unwrapData } from "./apiClient";

/**
 * Clean query params by omitting undefined/empty values.
 */
const cleanParams = (params = {}) => {
  const cleaned = {};
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      cleaned[key] = value;
    }
  });
  return cleaned;
};

export const getAdminUsers = async (params = {}) => {
  const response = await apiClient.get("/admin/users", {
    params: cleanParams(params),
  });
  return response.data;
};

export const getAdminUserDetail = async (userId) => {
  const response = await apiClient.get(`/admin/users/${userId}`);
  return unwrapData(response);
};

export const updateUserRole = async (userId, role) => {
  const response = await apiClient.patch(`/admin/users/${userId}/role`, {
    role,
  });
  return unwrapData(response);
};

export const updateUserStatus = async (userId, { isSuspended, reason }) => {
  const payload = { isSuspended };
  if (reason !== undefined && reason !== "") {
    payload.reason = reason;
  }
  const response = await apiClient.patch(
    `/admin/users/${userId}/status`,
    payload
  );
  return unwrapData(response);
};

export const getUserSessions = async (userId) => {
  const response = await apiClient.get(`/admin/users/${userId}/sessions`);
  return unwrapData(response);
};

export const revokeAllUserSessions = async (userId) => {
  const response = await apiClient.delete(`/admin/users/${userId}/sessions`);
  return unwrapData(response);
};

export const revokeUserSession = async (userId, jti) => {
  const response = await apiClient.delete(
    `/admin/users/${userId}/sessions/${jti}`
  );
  return unwrapData(response);
};

// Existing CRUD endpoints preserved for full user management
export const createUser = async (userData) => {
  const response = await apiClient.post("/users", userData);
  return unwrapData(response);
};

export const updateUser = async (userId, userData) => {
  const response = await apiClient.put(`/users/${userId}`, userData);
  return unwrapData(response);
};

export const deleteUser = async (userId, wipeData = false) => {
  const response = await apiClient.delete(`/users/${userId}`, {
    params: { wipeData: wipeData ? "true" : "false" },
  });
  return unwrapData(response);
};
