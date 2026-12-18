import React from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { LoginPage } from "./features/auth/LoginPage";
import { ChangePasswordPage } from "./features/auth/pages/ChangePasswordPage";
import { PasswordResetPage } from "./features/auth/pages/PasswordResetPage";
import { SessionExpiredPage } from "./features/auth/pages/SessionExpiredPage";
import { AccessDeniedPage } from "./features/auth/pages/AccessDeniedPage";
import { AccountLockedPage } from "./features/auth/pages/AccountLockedPage";
import { ServiceUnavailablePage } from "./features/auth/pages/ServiceUnavailablePage";
import { NotFoundPage } from "./features/auth/pages/NotFoundPage";

import { DashboardPage } from "./pages/DashboardPage";
import { CadetRegistryPage } from "./pages/CadetRegistryPage";
import { AcademicSetupPage } from "./pages/AcademicSetupPage";
import { FacultyManagementPage } from "./pages/FacultyManagementPage";
import { ExaminationsManagementPage } from "./pages/ExaminationsManagementPage";
import { MarksManagementPage } from "./pages/MarksManagementPage";
import { ResultsGradingPage } from "./pages/ResultsGradingPage";
import ResultBatchWorkspace from "./features/results/pages/ResultBatchWorkspace";
import { ModerationApprovalPage } from "./pages/ModerationApprovalPage";
import { ReportsAnalyticsPage } from "./pages/ReportsAnalyticsPage";
import { DocumentsRegistersPage } from "./pages/DocumentsRegistersPage";
import { CadetPortalPage } from "./pages/CadetPortalPage";
import { AdministrationPage } from "./pages/AdministrationPage";
import { ResultKeysPage } from "./features/resultOps/ResultKeysPage";
import { CadetPortalAccessPage } from "./features/resultOps/CadetPortalAccessPage";
import { EligibilityPage, WorkloadPage, AvailabilityPage, RequirementsPage } from "./features/teaching/PlanningPages";
import { AllocationPage, AllocationHistoryPage } from "./features/teaching/AllocationPages";
import { TimetableOverviewPage, CalendarPage, PeriodsPage, RoomsPage, GeneratePage, EditorPage, PublishedPage, HistoryPage } from "./features/teaching/TimetablePages";
import { ResultAuditPage } from "./features/resultOps/ResultAuditPage";
import { ResultSettingsPage } from "./features/resultOps/ResultSettingsPage";
import { resolveLandingRoute } from "./lib/rbac";

const ProtectedRoute: React.FC<{
  children: React.ReactNode;
  requiredPermission?: string;
  anyPermissions?: string[];
  /** Account must hold at least one of these roles (portal boundary: a role-bound page is never rendered for another role). */
  roles?: string[];
  allowWhenMustChangePassword?: boolean;
}> = ({ children, requiredPermission, anyPermissions, roles, allowWhenMustChangePassword = false }) => {
  const { isAuthenticated, isLoading, mustChangePassword, permissions, user } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#120E0D] flex items-center justify-center text-[#C5A059] font-serif">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-2 border-[#C5A059] border-t-transparent rounded-full animate-spin" />
          <span className="text-sm tracking-widest uppercase">Loading NDA-ERMS Secure Session...</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (mustChangePassword && !allowWhenMustChangePassword && location.pathname !== "/change-password") {
    return <Navigate to="/change-password" replace />;
  }

  if (roles && roles.length > 0 && !roles.some((r) => user?.roles.includes(r))) {
    return <Navigate to="/access-denied" replace />;
  }

  if (requiredPermission && !permissions.includes(requiredPermission)) {
    return <Navigate to="/access-denied" replace />;
  }

  if (anyPermissions && anyPermissions.length > 0 && !anyPermissions.some((p) => permissions.includes(p))) {
    return <Navigate to="/access-denied" replace />;
  }

  return <>{children}</>;
};

