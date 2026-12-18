/**
 * Faculty allocation engine (pure, deterministic, offline).
 *
 * Problem: assign every teaching COMPONENT (one class group × one subject × theory|practical, needing `periods` per week)
 * to exactly one eligible, active teacher without breaking hard limits:
 *   - subject eligibility (theory / practical flag), active status
 *   - weekly capacity  = min(maxWeekly − other responsibilities, free weekly slots)
 *   - distinct class groups  ≤ maxClassGroups          (a teacher with 20 classes ≠ a teacher with 20 periods)
 *   - one assignee per component; fixed (pinned) assignments are honoured first and never moved
 *
 * Approach (documented, not random/round-robin):
 *   1. Pinned assignments consume capacity.
 *   2. Most-constrained-first greedy: components ordered by fewest eligible teachers, then larger weekly load, then stable id;
 *      each goes to the feasible teacher with the lowest cost
 *        cost = 100·(load'/reference)²            workload balance (reference = target, else capacity)
 *             + 8 per NEW class group for that teacher   (concentrates classes, reduces context switching)
 *             − 30 if the teacher already taught this class+subject (continuity)
 *             − 10 if the teacher already holds the sibling component of the same requirement
 *             − 2·preference
 *   3. Augmenting-path repair (depth ≤ 3): an unplaced component may displace a movable one to another teacher.
 *   4. Deterministic local search: single-component moves that strictly reduce the total cost, until none remain (bounded).
 * Ties always break on id, so identical inputs give identical output. No random numbers are used.
 */
export interface Component { id: string; requirementId: string; classGroupId: string; subjectId: string; kind: "THEORY" | "PRACTICAL"; periods: number; mandatory: boolean }
export interface TeacherInput { id: string; name: string; active: boolean; maxClassGroups: number | null; maxWeeklyPeriods: number | null; targetWeeklyPeriods: number | null; otherPeriods: number; freeSlots: number | null; /** class groups the teacher already teaches outside this allocation (existing manual assignments) */ baseGroups?: string[] }
export interface Eligibility { facultyId: string; subjectId: string; canTheory: boolean; canPractical: boolean; preference: number }
export interface Pinned { componentId: string; facultyId: string }
export interface AllocationInput { components: Component[]; teachers: TeacherInput[]; eligibility: Eligibility[]; pinned: Pinned[]; continuity: string[] /* `${facultyId}|${classGroupId}|${subjectId}` */ }
export interface Assignment { componentId: string; facultyId: string; pinned: boolean }
export interface Unassigned { componentId: string; reasons: { code: string; message: string }[] }
export interface Workload { facultyId: string; name: string; periods: number; capacity: number | null; target: number | null; classGroups: number; maxClassGroups: number | null; utilisation: number | null }
export interface AllocationResult { assignments: Assignment[]; unassigned: Unassigned[]; workload: Workload[]; stats: { components: number; assigned: number; coveragePct: number; moves: number; repaired: number } }

const INF = Number.POSITIVE_INFINITY;
export const capacityOf = (t: TeacherInput): number => {
  const byWeekly = t.maxWeeklyPeriods === null ? INF : Math.max(0, t.maxWeeklyPeriods - t.otherPeriods);
  const bySlots = t.freeSlots === null ? INF : t.freeSlots;
  return Math.min(byWeekly, bySlots);
};

