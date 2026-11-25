import type { Request } from "express";
import { prisma, type Tx } from "../db.js";
import { sha256, stableStringify } from "../security/crypto.js";

export type MarksAuditAction =
  | "DRAFT_CREATED" | "MARKS_ENTERED" | "MARKS_UPDATED" | "SUBMITTED" | "LOCKED" | "UNLOCKED"
  | "CORRECTION_REQUESTED" | "CORRECTION_APPROVED" | "CORRECTION_REJECTED" | "CORRECTION_APPLIED" | "ABSENCE_RESOLVED" | "ASSESSMENT_AMENDED";

export interface MarksAuditEvent {
  action: MarksAuditAction;
  /** chain key: defaults to the assessment, else "GLOBAL" */
  scopeKey?: string;
  assessmentId?: string | null;
  cadetId?: string | null;
  marksEntryId?: string | null;
  previousMarks?: number | null;
  newMarks?: number | null;
  previousFlags?: string | null;
  newFlags?: string | null;
  reason?: string | null;
  approvalRef?: string | null;
  lockContext?: string | null;
  /** how the actor was authorised, e.g. "marks.enter+assignment" or "marks.enter_admin" */
  authContext?: string | null;
}

export const flagsOf = (e: { isAbsent?: boolean; isAtc?: boolean } | null | undefined) => (e ? [e.isAbsent ? "ABSENT" : "", e.isAtc ? "ATC" : ""].filter(Boolean).join("+") || "NONE" : null);
const n = (v: unknown) => (v === null || v === undefined ? null : Number(v));

function contentOf(row: Record<string, unknown>) {
  const { scopeKey, seq, action, assessmentId, cadetId, marksEntryId, previousMarks, newMarks, previousFlags, newFlags, actorId, actorRoles, authContext, reason, approvalRef, lockContext, at, prevHash } = row as any;
  return { scopeKey, seq, action, assessmentId, cadetId, marksEntryId, previousMarks: n(previousMarks), newMarks: n(newMarks), previousFlags, newFlags, actorId, actorRoles, authContext, reason, approvalRef, lockContext, at: new Date(at).toISOString(), prevHash };
}

/**
 * Append events to the tamper-evident marks trail INSIDE the caller's transaction (so the trail and the change
 * commit or roll back together). Each scope is a hash chain; an advisory lock serialises writers per scope.
 * The table itself is append-only at database level (trigger), so history cannot be rewritten even with SQL access
 * through the application role; `verifyMarksChain` detects any out-of-band tampering.
 */
export async function writeMarksAudit(tx: Tx, req: Request | null, events: MarksAuditEvent | MarksAuditEvent[]) {
  const list = Array.isArray(events) ? events : [events];
  const byScope = new Map<string, MarksAuditEvent[]>();
  for (const e of list) {
    const k = e.scopeKey ?? e.assessmentId ?? "GLOBAL";
    byScope.set(k, [...(byScope.get(k) ?? []), e]);
  }
  for (const [scopeKey, evs] of [...byScope].sort(([a], [b]) => a.localeCompare(b))) { // sorted → no lock-order deadlocks
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${"marks-audit:" + scopeKey}, 0))`;
    const last = await tx.marksAuditLog.findFirst({ where: { scopeKey }, orderBy: { seq: "desc" }, select: { seq: true, hash: true } });
    let seq = last?.seq ?? 0, prevHash = last?.hash ?? "GENESIS";
    const rows = [];
    for (const e of evs) {
      seq += 1;
      const row = {
        scopeKey, seq, action: e.action, assessmentId: e.assessmentId ?? null, cadetId: e.cadetId ?? null, marksEntryId: e.marksEntryId ?? null,
        previousMarks: e.previousMarks ?? null, newMarks: e.newMarks ?? null, previousFlags: e.previousFlags ?? null, newFlags: e.newFlags ?? null,
        actorId: req?.auth?.userId ?? null, actorUsername: req?.auth?.username ?? null, actorRoles: req?.auth?.roles.join(",") ?? null,
        authContext: e.authContext ?? null, reason: e.reason ?? null, approvalRef: e.approvalRef ?? null, lockContext: e.lockContext ?? null,
        at: new Date(), prevHash,
      };
      const hash = sha256(stableStringify(contentOf(row)));
      rows.push({ ...row, hash });
      prevHash = hash;
    }
    await tx.marksAuditLog.createMany({ data: rows });
  }
}

/** Recomputes the chain for one scope; reports the first row whose hash or linkage does not match. */
export async function verifyMarksChain(scopeKey: string): Promise<{ ok: boolean; checked: number; brokenAtSeq?: number; detail?: string }> {
  const rows = await prisma.marksAuditLog.findMany({ where: { scopeKey }, orderBy: { seq: "asc" } });
  let prev = "GENESIS", expectSeq = 1;
  for (const r of rows) {
    if (r.seq !== expectSeq) return { ok: false, checked: expectSeq - 1, brokenAtSeq: expectSeq, detail: `missing sequence number ${expectSeq}` };
    if (r.prevHash !== prev) return { ok: false, checked: expectSeq - 1, brokenAtSeq: r.seq, detail: "previous-hash link broken" };
    if (sha256(stableStringify(contentOf(r as never))) !== r.hash) return { ok: false, checked: expectSeq - 1, brokenAtSeq: r.seq, detail: "row content does not match its hash" };
    prev = r.hash;
    expectSeq++;
  }
  return { ok: true, checked: rows.length };
}