/** Generic /dashboard: always resolve to the signed-in account's own canonical landing page. */
const LandingRedirect: React.FC = () => {
  const { user } = useAuth();
  const target = resolveLandingRoute(user?.roles ?? []);
  // Accounts with no canonical landing (custom roles) get the permission-shaped overview.
  return target === "/dashboard" ? <DashboardPage /> : <Navigate to={target} replace />;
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
          {/* Public & Authentication Utility Routes */}
          <Route path="/login" element={<AuthRedirect />} />
          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route
            path="/change-password"
            element={
              <ProtectedRoute allowWhenMustChangePassword={true}>
                <ChangePasswordPage />
              </ProtectedRoute>
            }
          />
          <Route path="/reset-password" element={<PasswordResetPage />} />
          <Route path="/session-expired" element={<SessionExpiredPage />} />
          <Route path="/access-denied" element={<AccessDeniedPage />} />
          <Route path="/account-locked" element={<AccountLockedPage />} />
          <Route path="/service-unavailable" element={<ServiceUnavailablePage />} />

          {/* Operational Module: Cadet Registry */}
          <Route
            path="/cadets"
            element={
              <ProtectedRoute requiredPermission="cadet.read">
                <CadetRegistryPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/cadets/*"
            element={
              <ProtectedRoute requiredPermission="cadet.read">
                <CadetRegistryPage />
              </ProtectedRoute>
            }
          />

          {/* Operational Module: Academic Setup */}
          <Route
            path="/academics"
            element={
              <ProtectedRoute requiredPermission="academic.read">
                <AcademicSetupPage initialTab="subjects" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/academics/:tab"
            element={
              <ProtectedRoute requiredPermission="academic.read">
                <AcademicSetupPage />
              </ProtectedRoute>
            }
          />

          {/* Operational Module: Faculty & Instructors */}
          <Route
            path="/faculty"
            element={
              <ProtectedRoute requiredPermission="faculty.read">
                <FacultyManagementPage initialTab="directory" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/faculty/:tab"
            element={
              <ProtectedRoute requiredPermission="faculty.read">
                <FacultyManagementPage />
              </ProtectedRoute>
            }
          />

          {/* Operational Module: Examinations */}
          <Route
            path="/examinations"
            element={
              <ProtectedRoute requiredPermission="examination.read">
                <ExaminationsManagementPage initialTab="schedule" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/examinations/:tab"
            element={
              <ProtectedRoute requiredPermission="examination.read">
                <ExaminationsManagementPage />
              </ProtectedRoute>
            }
          />

          {/* Operational Module: Marks Management */}
          <Route
            path="/marks"
            element={
              <ProtectedRoute requiredPermission="marks.read">
                <MarksManagementPage initialTab="entry" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/marks/:tab"
            element={
              <ProtectedRoute requiredPermission="marks.read">
                <MarksManagementPage />
              </ProtectedRoute>
            }
          />

          {/* Operational Module: Results & Grading */}
          <Route
            path="/results"
            element={
              <ProtectedRoute anyPermissions={["results.review", "results.compile", "grading.read"]}>
                <ResultsGradingPage initialTab="overview" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/results/batch/:runId"
            element={
              <ProtectedRoute anyPermissions={["results.review", "results.compile"]}>
                <ResultBatchWorkspace />
              </ProtectedRoute>
            }
          />
          <Route
            path="/results/:tab"
            element={
              <ProtectedRoute anyPermissions={["results.review", "results.compile", "grading.read"]}>
                <ResultsGradingPage />
              </ProtectedRoute>
            }
          />

          {/* Operational Module: Moderation & Approval */}
          <Route
            path="/moderation"
            element={
              <ProtectedRoute anyPermissions={["results.review", "results.moderate"]}>
                <ModerationApprovalPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/moderation/:tab"
            element={
              <ProtectedRoute anyPermissions={["results.review", "results.moderate"]}>
                <ModerationApprovalPage />
              </ProtectedRoute>
            }
          />

          {/* Operational Module: Reports & Analytics */}
          <Route
            path="/reports"
            element={
              <ProtectedRoute requiredPermission="reports.view">
                <ReportsAnalyticsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/reports/:tab"
            element={
              <ProtectedRoute requiredPermission="reports.view">
                <ReportsAnalyticsPage />
              </ProtectedRoute>
            }
          />

          {/* Operational Module: Documents & Registers */}
          <Route
            path="/documents"
            element={
              <ProtectedRoute requiredPermission="documents.generate">
                <DocumentsRegistersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/documents/:tab"
            element={
              <ProtectedRoute requiredPermission="documents.generate">
                <DocumentsRegistersPage />
              </ProtectedRoute>
            }
          />

          {/* Cadet Self-Service Portal */}
          <Route
            path="/cadet-portal"
            element={
              <ProtectedRoute roles={["CADET"]}>
                <CadetPortalPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/cadet-portal/:section"
            element={
              <ProtectedRoute roles={["CADET"]}>
                <CadetPortalPage />
              </ProtectedRoute>
            }
          />

          <Route path="/teaching/eligibility" element={<ProtectedRoute requiredPermission="teaching.eligibility"><EligibilityPage /></ProtectedRoute>} />
          <Route path="/teaching/workload" element={<ProtectedRoute requiredPermission="teaching.workload"><WorkloadPage /></ProtectedRoute>} />
          <Route path="/teaching/availability" element={<ProtectedRoute requiredPermission="teaching.availability"><AvailabilityPage /></ProtectedRoute>} />
          <Route path="/teaching/requirements" element={<ProtectedRoute requiredPermission="teaching.requirements"><RequirementsPage /></ProtectedRoute>} />
          <Route path="/teaching/allocation" element={<ProtectedRoute requiredPermission="teaching.allocate"><AllocationPage /></ProtectedRoute>} />
          <Route path="/teaching/history" element={<ProtectedRoute requiredPermission="teaching.allocate"><AllocationHistoryPage /></ProtectedRoute>} />
          <Route path="/timetable" element={<ProtectedRoute requiredPermission="teaching.view"><TimetableOverviewPage /></ProtectedRoute>} />
          <Route path="/timetable/calendar" element={<ProtectedRoute requiredPermission="teaching.calendar"><CalendarPage /></ProtectedRoute>} />
          <Route path="/timetable/periods" element={<ProtectedRoute requiredPermission="teaching.calendar"><PeriodsPage /></ProtectedRoute>} />
          <Route path="/timetable/rooms" element={<ProtectedRoute requiredPermission="teaching.rooms"><RoomsPage /></ProtectedRoute>} />
          <Route path="/timetable/generate" element={<ProtectedRoute requiredPermission="teaching.timetable_generate"><GeneratePage /></ProtectedRoute>} />
          <Route path="/timetable/editor" element={<ProtectedRoute requiredPermission="teaching.timetable_edit"><EditorPage /></ProtectedRoute>} />
          <Route path="/timetable/published" element={<ProtectedRoute requiredPermission="teaching.view"><PublishedPage /></ProtectedRoute>} />
          <Route path="/timetable/history" element={<ProtectedRoute requiredPermission="teaching.view"><HistoryPage /></ProtectedRoute>} />
          <Route path="/result-keys" element={<ProtectedRoute requiredPermission="results.issue_access_code"><ResultKeysPage /></ProtectedRoute>} />
          <Route path="/cadets/portal-access" element={<ProtectedRoute requiredPermission="cadet.portal_manage"><CadetPortalAccessPage /></ProtectedRoute>} />
          <Route path="/result-audit" element={<ProtectedRoute requiredPermission="audit.read_results"><ResultAuditPage /></ProtectedRoute>} />
          <Route path="/result-settings" element={<ProtectedRoute requiredPermission="settings.results"><ResultSettingsPage /></ProtectedRoute>} />

          {/* Operational Module: Administration */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute anyPermissions={["users.read", "roles.manage", "sessions.manage", "audit.read", "backups.read", "settings.manage", "integrations.manage"]}>
                <AdministrationPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/:tab"
            element={
              <ProtectedRoute anyPermissions={["users.read", "roles.manage", "sessions.manage", "audit.read", "backups.read", "settings.manage", "integrations.manage"]}>
                <AdministrationPage />
              </ProtectedRoute>
            }
          />

          {/* Canonical landing routes: each is bound to its own role; /dashboard resolves to the account's own landing page */}
          <Route path="/dashboard" element={<ProtectedRoute><LandingRedirect /></ProtectedRoute>} />
          <Route
            path="/dashboard/super"
            element={
              <ProtectedRoute roles={["SUPER_ADMIN"]}>
                <DashboardPage variant="super" roleTitle="Super Administration Dashboard" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/academic"
            element={
              <ProtectedRoute roles={["INSTRUCTOR_ADMIN"]}>
                <DashboardPage variant="academic" roleTitle="Academic Administration Dashboard" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/results"
            element={
              <ProtectedRoute roles={["RESULT_ADMIN"]}>
                <DashboardPage variant="results" roleTitle="Result Administration Dashboard" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/examinations"
            element={
              <ProtectedRoute roles={["EXAM_ADMIN"]}>
                <DashboardPage roleTitle="Examination Administration Workspace" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/marks"
            element={
              <ProtectedRoute roles={["INSTRUCTOR"]}>
                <DashboardPage roleTitle="Instructor Marks Entry Workspace" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/course"
            element={
              <ProtectedRoute roles={["HOF_OIC"]}>
                <DashboardPage roleTitle="Head of Faculty / Course OIC Workspace" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/dcci"
            element={
              <ProtectedRoute roles={["DCCI"]}>
                <DashboardPage roleTitle="DCCI Directorate Portal" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/principal"
            element={
              <ProtectedRoute roles={["PRINCIPAL"]}>
                <DashboardPage roleTitle="Principal Executive Directorate" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/monitor"
            element={
              <ProtectedRoute roles={["OFFICIAL_MONITOR"]}>
                <DashboardPage roleTitle="Official Results Monitor" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/admin"
            element={
              <ProtectedRoute roles={["TECH_ADMIN"]}>
                <DashboardPage roleTitle="Technical System Administration" />
              </ProtectedRoute>
            }
          />
          <Route path="/dashboard/cadet" element={<Navigate to="/cadet-portal" replace />} />

          {/* Institutional 404 Catch-all */}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
};

export default App;
