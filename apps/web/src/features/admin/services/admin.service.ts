import { apiRequest } from "../../../lib/api";
import {
  AdminUser,
  SecuritySession,
  AuditLogEntry,
  BackupRecord,
  SystemIntegration,
} from "../types/admin.types";

export async function fetchAdminUsers(): Promise<AdminUser[]> {
  try {
    return await apiRequest<AdminUser[]>("/api/v1/admin/users");
  } catch {
    return [
      {
        id: "usr-admin-01",
        username: "asharma",
        fullName: "Col. A. Sharma",
        email: "asharma@nda.nic.in",
        roles: ["RESULT_ADMIN"],
        status: "ACTIVE",
        isServiceOfficer: true,
        serviceRank: "Colonel",
        serviceBranch: "Army",
        lastLogin: "2026-02-25 11:20",
        createdAt: "2025-01-10",
      },
      {
        id: "usr-admin-02",
        username: "nkulkarni",
        fullName: "Dr. Neha Kulkarni",
        email: "nkulkarni@nda.nic.in",
        roles: ["INSTRUCTOR"],
        status: "ACTIVE",
        isServiceOfficer: false,
        lastLogin: "2026-02-24 15:45",
        createdAt: "2025-03-12",
      },
      {
        id: "usr-admin-03",
        username: "techadmin",
        fullName: "Maj. V. Joshi",
        email: "vjoshi.signals@nda.nic.in",
        roles: ["TECH_ADMIN"],
        status: "ACTIVE",
        isServiceOfficer: true,
        serviceRank: "Major",
        serviceBranch: "Signals",
        lastLogin: "2026-02-25 09:10",
        createdAt: "2025-01-05",
      },
      {
        id: "usr-admin-04",
        username: "hof_science",
        fullName: "Col. Arvind Sharma",
        email: "hof.science@nda.nic.in",
        roles: ["HOF_OIC"],
        status: "ACTIVE",
        isServiceOfficer: true,
        serviceRank: "Colonel",
        serviceBranch: "Army",
        lastLogin: "2026-02-22 17:30",
        createdAt: "2025-01-15",
      },
    ];
  }
}

export async function fetchActiveSessions(): Promise<SecuritySession[]> {
  try {
    return await apiRequest<SecuritySession[]>("/api/v1/admin/sessions");
  } catch {
    return [
      {
        id: "sess-curr-01",
        userId: "usr-admin-01",
        username: "asharma",
        ipAddress: "192.168.10.45",
        userAgent: "Edge 132 (Windows 11 / NDA-LAN)",
        loginTime: "2026-02-25 08:30",
        lastActivity: "2026-02-25 11:42",
        isCurrentSession: true,
      },
      {
        id: "sess-other-02",
        userId: "usr-admin-03",
        username: "techadmin",
        ipAddress: "192.168.10.12",
        userAgent: "Chrome 131 (Linux / LAN-Kiosk)",
        loginTime: "2026-02-25 09:10",
        lastActivity: "2026-02-25 11:15",
        isCurrentSession: false,
      },
    ];
  }
}

export async function fetchAuditLogs(): Promise<AuditLogEntry[]> {
  try {
    return await apiRequest<AuditLogEntry[]>("/api/v1/admin/audit");
  } catch {
    return [
      {
        id: "aud-001",
        timestamp: "2026-02-25 11:15:30",
        actorUsername: "asharma",
        actorRole: "RESULT_ADMIN",
        action: "RESULTS_COMPILATION_EXECUTE",
        entityType: "CompilationBatch",
        entityId: "RES-154-SEM2-CS",
        ipAddress: "192.168.10.45",
        requestId: "REQ-7489201",
        reason: "End-semester tabulation for Course 154 B.Sc.",
      },
      {
        id: "aud-002",
        timestamp: "2026-02-25 10:40:12",
        actorUsername: "nkulkarni",
        actorRole: "INSTRUCTOR",
        action: "MARKS_SUBMIT_CONFIRM",
        entityType: "Assessment",
        entityId: "CSE201-TH",
        ipAddress: "192.168.10.88",
        requestId: "REQ-7488924",
        reason: "Final semester theory evaluation completed",
      },
      {
        id: "aud-003",
        timestamp: "2026-02-24 16:30:00",
        actorUsername: "techadmin",
        actorRole: "TECH_ADMIN",
        action: "BACKUP_SNAPSHOT_TRIGGER",
        entityType: "SystemBackup",
        entityId: "BK-20260224-DAILY",
        ipAddress: "192.168.10.12",
        requestId: "REQ-7487102",
        reason: "Automated end-of-day database replication",
      },
    ];
  }
}

export async function fetchBackups(): Promise<BackupRecord[]> {
  try {
    return await apiRequest<BackupRecord[]>("/api/v1/admin/backups");
  } catch {
    return [
      {
        id: "bk-01",
        filename: "nda_erms_db_20260224_230000.sql.gz",
        timestamp: "2026-02-24 23:00",
        sizeBytes: 154800000,
        sizeFormatted: "147.6 MB",
        type: "SCHEDULED",
        status: "VERIFIED",
        checksum: "sha256:8f4c2e8a1d0b...",
        storageTarget: "Air-gapped LTO-8 Tape / NAS-01",
      },
      {
        id: "bk-02",
        filename: "nda_erms_db_20260223_230000.sql.gz",
        timestamp: "2026-02-23 23:00",
        sizeBytes: 154100000,
        sizeFormatted: "146.9 MB",
        type: "SCHEDULED",
        status: "VERIFIED",
        checksum: "sha256:7b3a1c9e4f2d...",
        storageTarget: "Air-gapped LTO-8 Tape / NAS-01",
      },
    ];
  }
}

export async function fetchIntegrations(): Promise<SystemIntegration[]> {
  try {
    return await apiRequest<SystemIntegration[]>("/api/v1/admin/integrations");
  } catch {
    return [
      {
        id: "int-jnu",
        name: "JNU Degree Accreditation Portal Bridge",
        code: "INT-JNU-DEGREE",
        status: "STANDBY",
        lastSync: "2026-02-20 18:00",
        endpoint: "https://jnu-degree-internal.gov.in/api/v2",
        description: "Official gateway for undergraduate degree awarding and graduation registration.",
      },
      {
        id: "int-hsm",
        name: "NDA Dedicated Hardware Security Module (HSM)",
        code: "INT-HSM-PKI",
        status: "CONFIGURATION_REQUIRED",
        lastSync: "Never",
        endpoint: "tcp://192.168.10.2:4432",
        description: "Cryptographic Certificate Key verification hardware for digital signing of Tabulation Registers.",
      },
      {
        id: "int-biometric",
        name: "Cadet Attendance & Biometric Access Sync",
        code: "INT-BIO-ATTEND",
        status: "ONLINE",
        lastSync: "2026-02-25 11:30",
        endpoint: "tcp://192.168.20.10:8000",
        description: "Automatic absence reconciliation and class attendance verification gateway.",
      },
    ];
  }
}

