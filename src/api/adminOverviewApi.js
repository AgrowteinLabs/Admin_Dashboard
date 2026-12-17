import apiClient, { unwrapData } from "./apiClient";

export const getPlatformOverview = async () => {
  const response = await apiClient.get("/admin/overview");
  return unwrapData(response);
};
