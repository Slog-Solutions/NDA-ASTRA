/**
 * Teaching timetable engine (pure, deterministic, offline).
 *
 * The timetable is a WEEKLY pattern: working days × teaching periods (breaks are not schedulable). Each session occupies
 * `periods` consecutive teaching periods inside one unbroken block, for one class, one teacher and (optionally) one room.
 *
 * HARD constraints (never violated, never hidden — unplaceable sessions are returned with reasons):
 *   class double-booking, teacher double-booking, room double-booking, teacher recurring unavailability,
 *   non-working days, break periods, room type and capacity, session length within one unbroken block, teacher daily limit.
 * SOFT preferences (cost): spread a subject over different days for a class, balance teaching across days (class and teacher),
 *   avoid gaps inside a class's day, slight preference for earlier periods.
 *
 * Search: most-constrained-first constructive placement with lowest-cost slot choice, then one-level ejection repair
 * (relocate a single unlocked blocker) for sessions that cannot be placed directly. Locked sessions are never moved.
 * Ties break on ids so identical input gives identical output; there is no randomness.
 */
export interface PeriodDef { number: number; isBreak: boolean }
export interface RoomDef { id: string; roomType: string; capacity: number; capabilities?: string[] }
export interface SessionReq { id: string; classGroupId: string; subjectId: string; facultyId: string; kind: "THEORY" | "PRACTICAL"; periods: number; roomType: string; classSize: number | null; requiredCapabilities?: string[] }
export interface Placed { id: string; day: number; start: number; roomId: string | null; locked: boolean }
export interface TimetableContext {
  days: number[];
  periods: PeriodDef[];
  rooms: RoomDef[];
  /** facultyId -> set of `${day}|${period}` the teacher cannot teach */
  unavailable: Map<string, Set<string>>;
  maxDaily: Map<string, number | null>;
}
export interface Unresolved { sessionId: string; reasons: { code: string; message: string; slots: number }[] }
export interface Conflict { code: string; message: string; sessionIds: string[] }
export interface GenerateResult { placed: Placed[]; unresolved: Unresolved[]; stats: { sessions: number; placed: number; coveragePct: number; ejections: number } }

const key = (d: number, p: number) => `${d}|${p}`;

/** Unbroken runs of schedulable periods, in order. */
export function blocksOf(periods: PeriodDef[]): number[][] {
  const sorted = [...periods].sort((a, b) => a.number - b.number);
  const blocks: number[][] = []; let cur: number[] = [];
  for (const p of sorted) { if (p.isBreak) { if (cur.length) blocks.push(cur); cur = []; } else cur.push(p.number); }
  if (cur.length) blocks.push(cur);
  return blocks;
}
/** Every legal start period for a session of length n (all n periods inside one block). */
export function startsFor(periods: PeriodDef[], n: number): number[] {
  const out: number[] = [];
  for (const b of blocksOf(periods)) for (let i = 0; i + n <= b.length; i++) { const run = b.slice(i, i + n); if (run.every((v, k) => k === 0 || v === run[k - 1]! + 1)) out.push(run[0]!); }
  return out;
}

class Grid {
  cls = new Map<string, string>(); fac = new Map<string, string>(); room = new Map<string, string>(); // `${owner}|${day}|${period}` -> sessionId
  at(m: Map<string, string>, o: string, d: number, p: number) { return m.get(`${o}|${d}|${p}`); }
  set(m: Map<string, string>, o: string, d: number, p: number, id: string) { m.set(`${o}|${d}|${p}`, id); }
  del(m: Map<string, string>, o: string, d: number, p: number) { m.delete(`${o}|${d}|${p}`); }
}

