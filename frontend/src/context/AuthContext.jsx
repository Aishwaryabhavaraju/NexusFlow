import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from "react";
import API from "../services/api";

const AuthContext = createContext(null);

const FALLBACK_PERMISSIONS = {
  viewer: {
    "dashboard:view": true,
    "workflows:view": true,
    "workflows:create": false,
    "workflows:edit": false,
    "workflows:delete": false,
    "workflows:execute": false,
    "telemetry:view": true,
    "telemetry:simulate": false,
    "history:view": true,
    "users:manage": false
  },
  operator: {
    "dashboard:view": true,
    "workflows:view": true,
    "workflows:create": true,
    "workflows:edit": true,
    "workflows:delete": false,
    "workflows:execute": true,
    "telemetry:view": true,
    "telemetry:simulate": true,
    "history:view": true,
    "users:manage": false
  },
  admin: {
    "dashboard:view": true,
    "workflows:view": true,
    "workflows:create": true,
    "workflows:edit": true,
    "workflows:delete": true,
    "workflows:execute": true,
    "telemetry:view": true,
    "telemetry:simulate": true,
    "history:view": true,
    "users:manage": true
  }
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem("nexusflow_user");
    return saved ? JSON.parse(saved) : null;
  });
  const [token, setToken] = useState(() => localStorage.getItem("nexusflow_token"));
  const [loading, setLoading] = useState(true);

  const logout = useCallback(() => {
    setUser(null);
    setToken(null);
    localStorage.removeItem("nexusflow_token");
    localStorage.removeItem("nexusflow_user");
  }, []);

  const refreshUser = useCallback(async () => {
    if (!token) return null;
    const res = await API.get("/auth/me");
    const freshUser = res.data.data.user;
    setUser(freshUser);
    localStorage.setItem("nexusflow_user", JSON.stringify(freshUser));
    return freshUser;
  }, [token]);

  useEffect(() => {
    const verifyAuth = async () => {
      if (token) {
        try {
          await refreshUser();
        } catch {
          logout();
        }
      }
      setLoading(false);
    };

    verifyAuth();
  }, [token, refreshUser, logout]);

  const login = async (email, password) => {
    const res = await API.post("/auth/login", { email, password });
    const { token: newToken, user: userData } = res.data.data;
    setToken(newToken);
    setUser(userData);
    localStorage.setItem("nexusflow_token", newToken);
    localStorage.setItem("nexusflow_user", JSON.stringify(userData));
    return userData;
  };

  const register = async (name, email, password, role = "operator") => {
    const res = await API.post("/auth/register", { name, email, password, role });
    const { token: newToken, user: userData } = res.data.data;
    setToken(newToken);
    setUser(userData);
    localStorage.setItem("nexusflow_token", newToken);
    localStorage.setItem("nexusflow_user", JSON.stringify(userData));
    return userData;
  };

  const role = user?.role || "viewer";

  const permissions = useMemo(() => {
    return user?.permissions || FALLBACK_PERMISSIONS[role] || FALLBACK_PERMISSIONS.viewer;
  }, [user, role]);

  const can = useCallback(
    (permissionKey) => Boolean(permissions?.[permissionKey]),
    [permissions]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        role,
        permissions,
        can,
        token,
        loading,
        isAuthenticated: !!token,
        login,
        register,
        logout,
        refreshUser
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
