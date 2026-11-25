import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { apiRequest, setCsrfToken, setUnauthorizedHandler } from "../lib/api";
import { resolveLandingRoute } from "../lib/rbac";
import type { AuthenticatedUser, MeResponse, LoginResponse } from "../features/auth/types";

interface AuthContextType {
  user: AuthenticatedUser | null;
  permissions: string[];
  isLoading: boolean;
  isAuthenticated: boolean;
  mustChangePassword: boolean;
  login: (username: string, password: string) => Promise<{ roles: string[]; landingRoute: string }>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthenticatedUser | null>(null);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [mustChangePassword, setMustChangePassword] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const refreshMe = useCallback(async () => {
    try {
      const data = await apiRequest<MeResponse>("/api/auth/me");
      setUser(data.user);
      setPermissions(data.permissions);
      setMustChangePassword(data.mustChangePassword);
      setCsrfToken(data.csrfToken);
    } catch {
      setUser(null);
      setPermissions([]);
      setMustChangePassword(false);
      setCsrfToken(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshMe();
  }, [refreshMe]);

  // an expired or revoked session on ANY request signs the user out of the UI
  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null);
      setPermissions([]);
      setMustChangePassword(false);
      setCsrfToken(null);
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  const login = async (username: string, password: string) => {
    // 1. Post credentials
    await apiRequest<LoginResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    });

    // 2. Fetch authenticated user profile & permissions
    const meData = await apiRequest<MeResponse>("/api/auth/me");
    setUser(meData.user);
    setPermissions(meData.permissions);
    setMustChangePassword(meData.mustChangePassword);
    setCsrfToken(meData.csrfToken);

    const landingRoute = resolveLandingRoute(meData.user.roles);
    return {
      roles: meData.user.roles,
      landingRoute,
    };
  };

  const logout = async () => {
    try {
      await apiRequest<{ ok: boolean }>("/api/auth/logout", {
        method: "POST",
      });
    } catch {
      // ignore
    } finally {
      setUser(null);
      setPermissions([]);
      setMustChangePassword(false);
      setCsrfToken(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        permissions,
        isLoading,
        isAuthenticated: !!user,
        mustChangePassword,
        login,
        logout,
        refreshMe,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
