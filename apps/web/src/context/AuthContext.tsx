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
  login: (username: string, password: string, portal?: StaffPortal) => Promise<{ roles: string[]; landingRoute: string }>;
  cadetLogin: (academyNumber: string, dateOfBirth: string) => Promise<{ roles: string[]; landingRoute: string }>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<void>;
}

export type StaffPortal = "SUPER_ADMIN" | "INSTRUCTOR_ADMIN" | "RESULT_ADMIN" | "STAFF";

/** Everything user-specific that lives in the browser. Only the theme/sidebar-width preferences survive. */
function purgeUserState() {
  try {
    sessionStorage.clear();
    localStorage.removeItem("nda_academic_year");
  } catch {
    /* storage unavailable */
  }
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

  const establish = async () => {
    // Server-authoritative identity: roles and permissions always come from /auth/me.
    const meData = await apiRequest<MeResponse>("/api/auth/me");
    setUser(meData.user);
    setPermissions(meData.permissions);
    setMustChangePassword(meData.mustChangePassword);
    setCsrfToken(meData.csrfToken);
    return { roles: meData.user.roles, landingRoute: resolveLandingRoute(meData.user.roles) };
  };

  const login = async (username: string, password: string, portal?: StaffPortal) => {
    purgeUserState();
    // The portal is a request only; the server rejects (without creating a session) if the account's roles do not match.
    await apiRequest<LoginResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password, ...(portal ? { portal } : {}) }),
    });
    return establish();
  };

  const cadetLogin = async (academyNumber: string, dateOfBirth: string) => {
    purgeUserState();
    await apiRequest<LoginResponse>("/api/auth/cadet-login", {
      method: "POST",
      body: JSON.stringify({ academyNumber, dateOfBirth }),
    });
    return establish();
  };

  const logout = async () => {
    try {
      await apiRequest<{ ok: boolean }>("/api/auth/logout", { method: "POST" });
    } catch {
      // ignore
    } finally {
      setUser(null);
      setPermissions([]);
      setMustChangePassword(false);
      setCsrfToken(null);
      purgeUserState();
      // A full reload discards every in-memory cache (dashboards, search, notifications) of the previous account.
      window.location.replace("/login");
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
        cadetLogin,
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
