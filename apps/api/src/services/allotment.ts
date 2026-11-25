/**
 * Automatic class allotment — PURE planner.
 *
 * No NDA allotment rule exists in this code. A plan is computed only from rules supplied as data
 * (AllotmentRule rows). The planner is deterministic: the same cadets + rules always give the same plan.
 */
export interface PlanCadet { id: string; academyNumber: string; fullName: string; squadronId: string | null; currentClassId: string | null }
export interface PlanRule {
  id: string; name: string; targetClassId: string; priority: number; maxCapacity: number | null;
  /** seats already taken in the target class by cadets who are NOT part of this plan */
  occupied: number;
  criteria: { squadronIds?: string[]; order?: "ACADEMY_NUMBER" | "NAME" };
}
export type UnallocatedReason = "NO_MATCHING_RULE" | "CAPACITY_FULL";
export interface Plan {
  assignments: { cadetId: string; classGroupId: string; ruleId: string }[];
  unallocated: { cadetId: string; reason: UnallocatedReason }[];
  /** cadets already in their rule's target class: nothing to change */
  alreadyPlaced: { cadetId: string; classGroupId: string }[];
  perRule: { ruleId: string; assigned: number; capacity: number | null; remaining: number | null }[];
}

const cmp = (order: "ACADEMY_NUMBER" | "NAME") => (a: PlanCadet, b: PlanCadet) =>
  order === "NAME" ? a.fullName.localeCompare(b.fullName) || a.academyNumber.localeCompare(b.academyNumber) : a.academyNumber.localeCompare(b.academyNumber);

export function planAllotment(cadets: PlanCadet[], rules: PlanRule[]): Plan {
  const ordered = [...rules].sort((a, b) => a.priority - b.priority || a.id.localeCompare(b.id));
  const taken = new Map(ordered.map((r) => [r.id, r.occupied]));
  const plan: Plan = { assignments: [], unallocated: [], alreadyPlaced: [], perRule: [] };
  const left = new Map(cadets.map((c) => [c.id, c]));
  const assigned = new Map<string, number>();

  for (const r of ordered) {
    const pool = [...left.values()]
      .filter((c) => !r.criteria.squadronIds?.length || (c.squadronId !== null && r.criteria.squadronIds.includes(c.squadronId)))
      .sort(cmp(r.criteria.order ?? "ACADEMY_NUMBER"));
    for (const c of pool) {
      const used = taken.get(r.id)!;
      if (r.maxCapacity !== null && used >= r.maxCapacity) continue; // stays in the pool for a later rule
      taken.set(r.id, used + 1);
      assigned.set(r.id, (assigned.get(r.id) ?? 0) + 1);
      left.delete(c.id);
      if (c.currentClassId === r.targetClassId) plan.alreadyPlaced.push({ cadetId: c.id, classGroupId: r.targetClassId });
      else plan.assignments.push({ cadetId: c.id, classGroupId: r.targetClassId, ruleId: r.id });
    }
  }
  for (const c of [...left.values()].sort(cmp("ACADEMY_NUMBER"))) {
    const matched = ordered.some((r) => !r.criteria.squadronIds?.length || (c.squadronId !== null && r.criteria.squadronIds.includes(c.squadronId)));
    plan.unallocated.push({ cadetId: c.id, reason: matched ? "CAPACITY_FULL" : "NO_MATCHING_RULE" });
  }
  plan.perRule = ordered.map((r) => ({ ruleId: r.id, assigned: assigned.get(r.id) ?? 0, capacity: r.maxCapacity, remaining: r.maxCapacity === null ? null : Math.max(0, r.maxCapacity - taken.get(r.id)!) }));
  return plan;
}
