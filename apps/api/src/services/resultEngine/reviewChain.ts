/**
 * The required review chain before a result can be approved and published (agreed client workflow):
 *   result calculation + VERIFICATION  →  PRINCIPAL review/moderation  →  DCCI review (final approval)  →  publication.
 *
 * Each stage decision is a ResultApproval row bound to the run (= one immutable result version):
 *   decision = "<STAGE>:APPROVED" | "<STAGE>:REFERRED_BACK", note = the recorded remarks.
 * A referral back returns the run to COMPILED; every earlier stage decision then stops counting ("active chain" = the decisions
 * recorded after the latest referral), so the chain has to be repeated against the corrected result. A recompiled result is a new
 * run/version and therefore always needs a fresh chain. No decision is ever edited or deleted.
 */
export const STAGES = ["VERIFICATION", "PRINCIPAL_REVIEW", "DCCI_REVIEW"] as const;
export type Stage = (typeof STAGES)[number];

export const STAGE_LABEL: Record<Stage, string> = { VERIFICATION: "Result verification", PRINCIPAL_REVIEW: "Principal moderation review", DCCI_REVIEW: "DCCI review and approval" };
/** Role that MUST be held by the person recording the stage (null = any user holding results.review who is not the compiler). */
export const STAGE_ROLE: Record<Stage, string | null> = { VERIFICATION: null, PRINCIPAL_REVIEW: "PRINCIPAL", DCCI_REVIEW: "DCCI" };

export interface ChainRow { id: string; approverId: string; decision: string; note: string | null; at: Date }
export type ActiveChain = Record<Stage, ChainRow | null> & { referral: ChainRow | null };

export const parseDecision = (d: string): { stage: Stage; outcome: "APPROVED" | "REFERRED_BACK" } | null => {
  const [s, o] = d.split(":");
  return (STAGES as readonly string[]).includes(s ?? "") && (o === "APPROVED" || o === "REFERRED_BACK") ? { stage: s as Stage, outcome: o } : null;
};

export function activeChain(rows: ChainRow[]): ActiveChain {
  const ordered = [...rows].filter((r) => parseDecision(r.decision)).sort((a, b) => a.at.getTime() - b.at.getTime() || a.id.localeCompare(b.id));
  let cut = -1;
  ordered.forEach((r, i) => { if (parseDecision(r.decision)!.outcome === "REFERRED_BACK") cut = i; });
  const out: ActiveChain = { VERIFICATION: null, PRINCIPAL_REVIEW: null, DCCI_REVIEW: null, referral: cut >= 0 ? ordered[cut]! : null };
  for (const r of ordered.slice(cut + 1)) { const p = parseDecision(r.decision)!; if (p.outcome === "APPROVED") out[p.stage] = r; }
  return out;
}

export const missingStages = (c: ActiveChain) => STAGES.filter((s) => !c[s]);
export const chainActors = (c: ActiveChain) => STAGES.map((s) => c[s]?.approverId).filter((x): x is string => !!x);

/** Where an UNDER_REVIEW run currently is, for queues and summaries. */
export function chainPosition(state: string, c: ActiveChain): "AWAITING_REVIEW_SUBMISSION" | "AWAITING_VERIFICATION" | "AWAITING_PRINCIPAL" | "AWAITING_DCCI" | "IN_MODERATION" | "APPROVED" | "PUBLISHED" | "OTHER" {
  if (state === "COMPILED") return "AWAITING_REVIEW_SUBMISSION";
  if (state === "MODERATION_PENDING") return "IN_MODERATION";
  if (state === "APPROVED") return "APPROVED";
  if (state === "PUBLISHED") return "PUBLISHED";
  if (state !== "UNDER_REVIEW") return "OTHER";
  return !c.VERIFICATION ? "AWAITING_VERIFICATION" : !c.PRINCIPAL_REVIEW ? "AWAITING_PRINCIPAL" : "AWAITING_DCCI";
}
