import type { Prisma } from "@prisma/client";
import { IllegalTransition, assertTransition, type ResultState } from "@nda/academic-domain";
import type { Tx } from "../../db.js";
import { HttpError, conflict, notFound } from "../../http.js";

export interface TransitionOptions {
  /** optimistic guard: refuse if the run is not currently in this state */
  from?: ResultState;
  actorId?: string | null;
  reason?: string | null;
  approvalRef?: string | null;
  /** extra columns to update atomically with the state change */
  data?: Prisma.ResultCompilationRunUpdateInput;
}

/**
 * THE only place a result run changes state. It row-locks the run, validates the move against the central
 * transition table, applies it, and appends an immutable ResultStateTransition (actor, reason, approval, result version).
 */
export async function transitionRun(tx: Tx, runId: string, to: ResultState, o: TransitionOptions = {}) {
  await tx.$queryRaw`SELECT id FROM "ResultCompilationRun" WHERE id = ${runId} FOR UPDATE`;
  const run = await tx.resultCompilationRun.findUnique({ where: { id: runId } });
  if (!run) throw notFound("Result run not found");
  const from = run.state as ResultState;
  if (o.from && o.from !== from) throw conflict(`Run is ${from}, expected ${o.from}`, { state: from }, "STATE_CHANGED");
  try {
    assertTransition(from, to);
  } catch (e) {
    if (e instanceof IllegalTransition) throw new HttpError(409, "ILLEGAL_TRANSITION", `Illegal transition ${from} → ${to}`, { from, to });
    throw e;
  }
  const updated = await tx.resultCompilationRun.update({ where: { id: runId }, data: { ...(o.data ?? {}), state: to as never } });
  await tx.resultStateTransition.create({ data: { runId, fromState: from as never, toState: to as never, actorId: o.actorId ?? null, reason: o.reason ?? null, approvalRef: o.approvalRef ?? null, resultVersion: run.version } });
  return { before: run, after: updated };
}
