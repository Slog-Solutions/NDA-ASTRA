export type AdminTabType =
  | "users"
  | "roles"
  | "security"
  | "audit"
  | "backups"
  | "integrations"
  | "settings";

export interface AdminUser {
  id: string;
  username: string;
  fullName: string;
  email: string;
  roles: string[];
  status: "ACTIVE" | "INACTIVE" | "LOCKED";
  isServiceOfficer: boolean;
  serviceRank?: string;
  serviceBranch?: string;
  lastLogin?: string;
  createdAt: string;
}

export interface SecuritySession {
  id: string;
  userId: string;
  username: string;
  ipAddress: string;
  userAgent: string;
  loginTime: string;
  lastActivity: string;
  isCurrentSession: boolean;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorUsername: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  ipAddress: string;
  requestId: string;
  reason?: string;
  changes?: {
    field: string;
    before: any;
    after: any;
  }[];
}

export interface BackupRecord {
  id: string;
  filename: string;
  timestamp: string;
  sizeBytes: number;
  sizeFormatted: string;
  type: "SCHEDULED" | "MANUAL" | "PRE_UPGRADE";
  status: "VERIFIED" | "IN_PROGRESS" | "FAILED";
  checksum: string;
  storageTarget: string;
}

export interface SystemIntegration {
  id: string;
  name: string;
  code: string;
  status: "ONLINE" | "STANDBY" | "CONFIGURATION_REQUIRED" | "ERROR";
  lastSync: string;
  endpoint: string;
  description: string;
}