export function generate(reqs: SessionReq[], ctx: TimetableContext, locked: Placed[] = []): GenerateResult {
  const g = new Grid();
  const reqById = new Map(reqs.map((r) => [r.id, r]));
  const placed = new Map<string, Placed>();
  const roomsSorted = [...ctx.rooms].filter((r) => r).sort((a, b) => a.capacity - b.capacity || a.id.localeCompare(b.id));
  const days = [...ctx.days].sort((a, b) => a - b);

  const occupy = (r: SessionReq, p: Placed) => { for (let k = 0; k < r.periods; k++) { const per = p.start + k; g.set(g.cls, r.classGroupId, p.day, per, r.id); g.set(g.fac, r.facultyId, p.day, per, r.id); if (p.roomId) g.set(g.room, p.roomId, p.day, per, r.id); } placed.set(r.id, p); };
  const release = (r: SessionReq) => { const p = placed.get(r.id); if (!p) return; for (let k = 0; k < r.periods; k++) { const per = p.start + k; g.del(g.cls, r.classGroupId, p.day, per); g.del(g.fac, r.facultyId, p.day, per); if (p.roomId) g.del(g.room, p.roomId, p.day, per); } placed.delete(r.id); };
  for (const l of locked) { const r = reqById.get(l.id); if (r) occupy(r, { ...l, locked: true }); }

  const facDayLoad = (f: string, d: number) => { let n = 0; for (const p of ctx.periods) if (g.at(g.fac, f, d, p.number)) n++; return n; };
  const clsDayLoad = (c: string, d: number) => { let n = 0; for (const p of ctx.periods) if (g.at(g.cls, c, d, p.number)) n++; return n; };
  const subjSameDay = (r: SessionReq, d: number) => [...placed.values()].some((p) => { const o = reqById.get(p.id)!; return o.id !== r.id && o.classGroupId === r.classGroupId && o.subjectId === r.subjectId && p.day === d; });

  const roomFor = (r: SessionReq, d: number, s: number): string | null | "NONE" => {
    const reqCaps = r.requiredCapabilities ?? [];
    const fit = roomsSorted.filter(
      (rm) =>
        rm.roomType === r.roomType &&
        (r.classSize === null || rm.capacity >= r.classSize) &&
        (reqCaps.length === 0 || reqCaps.every((c) => (rm.capabilities ?? []).includes(c)))
    );
    if (roomsSorted.length === 0 && r.roomType === "") return null;
    for (const rm of fit) { let free = true; for (let k = 0; k < r.periods; k++) if (g.at(g.room, rm.id, d, s + k)) { free = false; break; } if (free) return rm.id; }
    return "NONE";
  };

  type Fail = "CLASS_BUSY" | "TEACHER_BUSY" | "TEACHER_UNAVAILABLE" | "NO_ROOM" | "DAILY_LIMIT";
  const check = (r: SessionReq, d: number, s: number, ignore?: Set<string>): { ok: true; room: string | null } | { ok: false; why: Fail; blockers: string[] } => {
    const blockers = new Set<string>(); let why: Fail | null = null;
    const un = ctx.unavailable.get(r.facultyId);
    for (let k = 0; k < r.periods; k++) {
      const per = s + k;
      if (un?.has(key(d, per))) why ??= "TEACHER_UNAVAILABLE";
      const c = g.at(g.cls, r.classGroupId, d, per); if (c && !ignore?.has(c)) { why ??= "CLASS_BUSY"; blockers.add(c); }
      const f = g.at(g.fac, r.facultyId, d, per); if (f && !ignore?.has(f)) { why ??= "TEACHER_BUSY"; blockers.add(f); }
    }
    if (why) return { ok: false, why, blockers: [...blockers] };
    const max = ctx.maxDaily.get(r.facultyId) ?? null;
    if (max !== null && facDayLoad(r.facultyId, d) + r.periods > max) return { ok: false, why: "DAILY_LIMIT", blockers: [] };
    const room = roomFor(r, d, s);
    if (room === "NONE") return { ok: false, why: "NO_ROOM", blockers: [] };
    return { ok: true, room };
  };
  const cost = (r: SessionReq, d: number, s: number): number => {
    let c = 0;
    if (subjSameDay(r, d)) c += 20;
    c += 3 * clsDayLoad(r.classGroupId, d) + 2 * facDayLoad(r.facultyId, d);
    // gaps inside the class's day
    const used = ctx.periods.filter((p) => !p.isBreak && g.at(g.cls, r.classGroupId, d, p.number)).map((p) => p.number);
    if (used.length) { const lo = Math.min(...used), hi = Math.max(...used); if (s > hi) c += 4 * Math.max(0, s - hi - 1); else if (s + r.periods - 1 < lo) c += 4 * Math.max(0, lo - (s + r.periods)); }
    return c + 0.1 * s;
  };

  const best = (r: SessionReq, exclude?: { d: number; s: number }): { d: number; s: number; room: string | null } | null => {
    let pick: { d: number; s: number; room: string | null; c: number } | null = null;
    for (const d of days) for (const s of startsFor(ctx.periods, r.periods)) {
      if (exclude && exclude.d === d && exclude.s === s) continue;
      const ck = check(r, d, s); if (!ck.ok) continue;
      const c = cost(r, d, s); if (!pick || c < pick.c - 1e-9) pick = { d, s, room: ck.room, c };
    }
    return pick ? { d: pick.d, s: pick.s, room: pick.room } : null;
  };

  const todo = reqs.filter((r) => !placed.has(r.id)).sort((a, b) => {
    const wa = reqs.filter((x) => x.facultyId === a.facultyId).reduce((n, x) => n + x.periods, 0), wb = reqs.filter((x) => x.facultyId === b.facultyId).reduce((n, x) => n + x.periods, 0);
    return b.periods - a.periods || (b.kind === "PRACTICAL" ? 1 : 0) - (a.kind === "PRACTICAL" ? 1 : 0) || wb - wa || a.id.localeCompare(b.id);
  });

  const unresolved: Unresolved[] = []; let ejections = 0;
  for (const r of todo) {
    const pick = best(r);
    if (pick) { occupy(r, { id: r.id, day: pick.d, start: pick.s, roomId: pick.room, locked: false }); continue; }
    // one-level ejection: move a single unlocked blocker elsewhere
    let done = false;
    outer: for (const d of days) for (const s of startsFor(ctx.periods, r.periods)) {
      const ck = check(r, d, s);
      if (ck.ok || ck.blockers.length !== 1) continue;
      const bl = placed.get(ck.blockers[0]!); if (!bl || bl.locked) continue;
      const br = reqById.get(bl.id)!;
      release(br);
      const mine = check(r, d, s);
      if (mine.ok) {
        occupy(r, { id: r.id, day: d, start: s, roomId: mine.room, locked: false });
        const alt = best(br);
        if (alt) { occupy(br, { id: br.id, day: alt.d, start: alt.s, roomId: alt.room, locked: false }); ejections++; done = true; break outer; }
        release(r);
      }
      occupy(br, bl);
    }
    if (done) continue;
    // explain: why does every legal slot fail?
    const tally = new Map<string, number>(); let slots = 0;
    const starts = startsFor(ctx.periods, r.periods);
    for (const d of days) for (const s of starts) { slots++; const ck = check(r, d, s); if (!ck.ok) tally.set(ck.why, (tally.get(ck.why) ?? 0) + 1); }
    const capSuffix = r.requiredCapabilities?.length ? ` matching capability [${r.requiredCapabilities.join(", ")}]` : "";
    const msg: Record<string, string> = { CLASS_BUSY: "the class already has a session", TEACHER_BUSY: "the teacher is already teaching", TEACHER_UNAVAILABLE: "the teacher is unavailable", NO_ROOM: `no free ${r.roomType.toLowerCase()}${capSuffix} of sufficient capacity`, DAILY_LIMIT: "the teacher's daily limit would be exceeded" };
    const reasons = [...tally.entries()].sort((a, b) => b[1] - a[1]).map(([code, n]) => ({ code, message: `${n} of ${slots} slots blocked: ${msg[code]}`, slots: n }));
    if (starts.length === 0) reasons.unshift({ code: "NO_BLOCK_OF_LENGTH", message: `No unbroken run of ${r.periods} teaching periods exists (breaks split the day)`, slots: 0 });
    unresolved.push({ sessionId: r.id, reasons });
  }

  const out = [...placed.values()].sort((a, b) => a.id.localeCompare(b.id));
  return { placed: out, unresolved, stats: { sessions: reqs.length, placed: out.length, coveragePct: reqs.length ? Math.round((out.length / reqs.length) * 1000) / 10 : 100, ejections } };
}

