import { createContext, useCallback, useContext, useEffect, useState } from "react";
import PropTypes from "prop-types";
import {
  fetchCurrentUserProfile,
  loginAdmin,
  logoutAdmin,
} from "../api/authApi";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [userId, setUserId] = useState(() => localStorage.getItem("userId"));
  const [user, setUser] = useState(() => {
    const email = localStorage.getItem("userEmail");
    const fullName = localStorage.getItem("userName");
    const role = localStorage.getItem("userRole");
    const id = localStorage.getItem("userId");
    return id ? { _id: id, id, email, fullName, role: role || "admin" } : null;
  });
  const [isLoading, setIsLoading] = useState(false);

  const isAuthenticated = Boolean(
    userId && (localStorage.getItem("token") || localStorage.getItem("accessToken"))
  );

  const refreshProfile = useCallback(async () => {
    const currentId = localStorage.getItem("userId");
    if (!currentId) return null;
    try {
      setIsLoading(true);
      const data = await fetchCurrentUserProfile(currentId);
      const profile = data?.user || data;
      if (profile) {
        setUser(profile);
        if (profile.fullName) localStorage.setItem("userName", profile.fullName);
        if (profile.email) localStorage.setItem("userEmail", profile.email);
        if (profile.role) localStorage.setItem("userRole", profile.role);
      }
      return profile;
    } catch {
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated && userId) {
      refreshProfile();
    }
  }, [isAuthenticated, userId, refreshProfile]);

  const login = async (email, password) => {
    const result = await loginAdmin(email, password);
    if (result.success) {
      const id = localStorage.getItem("userId");
      setUserId(id);
      setUser(result.user || { _id: id, email, role: "admin" });
    }
    return result;
  };

  const logout = () => {
    logoutAdmin();
    setUserId(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        userId,
        isAuthenticated,
        isLoading,
        login,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

AuthProvider.propTypes = {
  children: PropTypes.node.isRequired,
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
};
