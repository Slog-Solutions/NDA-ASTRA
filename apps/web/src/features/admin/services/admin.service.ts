import { apiRequest } from "../../../lib/api";
import {
  AdminUser,
  SecuritySession,
  AuditLogEntry,
  BackupRecord,
  SystemIntegration,
} from "../types/admin.types";

export interface NetworkRuleItem {
  id: string;
  cidr: string;
  label?: string | null;
  active: boolean;
}

export interface BackupSummary {
  items: BackupRecord[];
  engine: string;
  settings: Record<string, unknown>;
}

export async function fetchAdminUsers(): Promise<AdminUser[]> {
  const res = await apiRequest<{ items?: any[] }>("/api/v1/admin/users?pageSize=100");
  return (res.items ?? []).map((u) => ({
    id: u.id,
    username: u.username,
    fullName: u.displayName || u.username,
    email: u.email || "—",
    roles: (u.roleAssignments ?? u.roles ?? []).map((r: any) =>
      typeof r === "string" ? r : r.role?.code ?? r.code ?? ""
    ).filter(Boolean),
    status: u.status === "ACTIVE" ? "ACTIVE" : u.status === "LOCKED" ? "LOCKED" : "INACTIVE",
    isServiceOfficer: false,
    lastLogin: u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString() : undefined,
    createdAt: u.createdAt ? new Date(u.createdAt).toLocaleDateString() : "—",
  }));
}

export async function fetchUserSessions(userId: string): Promise<SecuritySession[]> {
  const res = await apiRequest<{ items?: any[] } | any[]>(`/api/v1/admin/users/${encodeURIComponent(userId)}/sessions`);
  const list = Array.isArray(res) ? res : res.items ?? [];
  return list.map((s) => ({
    id: s.id,
    userId: s.userId,
    username: s.user?.username ?? userId,
    ipAddress: s.ipAddress ?? "—",
    userAgent: s.userAgent ?? "—",
    loginTime: s.createdAt ? new Date(s.createdAt).toLocaleString() : "—",
    lastActivity: s.lastSeenAt ? new Date(s.lastSeenAt).toLocaleString() : "—",
    isCurrentSession: Boolean(s.isCurrent),
  }));
}

export async function revokeSession(sessionId: string): Promise<void> {
  await apiRequest(`/api/v1/admin/sessions/${encodeURIComponent(sessionId)}/revoke`, {
    method: "POST",
  });
}

export async function fetchNetworkRules(): Promise<NetworkRuleItem[]> {
  const res = await apiRequest<{ items?: NetworkRuleItem[] }>("/api/v1/admin/network-rules");
  return res.items ?? [];
}

export async function fetchAuditLogs(): Promise<AuditLogEntry[]> {
  const res = await apiRequest<{ items?: any[] }>("/api/v1/admin/audit-events?pageSize=100");
  return (res.items ?? []).map((a) => ({
    id: a.id,
    timestamp: a.createdAt ? new Date(a.createdAt).toLocaleString() : "—",
    actorUsername: a.actor?.username ?? a.actorId ?? "system",
    actorRole: a.actorRole ?? "—",
    action: a.action,
    entityType: a.entityType ?? "—",
    entityId: a.entityId ?? "—",
    ipAddress: a.ipAddress ?? "—",
    requestId: a.requestId ?? "—",
    reason: a.reason ?? undefined,
  }));
}

export async function fetchBackups(): Promise<BackupSummary> {
  const res = await apiRequest<{ items?: any[]; engine?: string; settings?: Record<string, unknown> }>(
    "/api/v1/admin/backups"
  );
  return {
    engine: res.engine ?? "unknown",
    settings: res.settings ?? {},
    items: (res.items ?? []).map((b) => ({
      id: b.id,
      filename: b.filename || b.id,
      timestamp: b.startedAt ? new Date(b.startedAt).toLocaleString() : "—",
      sizeBytes: Number(b.sizeBytes ?? 0),
      sizeFormatted: b.sizeBytes ? `${(Number(b.sizeBytes) / (1024 * 1024)).toFixed(2)} MB` : "—",
      type: b.kind === "MANUAL" ? "MANUAL" : "SCHEDULED",
      status: b.state === "VERIFIED" || b.verifiedAt ? "VERIFIED" : b.state === "FAILED" ? "FAILED" : "IN_PROGRESS",
      checksum: b.sha256 ?? "—",
      storageTarget: b.kind ?? "Server Storage",
    })),
  };
}

export async function triggerManualBackup(): Promise<any> {
  return await apiRequest("/api/v1/admin/backups", { method: "POST" });
}

export async function fetchIntegrations(): Promise<SystemIntegration[]> {
  const res = await apiRequest<{ adapters?: any[] }>("/api/v1/admin/integrations");
  return (res.adapters ?? []).map((a) => ({
    id: a.code,
    name: a.name,
    code: a.code,
    status: a.production ? "ONLINE" : "CONFIGURATION_REQUIRED",
    lastSync: "Manual trigger only",
    endpoint: a.status ?? "Mock adapter",
    description: a.description ?? "",
  }));
}

export async function fetchSystemSettings(): Promise<{ settings: Record<string, unknown>; status: any }> {
  const [settingsRes, statusRes] = await Promise.all([
    apiRequest<{ items?: { key: string; value: unknown }[] } | Record<string, unknown>>("/api/v1/admin/settings").catch(() => ({})),
    apiRequest<any>("/api/v1/admin/system/status").catch(() => null),
  ]);
  let settingsMap: Record<string, unknown> = {};
  if (settingsRes && "items" in settingsRes && Array.isArray(settingsRes.items)) {
    settingsMap = Object.fromEntries(settingsRes.items.map((i) => [i.key, i.value]));
  } else if (settingsRes) {
    settingsMap = settingsRes as Record<string, unknown>;
  }
  return { settings: settingsMap, status: statusRes };
}