export function allocate(input: AllocationInput): AllocationResult {
  const teachers = [...input.teachers].sort((a, b) => a.id.localeCompare(b.id));
  const tById = new Map(teachers.map((t) => [t.id, t]));
  const elig = new Map<string, Eligibility>();
  for (const e of input.eligibility) elig.set(`${e.facultyId}|${e.subjectId}`, e);
  const cont = new Set(input.continuity);
  const comps = input.components.filter((c) => c.periods > 0);
  const cById = new Map(comps.map((c) => [c.id, c]));

  const can = (t: TeacherInput, c: Component): boolean => {
    if (!t.active) return false;
    const e = elig.get(`${t.id}|${c.subjectId}`);
    return !!e && (c.kind === "THEORY" ? e.canTheory : e.canPractical);
  };
  const eligibleFor = (c: Component) => teachers.filter((t) => can(t, c));

  const owner = new Map<string, string>(); // componentId -> facultyId
  const pinnedSet = new Set<string>();
  const load = new Map<string, number>(teachers.map((t) => [t.id, 0]));
  const groups = new Map<string, Map<string, number>>(teachers.map((t) => [t.id, new Map((t.baseGroups ?? []).map((g) => [g, 1] as [string, number]))])); // faculty -> classGroup -> count

  const put = (c: Component, f: string) => { owner.set(c.id, f); load.set(f, load.get(f)! + c.periods); const g = groups.get(f)!; g.set(c.classGroupId, (g.get(c.classGroupId) ?? 0) + 1); };
  const take = (c: Component) => { const f = owner.get(c.id)!; owner.delete(c.id); load.set(f, load.get(f)! - c.periods); const g = groups.get(f)!; const n = (g.get(c.classGroupId) ?? 1) - 1; if (n <= 0) g.delete(c.classGroupId); else g.set(c.classGroupId, n); };

  const refOf = (t: TeacherInput) => { const cap = capacityOf(t); const r = t.targetWeeklyPeriods ?? (cap === INF ? null : cap); return r && r > 0 ? r : null; };
  const fits = (t: TeacherInput, c: Component): boolean => {
    if (load.get(t.id)! + c.periods > capacityOf(t)) return false;
    const g = groups.get(t.id)!;
    if (t.maxClassGroups !== null && !g.has(c.classGroupId) && g.size + 1 > t.maxClassGroups) return false;
    return true;
  };
  const sibling = (c: Component, f: string) => comps.some((o) => o.id !== c.id && o.requirementId === c.requirementId && owner.get(o.id) === f);
  const costOf = (t: TeacherInput, c: Component): number => {
    const ref = refOf(t) ?? Math.max(1, ...teachers.map((x) => load.get(x.id)! + c.periods));
    const after = load.get(t.id)! + c.periods;
    let cost = 100 * (after / ref) ** 2;
    if (!groups.get(t.id)!.has(c.classGroupId)) cost += 8;
    if (cont.has(`${t.id}|${c.classGroupId}|${c.subjectId}`)) cost -= 30;
    if (sibling(c, t.id)) cost -= 10;
    cost -= 2 * (elig.get(`${t.id}|${c.subjectId}`)?.preference ?? 0);
    return cost;
  };

  // 1. pinned
  const pinnedProblems = new Map<string, string>();
  for (const p of input.pinned) {
    const c = cById.get(p.componentId); const t = tById.get(p.facultyId);
    if (!c || !t) continue;
    if (!can(t, c)) { pinnedProblems.set(c.id, `Pinned teacher ${t.name} is not an active, eligible ${c.kind.toLowerCase()} teacher for this subject`); continue; }
    if (!fits(t, c)) { pinnedProblems.set(c.id, `Pinned teacher ${t.name} has no capacity left for this requirement`); continue; }
    put(c, t.id); pinnedSet.add(c.id);
  }

  // 2. most-constrained-first greedy
  const order = comps.filter((c) => !owner.has(c.id) && !pinnedProblems.has(c.id)).map((c) => ({ c, n: eligibleFor(c).length })).sort((a, b) => a.n - b.n || b.c.periods - a.c.periods || a.c.id.localeCompare(b.c.id));
  const pending: Component[] = [];
  for (const { c } of order) {
    let best: TeacherInput | null = null, bestCost = INF;
    for (const t of eligibleFor(c)) { if (!fits(t, c)) continue; const k = costOf(t, c); if (k < bestCost - 1e-9) { best = t; bestCost = k; } }
    if (best) put(c, best.id); else pending.push(c);
  }

  // 3. augmenting-path repair
  let repaired = 0;
  const tryPlace = (c: Component, depth: number, seen: Set<string>, ban: Set<string>): boolean => {
    for (const t of eligibleFor(c)) { if (!ban.has(t.id) && fits(t, c)) { put(c, t.id); return true; } }
    if (depth === 0) return false;
    for (const t of eligibleFor(c)) {
      if (seen.has(t.id) || ban.has(t.id)) continue;
      seen.add(t.id);
      const movable = comps.filter((x) => owner.get(x.id) === t.id && !pinnedSet.has(x.id)).sort((a, b) => a.periods - b.periods || a.id.localeCompare(b.id));
      for (const x of movable) {
        take(x);
        if (fits(t, c)) {
          if (tryPlace(x, depth - 1, seen, new Set([...ban, t.id]))) { put(c, t.id); return true; }
        }
        put(x, t.id);
      }
    }
    return false;
  };
  const stillPending: Component[] = [];
  for (const c of pending) { if (tryPlace(c, 3, new Set(), new Set())) repaired++; else stillPending.push(c); }

  // 4. deterministic local search
  let moves = 0;
  for (let pass = 0; pass < 200; pass++) {
    let improved = false;
    for (const c of comps) {
      if (!owner.has(c.id) || pinnedSet.has(c.id)) continue;
      const curId = owner.get(c.id)!, cur = tById.get(curId)!;
      take(c);
      const curCost = costOf(cur, c);
      let best = cur, bestCost = curCost;
      for (const t of eligibleFor(c)) { if (t.id === cur.id || !fits(t, c)) continue; const k = costOf(t, c); if (k < bestCost - 1e-6) { best = t; bestCost = k; } }
      put(c, best.id);
      if (best.id !== curId) { moves++; improved = true; }
    }
    if (!improved) break;
  }

  // 5. explain what could not be placed
  const unassigned: Unassigned[] = [];
  const explain = (c: Component): Unassigned => {
    const reasons: { code: string; message: string }[] = [];
    const pp = pinnedProblems.get(c.id);
    if (pp) reasons.push({ code: "PINNED_INVALID", message: pp });
    const all = teachers.filter((t) => elig.has(`${t.id}|${c.subjectId}`));
    const roleOk = all.filter((t) => { const e = elig.get(`${t.id}|${c.subjectId}`)!; return c.kind === "THEORY" ? e.canTheory : e.canPractical; });
    if (all.length === 0) reasons.push({ code: "NO_ELIGIBLE_TEACHER", message: "No teacher is marked eligible for this subject" });
    else if (roleOk.length === 0) reasons.push({ code: "NO_ELIGIBLE_TEACHER", message: `No teacher is eligible for ${c.kind.toLowerCase()} teaching of this subject` });
    else {
      const active = roleOk.filter((t) => t.active);
      if (active.length === 0) reasons.push({ code: "ALL_INACTIVE", message: "Every eligible teacher is inactive" });
      else {
        const roomy = active.filter((t) => load.get(t.id)! + c.periods <= capacityOf(t));
        if (roomy.length === 0) reasons.push({ code: "INSUFFICIENT_CAPACITY", message: `All ${active.length} eligible teacher(s) lack ${c.periods} free weekly period(s): ${active.map((t) => `${t.name} ${load.get(t.id)}/${capacityOf(t) === INF ? "∞" : capacityOf(t)}`).join(", ")}` });
        else reasons.push({ code: "CLASS_GROUP_LIMIT", message: `Eligible teachers with free periods are at their class-group limit: ${roomy.map((t) => t.name).join(", ")}` });
      }
    }
    return { componentId: c.id, reasons };
  };
  for (const c of [...stillPending, ...comps.filter((x) => pinnedProblems.has(x.id))].sort((a, b) => a.id.localeCompare(b.id))) unassigned.push(explain(c));

  const assignments: Assignment[] = [...owner.entries()].map(([componentId, facultyId]) => ({ componentId, facultyId, pinned: pinnedSet.has(componentId) })).sort((a, b) => a.componentId.localeCompare(b.componentId));
  const workload: Workload[] = teachers.map((t) => { const cap = capacityOf(t); const l = load.get(t.id)!; const ref = refOf(t); return { facultyId: t.id, name: t.name, periods: l, capacity: cap === INF ? null : cap, target: t.targetWeeklyPeriods, classGroups: groups.get(t.id)!.size, maxClassGroups: t.maxClassGroups, utilisation: ref ? Math.round((l / ref) * 1000) / 10 : null }; });
  const total = comps.length;
  return { assignments, unassigned, workload, stats: { components: total, assigned: assignments.length, coveragePct: total ? Math.round((assignments.length / total) * 1000) / 10 : 100, moves, repaired } };
}

