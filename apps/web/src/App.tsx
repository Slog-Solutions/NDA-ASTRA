import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { LoginPage } from "./features/auth/LoginPage";
import { DashboardPage } from "./pages/DashboardPage";
import { CadetRegistryPage } from "./pages/CadetRegistryPage";
import { AcademicSetupPage } from "./pages/AcademicSetupPage";
import { FacultyManagementPage } from "./pages/FacultyManagementPage";
import { ExaminationsManagementPage } from "./pages/ExaminationsManagementPage";
import { MarksManagementPage } from "./pages/MarksManagementPage";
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

          {/* Direct Workspace Preview for Verification */}
          <Route path="/preview-dashboard" element={<DashboardPage />} />
          <Route path="/preview-cadets" element={<CadetRegistryPage />} />
          <Route path="/preview-academics" element={<AcademicSetupPage initialTab="subjects" />} />
          <Route path="/preview-faculty" element={<FacultyManagementPage initialTab="directory" />} />
          <Route path="/preview-examinations" element={<ExaminationsManagementPage initialTab="schedule" />} />
          <Route path="/preview-marks" element={<MarksManagementPage initialTab="entry" />} />

          {/* Marks Management & Entry Routes */}
          <Route
            path="/marks"
            element={
              <ProtectedRoute>
                <MarksManagementPage initialTab="entry" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/marks/entry"
            element={
              <ProtectedRoute>
                <MarksManagementPage initialTab="entry" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/marks/submissions"
            element={
              <ProtectedRoute>
                <MarksManagementPage initialTab="status" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/marks/corrections"
            element={
              <ProtectedRoute>
                <MarksManagementPage initialTab="corrections" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/marks/locks"
            element={
              <ProtectedRoute>
                <MarksManagementPage initialTab="locks" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/marks/audit"
            element={
              <ProtectedRoute>
                <MarksManagementPage initialTab="audit" />
              </ProtectedRoute>
            }
          />

          {/* Examinations & Scheduling Routes */}
          <Route
            path="/examinations"
            element={
              <ProtectedRoute>
                <ExaminationsManagementPage initialTab="schedule" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/examinations/schedules"
            element={
              <ProtectedRoute>
                <ExaminationsManagementPage initialTab="schedule" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/examinations/types"
            element={
              <ProtectedRoute>
                <ExaminationsManagementPage initialTab="types" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/examinations/assessments"
            element={
              <ProtectedRoute>
                <ExaminationsManagementPage initialTab="weightage" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/examinations/max-marks"
            element={
              <ProtectedRoute>
                <ExaminationsManagementPage initialTab="max-marks" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/examinations/status"
            element={
              <ProtectedRoute>
                <ExaminationsManagementPage initialTab="status" />
              </ProtectedRoute>
            }
          />

          {/* Academic Setup & Master Management Routes */}
          <Route
            path="/academics"
            element={
              <ProtectedRoute>
                <AcademicSetupPage initialTab="subjects" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/academics/subjects"
            element={
              <ProtectedRoute>
                <AcademicSetupPage initialTab="subjects" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/academics/streams"
            element={
              <ProtectedRoute>
                <AcademicSetupPage initialTab="streams" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/academics/courses"
            element={
              <ProtectedRoute>
                <AcademicSetupPage initialTab="courses" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/academics/semesters"
            element={
              <ProtectedRoute>
                <AcademicSetupPage initialTab="semesters" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/academics/squadrons"
            element={
              <ProtectedRoute>
                <AcademicSetupPage initialTab="squadrons" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/academics/classes"
            element={
              <ProtectedRoute>
                <AcademicSetupPage initialTab="classes" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/academics/curriculum"
            element={
              <ProtectedRoute>
                <AcademicSetupPage initialTab="curriculum" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/academics/class-allotment-rules"
            element={
              <ProtectedRoute>
                <AcademicSetupPage initialTab="class-allotment-rules" />
              </ProtectedRoute>
            }
          />

          {/* Cadet Registry Route */}
          <Route
            path="/cadets"
            element={
              <ProtectedRoute>
                <CadetRegistryPage />
              </ProtectedRoute>
            }
          />

          {/* Faculty & Instructor Management Routes */}
          <Route
            path="/faculty"
            element={
              <ProtectedRoute>
                <FacultyManagementPage initialTab="directory" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/faculty/subject-assignments"
            element={
              <ProtectedRoute>
                <FacultyManagementPage initialTab="subject-assignments" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/faculty/class-assignments"
            element={
              <ProtectedRoute>
                <FacultyManagementPage initialTab="class-assignments" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/faculty/supervisors"
            element={
              <ProtectedRoute>
                <FacultyManagementPage initialTab="supervisors" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/faculty/accounts"
            element={
              <ProtectedRoute>
                <FacultyManagementPage initialTab="accounts" />
              </ProtectedRoute>
            }
          />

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
