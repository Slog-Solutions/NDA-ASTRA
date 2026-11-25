import { useState, useEffect, useCallback } from "react";
import { errorMessage } from "../../../lib/api";
import {
  AdminTabType,
  AdminUser,
  SecuritySession,
  AuditLogEntry,
  BackupRecord,
  SystemIntegration,
} from "../types/admin.types";
import {
  fetchAdminUsers,
  fetchActiveSessions,
  revokeSession,
  fetchNetworkRules,
  fetchAuditLogs,
  fetchBackups,
  triggerManualBackup,
  fetchIntegrations,
  fetchSystemSettings,
  NetworkRuleItem,
} from "../services/admin.service";

export function useAdmin(initialTab: AdminTabType = "users") {
  const [activeTab, setActiveTab] = useState<AdminTabType>(initialTab);
  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const [users, setUsers] = useState<AdminUser[]>([]);
  const [sessions, setSessions] = useState<SecuritySession[]>([]);
  const [networkRules, setNetworkRules] = useState<NetworkRuleItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [backups, setBackups] = useState<BackupRecord[]>([]);
  const [backupEngine, setBackupEngine] = useState<string>("—");
  const [integrations, setIntegrations] = useState<SystemIntegration[]>([]);
  const [systemInfo, setSystemInfo] = useState<{ settings: Record<string, unknown>; status: any }>({
    settings: {},
    status: null,
  });

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const loadData = useCallback(async () => {
    const [uData, sData, nData, aData, bData, iData, sysData] = await Promise.all([
      fetchAdminUsers().catch(() => []),
      fetchActiveSessions().catch(() => []),
      fetchNetworkRules().catch(() => []),
      fetchAuditLogs().catch(() => []),
      fetchBackups().catch(() => ({ items: [], engine: "unavailable", settings: {} })),
      fetchIntegrations().catch(() => []),
      fetchSystemSettings().catch(() => ({ settings: {}, status: null })),
    ]);

    setUsers(uData);
    setSessions(sData);
    setNetworkRules(nData);
    setAuditLogs(aData);
    setBackups(bData.items);
    setBackupEngine(bData.engine);
    setIntegrations(iData);
    setSystemInfo(sysData);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleRevokeSession = async (sessionId: string) => {
    try {
      await revokeSession(sessionId);
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      showToast("Session revoked on server.");
    } catch (err) {
      showToast(`Failed to revoke session: ${errorMessage(err)}`);
    }
  };

  const handleTriggerBackup = async () => {
    try {
      showToast("Executing database backup...");
      await triggerManualBackup();
      showToast("Manual database backup completed and verified.");
      await loadData();
    } catch (err) {
      showToast(`Backup failed: ${errorMessage(err)}`);
    }
  };

  return {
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
    showToast,
    refresh: loadData,
  };
}