/** Independent validation of ANY set of placements (generator output, hand edits, imports). Hard-constraint violations are all reported. */
export function validate(reqs: SessionReq[], placements: Placed[], ctx: TimetableContext): Conflict[] {
  const conflicts: Conflict[] = [];
  const reqById = new Map(reqs.map((r) => [r.id, r]));
  const roomById = new Map(ctx.rooms.map((r) => [r.id, r]));
  const periodByNo = new Map(ctx.periods.map((p) => [p.number, p]));
  const blocks = blocksOf(ctx.periods);
  const occ = { cls: new Map<string, string[]>(), fac: new Map<string, string[]>(), room: new Map<string, string[]>() };
  const add = (m: Map<string, string[]>, k: string, id: string) => { const a = m.get(k) ?? []; a.push(id); m.set(k, a); };
  const dayLoad = new Map<string, number>();
  for (const p of placements) {
    const r = reqById.get(p.id);
    if (!r) { conflicts.push({ code: "UNKNOWN_SESSION", message: "Session is not part of the teaching requirements", sessionIds: [p.id] }); continue; }
    if (!ctx.days.includes(p.day)) conflicts.push({ code: "NON_WORKING_DAY", message: `${r.id}: day ${p.day} is not a working day`, sessionIds: [p.id] });
    const inBlock = blocks.some((b) => { const i = b.indexOf(p.start); return i >= 0 && i + r.periods <= b.length; });
    if (!inBlock) conflicts.push({ code: "BREAK_OR_LENGTH", message: `${r.id}: ${r.periods} period(s) from period ${p.start} cross a break or fall outside the teaching day`, sessionIds: [p.id] });
    for (let k = 0; k < r.periods; k++) {
      const per = p.start + k;
      if (periodByNo.get(per)?.isBreak) conflicts.push({ code: "DURING_BREAK", message: `${r.id}: period ${per} is a break`, sessionIds: [p.id] });
      add(occ.cls, `${r.classGroupId}|${p.day}|${per}`, p.id); add(occ.fac, `${r.facultyId}|${p.day}|${per}`, p.id);
      if (p.roomId) add(occ.room, `${p.roomId}|${p.day}|${per}`, p.id);
      if (ctx.unavailable.get(r.facultyId)?.has(key(p.day, per))) conflicts.push({ code: "TEACHER_UNAVAILABLE", message: `${r.id}: teacher is unavailable on day ${p.day} period ${per}`, sessionIds: [p.id] });
    }
    dayLoad.set(`${r.facultyId}|${p.day}`, (dayLoad.get(`${r.facultyId}|${p.day}`) ?? 0) + r.periods);
    if (p.roomId) {
      const rm = roomById.get(p.roomId);
      if (!rm) conflicts.push({ code: "UNKNOWN_ROOM", message: `${r.id}: unknown room`, sessionIds: [p.id] });
      else {
        if (rm.roomType !== r.roomType) conflicts.push({ code: "ROOM_TYPE", message: `${r.id}: needs a ${r.roomType.toLowerCase()} but ${rm.id} is a ${rm.roomType.toLowerCase()}`, sessionIds: [p.id] });
        if (r.classSize !== null && rm.capacity < r.classSize) conflicts.push({ code: "ROOM_CAPACITY", message: `${r.id}: ${r.classSize} cadets exceed room capacity ${rm.capacity}`, sessionIds: [p.id] });
        const missingCaps = (r.requiredCapabilities ?? []).filter((c) => !(rm.capabilities ?? []).includes(c));
        if (missingCaps.length) conflicts.push({ code: "ROOM_CAPABILITY", message: `${r.id}: room ${rm.id} lacks required laboratory capability [${missingCaps.join(", ")}]`, sessionIds: [p.id] });
      }
    }
  }
  for (const [label, m, code] of [["Class", occ.cls, "CLASS_DOUBLE_BOOKED"], ["Teacher", occ.fac, "TEACHER_DOUBLE_BOOKED"], ["Room", occ.room, "ROOM_DOUBLE_BOOKED"]] as const)
    for (const [k, ids] of m) if (new Set(ids).size > 1) conflicts.push({ code, message: `${label} ${k.split("|")[0]} has ${new Set(ids).size} sessions on day ${k.split("|")[1]} period ${k.split("|")[2]}`, sessionIds: [...new Set(ids)] });
  for (const [k, n] of dayLoad) { const [f, d] = k.split("|"); const max = ctx.maxDaily.get(f!) ?? null; if (max !== null && n > max) conflicts.push({ code: "DAILY_LIMIT", message: `Teacher ${f} has ${n} periods on day ${d}; the daily limit is ${max}`, sessionIds: placements.filter((p) => reqById.get(p.id)?.facultyId === f && String(p.day) === d).map((p) => p.id) }); }
  // de-duplicate identical messages
  const seen = new Set<string>();
  return conflicts.filter((c) => { const k = `${c.code}|${c.message}`; if (seen.has(k)) return false; seen.add(k); return true; });
}
