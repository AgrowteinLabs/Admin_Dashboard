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

export const getEnquiries = async (params = {}) => {
  const response = await apiClient.get("/admin/enquiries", {
    params: cleanParams(params),
  });
  return response.data;
};

export const updateEnquiry = async (id, payload) => {
  const response = await apiClient.patch(`/admin/enquiries/${id}`, payload);
  return unwrapData(response);
};

export const getFeedback = async (params = {}) => {
  const response = await apiClient.get("/admin/feedback", {
    params: cleanParams(params),
  });
  return response.data;
};

export const updateFeedback = async (id, payload) => {
  const response = await apiClient.patch(`/admin/feedback/${id}`, payload);
  return unwrapData(response);
};
