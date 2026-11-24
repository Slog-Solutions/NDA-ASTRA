import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { LoginPage } from "./features/auth/LoginPage";
import { DashboardPage } from "./pages/DashboardPage";
import { resolveLandingRoute } from "./lib/rbac";

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#120E0D] flex items-center justify-center text-[#C5A059] font-serif">
        Loading NDA-ERMS...
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
};

const AuthRedirect: React.FC = () => {
  const { isAuthenticated, user, isLoading } = useAuth();

  if (isLoading) {
    return null;
  }

  if (isAuthenticated && user) {
    const landing = resolveLandingRoute(user.roles);
    return <Navigate to={landing} replace />;
  }

  return <LoginPage />;
};

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<AuthRedirect />} />
          <Route path="/" element={<Navigate to="/login" replace />} />

          {/* Role-based Landing Routes */}
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/results"
            element={
              <ProtectedRoute>
                <DashboardPage roleTitle="Result Administration Dashboard" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/examinations"
            element={
              <ProtectedRoute>
                <DashboardPage roleTitle="Examination Administration Workspace" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/marks"
            element={
              <ProtectedRoute>
                <DashboardPage roleTitle="Instructor Marks Entry Workspace" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/course"
            element={
              <ProtectedRoute>
                <DashboardPage roleTitle="Head of Faculty / Course OIC Workspace" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/dcci"
            element={
              <ProtectedRoute>
                <DashboardPage roleTitle="DCCI Directorate Portal" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/principal"
            element={
              <ProtectedRoute>
                <DashboardPage roleTitle="Principal Executive Directorate" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/monitor"
            element={
              <ProtectedRoute>
                <DashboardPage roleTitle="Official Results Monitor" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/admin"
            element={
              <ProtectedRoute>
                <DashboardPage roleTitle="Technical System Administration" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/cadet"
            element={
              <ProtectedRoute>
                <DashboardPage roleTitle="Cadet Results View" />
              </ProtectedRoute>
            }
          />

          {/* Catch-all */}
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
};

export default App;
