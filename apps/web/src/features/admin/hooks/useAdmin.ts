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
    const failed: string[] = [];
    const soft = <T,>(name: string, p: Promise<T>, empty: T) => p.catch(() => { failed.push(name); return empty; });
    const [uData, sData, nData, aData, bData, iData, sysData] = await Promise.all([
      soft("users", fetchAdminUsers(), [] as Awaited<ReturnType<typeof fetchAdminUsers>>),
      soft("sessions", fetchActiveSessions(), [] as Awaited<ReturnType<typeof fetchActiveSessions>>),
      soft("network rules", fetchNetworkRules(), [] as Awaited<ReturnType<typeof fetchNetworkRules>>),
      soft("audit log", fetchAuditLogs(), [] as Awaited<ReturnType<typeof fetchAuditLogs>>),
      soft("backups", fetchBackups(), { items: [], engine: "unavailable", settings: {} } as Awaited<ReturnType<typeof fetchBackups>>),
      soft("integrations", fetchIntegrations(), [] as Awaited<ReturnType<typeof fetchIntegrations>>),
      soft("system settings", fetchSystemSettings(), { settings: {}, status: null } as Awaited<ReturnType<typeof fetchSystemSettings>>),
    ]);
    if (failed.length) showToast(`Could not load: ${failed.join(", ")}. Empty lists for these are unavailable data, not zero records.`);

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
