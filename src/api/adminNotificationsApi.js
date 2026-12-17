import apiClient, { unwrapData } from "./apiClient";

export const sendAdminNotification = async (payload) => {
  const response = await apiClient.post("/admin/notifications/send", payload);
  return unwrapData(response);
};
