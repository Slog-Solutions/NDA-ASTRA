import React from "react";
import { NdaPageShell } from "../../../components/NdaPageShell";
import { AdminHeaderBanner } from "../components/AdminHeaderBanner";
import { AdminNavTabs } from "../components/AdminNavTabs";
import { UserManagementView } from "../components/views/UserManagementView";
import { RolesPermissionsView } from "../components/views/RolesPermissionsView";
import { SecuritySessionsView } from "../components/views/SecuritySessionsView";
import { AuditLogsView } from "../components/views/AuditLogsView";
import { BackupRecoveryView } from "../components/views/BackupRecoveryView";
import { IntegrationsView } from "../components/views/IntegrationsView";
import { SystemSettingsView } from "../components/views/SystemSettingsView";
import { useAdmin } from "../hooks/useAdmin";
import { AdminTabType } from "../types/admin.types";

const ADMIN_CRUMB: Record<string, string> = { users: "User Provisioning", roles: "Roles & Permission Matrix", security: "Active Sessions & Security", audit: "Audit Log Trail", backups: "Database Backups", integrations: "Gateways & HSM", settings: "System Parameters" };

interface AdministrationPageProps {
  initialTab?: AdminTabType;
}

export const AdministrationPage: React.FC<AdministrationPageProps> = ({ initialTab = "users" }) => {
  const {
    activeTab,
    setActiveTab,
    users,
    sessions,
    networkRules,
    auditLogs,
    backups,
    backupEngine,
    integrations,
    systemInfo,
    handleRevokeSession,
    handleTriggerBackup,
    toastMessage,
  } = useAdmin(initialTab);

  return (
    <NdaPageShell crumbs={["Administration", ADMIN_CRUMB[activeTab] ?? "Administration"]}>
    <div className="space-y-6 pb-12">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-20 right-6 z-50 bg-[#7A1526] text-[#FCF9F5] px-4 py-2.5 rounded-lg shadow-xl text-xs font-semibold border border-[#C5A059] animate-fade-in flex items-center gap-2">
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header Banner */}
      <AdminHeaderBanner />

      {/* Navigation Tabs */}
      <AdminNavTabs activeTab={activeTab} onTabChange={setActiveTab} />

      {/* Active Tab View */}
      <div>
        {activeTab === "users" && <UserManagementView users={users} />}
        {activeTab === "roles" && <RolesPermissionsView />}
        {activeTab === "security" && (
          <SecuritySessionsView
            sessions={sessions}
            networkRules={networkRules}
            onRevokeSession={handleRevokeSession}
          />
        )}
        {activeTab === "audit" && <AuditLogsView logs={auditLogs} />}
        {activeTab === "backups" && (
          <BackupRecoveryView
            backups={backups}
            backupEngine={backupEngine}
            onTriggerBackup={handleTriggerBackup}
          />
        )}
        {activeTab === "integrations" && <IntegrationsView integrations={integrations} />}
        {activeTab === "settings" && <SystemSettingsView systemInfo={systemInfo} />}
      </div>
    </div>
    </NdaPageShell>
  );
};
