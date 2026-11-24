import type { Request } from "express";
import { prisma, type Tx } from "../db.js";

export interface AuditInput {
  action: string;
  entityType: string;
  entityId?: string | null;
  before?: unknown;
  after?: unknown;
  reason?: string | null;
}

/** JSON-safe clone (Decimal/Date/BigInt) so audit rows stay readable. */
function jsonSafe(v: unknown): any {
  if (v === undefined) return undefined;
  return JSON.parse(JSON.stringify(v, (_k, x) => (typeof x === "bigint" ? x.toString() : x)));
}

/**
 * Write an audit event. Pass `tx` to make the audit row part of the same
 * transaction as the change it describes (preferred for all data mutations).
 */
export async function audit(req: Request | null, input: AuditInput, tx?: Tx) {
  const db = tx ?? prisma;
  await db.auditEvent.create({
    data: {
      actorId: req?.auth?.userId ?? null,
      actorUsername: req?.auth?.username ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      before: jsonSafe(input.before),
      after: jsonSafe(input.after),
      reason: input.reason ?? null,
      ip: req?.ip ?? null,
      requestId: req?.rid ?? null,
    },
  });
}

export async function securityEvent(type: string, o: { userId?: string; ip?: string; severity?: string; detail?: unknown } = {}) {
  await prisma.securityEvent.create({
    data: { type, userId: o.userId, ip: o.ip, severity: o.severity ?? "INFO", detail: jsonSafe(o.detail) },
  });
}
