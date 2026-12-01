import axios from "axios";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "/api/v1";

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
});

let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, token = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

export const clearAuthStorage = () => {
  localStorage.removeItem("token");
  localStorage.removeItem("accessToken");
  localStorage.removeItem("refreshToken");
  localStorage.removeItem("userId");
  localStorage.removeItem("userRole");
  localStorage.removeItem("userEmail");
  localStorage.removeItem("userName");
  localStorage.removeItem("isAuthenticated");
};

const handleAuthFailure = (reason = "") => {
  clearAuthStorage();
  if (!window.location.pathname.includes("/login")) {
    const query = reason ? `?reason=${encodeURIComponent(reason)}` : "";
    window.location.href = `/login${query}`;
  }
};

apiClient.interceptors.request.use(
  (config) => {
    const token =
      localStorage.getItem("token") || localStorage.getItem("accessToken");
    if (token && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    if (!error.response || !originalRequest) {
      return Promise.reject(error);
    }

    const status = error.response.status;
    const data = error.response.data || {};
    const errorCode = data.code || data.error || "";
    const errorMsg = data.message || "";

    if (
      status === 403 &&
      (errorCode === "ACCOUNT_SUSPENDED" ||
        errorMsg.toUpperCase().includes("ACCOUNT_SUSPENDED"))
    ) {
      handleAuthFailure("suspended");
      return Promise.reject(error);
    }

    const isAuthEndpoint =
      originalRequest.url?.includes("/auth/login") ||
      originalRequest.url?.includes("/auth/refresh");

    if (status === 401 && !originalRequest._retry && !isAuthEndpoint) {
      const refreshToken = localStorage.getItem("refreshToken");
      if (!refreshToken) {
        handleAuthFailure();
        return Promise.reject(error);
      }

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            originalRequest.headers.Authorization = `Bearer ${token}`;
            return apiClient(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const response = await axios.post(
          `${API_BASE_URL}/auth/refresh`,
          { refreshToken },
          { withCredentials: true }
        );

        const newAccessToken =
          response.data?.accessToken || response.data?.token;
        const newRefreshToken = response.data?.refreshToken;

        if (newAccessToken) {
          localStorage.setItem("token", newAccessToken);
          localStorage.setItem("accessToken", newAccessToken);
          if (newRefreshToken) {
            localStorage.setItem("refreshToken", newRefreshToken);
          }

          apiClient.defaults.headers.common.Authorization = `Bearer ${newAccessToken}`;
          originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;

          processQueue(null, newAccessToken);
          return apiClient(originalRequest);
        }
        throw new Error("No access token returned from refresh");
      } catch (refreshErr) {
        processQueue(refreshErr, null);
        handleAuthFailure();
        return Promise.reject(refreshErr);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

/**
 * Unwraps standard API payloads that may return { data: ... } or direct objects.
 */
export const unwrapData = (response) => {
  const body = response?.data;
  if (body && typeof body === "object" && "data" in body && body.data !== undefined) {
    return body.data;
  }
  return body;
};

/**
 * Extracts a human-readable error message from an Axios error.
 */
export const extractErrorMessage = (error, fallback = "An unexpected error occurred.") => {
  if (!error) return fallback;
  const status = error.response?.status;
  const data = error.response?.data;
  if (typeof data === "string" && data.trim()) {
    if (data.trim().startsWith("<")) {
      return status === 404
        ? `Endpoint not found (404). Make sure the backend has the latest /api/v1/admin routes deployed.`
        : `Server returned HTTP ${status || "error"}.`;
    }
    return data;
  }
  if (data?.message) return data.message;
  if (data?.error?.message) return data.error.message;
  if (typeof data?.error === "string") return data.error;
  return error.message || fallback;
};

export default apiClient;
export { API_BASE_URL };
