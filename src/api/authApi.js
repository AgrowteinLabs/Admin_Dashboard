import axios from "axios";
import apiClient, {
  API_BASE_URL,
  clearAuthStorage,
  extractErrorMessage,
  unwrapData,
} from "./apiClient";

export const loginAdmin = async (email, password) => {
  try {
    const response = await axios.post(
      `${API_BASE_URL}/auth/login`,
      { email, password },
      { withCredentials: true }
    );

    const data = response.data || {};
    const user = data.user || {};
    const userId = user._id || user.id;
    const token = data.accessToken || data.token;
    const role = user.role;

    if (role && role !== "admin") {
      return {
        success: false,
        message: "Access denied. Only administrators can sign in here.",
      };
    }

    if (userId) localStorage.setItem("userId", userId);
    if (role) localStorage.setItem("userRole", role);
    if (user.email) localStorage.setItem("userEmail", user.email);
    if (user.fullName) localStorage.setItem("userName", user.fullName);
    if (token) {
      localStorage.setItem("token", token);
      localStorage.setItem("accessToken", token);
    }
    if (data.refreshToken) {
      localStorage.setItem("refreshToken", data.refreshToken);
    }
    localStorage.setItem("isAuthenticated", "true");

    return {
      success: true,
      user,
      message: data.message || "Signed in successfully.",
    };
  } catch (error) {
    const code =
      error.response?.data?.code || error.response?.data?.error || "";
    if (
      error.response?.status === 403 &&
      (code === "ACCOUNT_SUSPENDED" ||
        error.response?.data?.message?.includes("ACCOUNT_SUSPENDED"))
    ) {
      return {
        success: false,
        message: "Your account has been suspended. Contact a platform administrator.",
      };
    }

    return {
      success: false,
      message: extractErrorMessage(
        error,
        "Login failed. Please check your email and password."
      ),
    };
  }
};

export const logoutAdmin = () => {
  clearAuthStorage();
};

export const fetchCurrentUserProfile = async (userId) => {
  if (!userId) throw new Error("Missing userId");
  const response = await apiClient.get(`/admin/users/${userId}`);
  return unwrapData(response);
};