/** Validate a hand-edited assignment set against the same hard rules (used for manual modification and for commit). */
export function validateAssignments(input: Omit<AllocationInput, "pinned" | "continuity">, assignments: { componentId: string; facultyId: string }[]): { valid: boolean; problems: { componentId?: string; facultyId?: string; code: string; message: string }[] } {
  const problems: { componentId?: string; facultyId?: string; code: string; message: string }[] = [];
  const tById = new Map(input.teachers.map((t) => [t.id, t]));
  const cById = new Map(input.components.map((c) => [c.id, c]));
  const elig = new Map(input.eligibility.map((e) => [`${e.facultyId}|${e.subjectId}`, e]));
  const seen = new Set<string>();
  const load = new Map<string, number>(); const grp = new Map<string, Set<string>>(input.teachers.map((t) => [t.id, new Set(t.baseGroups ?? [])]));
  for (const a of assignments) {
    const c = cById.get(a.componentId), t = tById.get(a.facultyId);
    if (!c) { problems.push({ componentId: a.componentId, code: "UNKNOWN_COMPONENT", message: "Unknown teaching requirement" }); continue; }
    if (!t) { problems.push({ componentId: a.componentId, facultyId: a.facultyId, code: "UNKNOWN_TEACHER", message: "Unknown teacher" }); continue; }
    if (seen.has(a.componentId)) problems.push({ componentId: a.componentId, code: "DUPLICATE", message: "A requirement can have only one teacher" });
    seen.add(a.componentId);
    const e = elig.get(`${t.id}|${c.subjectId}`);
    if (!t.active) problems.push({ componentId: c.id, facultyId: t.id, code: "INACTIVE", message: `${t.name} is inactive` });
    else if (!e || !(c.kind === "THEORY" ? e.canTheory : e.canPractical)) problems.push({ componentId: c.id, facultyId: t.id, code: "NOT_ELIGIBLE", message: `${t.name} is not eligible for ${c.kind.toLowerCase()} teaching of this subject` });
    load.set(t.id, (load.get(t.id) ?? 0) + c.periods);
    grp.get(t.id)!.add(c.classGroupId);
  }
  for (const [f, l] of load) {
    const t = tById.get(f)!; const cap = capacityOf(t);
    if (l > cap) problems.push({ facultyId: f, code: "OVER_CAPACITY", message: `${t.name} is assigned ${l} weekly periods but has capacity for ${cap}` });
    if (t.maxClassGroups !== null && grp.get(f)!.size > t.maxClassGroups) problems.push({ facultyId: f, code: "CLASS_GROUP_LIMIT", message: `${t.name} is assigned ${grp.get(f)!.size} class groups; the limit is ${t.maxClassGroups}` });
  }
  return { valid: problems.length === 0, problems };
}
