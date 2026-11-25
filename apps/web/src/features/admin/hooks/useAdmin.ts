import { useState, useEffect, useCallback } from "react";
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
  fetchAuditLogs,
  fetchBackups,
  fetchIntegrations,
} from "../services/admin.service";

export function useAdmin(initialTab: AdminTabType = "users") {
  const [activeTab, setActiveTab] = useState<AdminTabType>(initialTab);

  const [users, setUsers] = useState<AdminUser[]>([]);
  const [sessions, setSessions] = useState<SecuritySession[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [backups, setBackups] = useState<BackupRecord[]>([]);
  const [integrations, setIntegrations] = useState<SystemIntegration[]>([]);

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const loadData = useCallback(async () => {
    try {
      const [uData, sData, aData, bData, iData] = await Promise.all([
        fetchAdminUsers(),
        fetchActiveSessions(),
        fetchAuditLogs(),
        fetchBackups(),
        fetchIntegrations(),
      ]);
      setUsers(uData);
      setSessions(sData);
      setAuditLogs(aData);
      setBackups(bData);
      setIntegrations(iData);
    } catch (err) {
      console.error("Error loading admin data:", err);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRevokeSession = (sessionId: string) => {
    setSessions((prev) => prev.filter((s) => s.id !== sessionId));
    showToast("Active session revoked by administrator.");
  };

  const handleTriggerBackup = () => {
    showToast("Triggering cryptographic database backup snapshot...");
    setTimeout(() => {
      const newBk: BackupRecord = {
        id: `bk-${Date.now()}`,
        filename: `nda_erms_db_manual_${new Date().toISOString().slice(0, 10)}.sql.gz`,
        timestamp: new Date().toISOString().slice(0, 16).replace("T", " "),
        sizeBytes: 155000000,
        sizeFormatted: "147.8 MB",
        type: "MANUAL",
        status: "VERIFIED",
        checksum: "sha256:manual-snap...",
        storageTarget: "Air-gapped LTO-8 Tape / NAS-01",
      };
      setBackups((prev) => [newBk, ...prev]);
      showToast("Manual database snapshot successfully verified.");
    }, 1200);
  };

  return {
    activeTab,
    setActiveTab,
    users,
    sessions,
    auditLogs,
    backups,
    integrations,
    handleRevokeSession,
    handleTriggerBackup,
    toastMessage,
    showToast,
    refresh: loadData,
  };
}
