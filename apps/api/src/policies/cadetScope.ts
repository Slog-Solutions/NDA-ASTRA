import type { Prisma } from "@prisma/client";
import { prisma } from "../db.js";
import { forbidden, notFound } from "../http.js";
import type { AuthContext } from "../types.js";

/** Holding any of these means the user administers cadets/marks and is not class-scoped. */
const ADMINISTRATIVE = ["marks.read_all", "cadet.update", "class.allocate", "cadet.create"];

/**
 * Record-level scope for cadets.
 *  - returns `null` → unrestricted (administrators, senior officials, monitoring roles without a faculty record)
 *  - otherwise a Prisma filter limiting to cadets currently allocated to a class the faculty member
 *    is actively assigned to (as subject instructor or class instructor/OIC).
 * A faculty member with no active assignment therefore sees NO cadets.
 */
export async function cadetScopeWhere(auth: AuthContext): Promise<Prisma.CadetWhereInput | null> {
  if (ADMINISTRATIVE.some((p) => auth.permissions.has(p)) || !auth.facultyId) return null;
  const [subj, cls] = await Promise.all([
    prisma.facultySubjectAssignment.findMany({ where: { facultyId: auth.facultyId, endedAt: null }, select: { classGroupId: true } }),
    prisma.facultyClassAssignment.findMany({ where: { facultyId: auth.facultyId, endedAt: null }, select: { classGroupId: true } }),
  ]);
  const ids = [...new Set([...subj, ...cls].map((x) => x.classGroupId))];
  return { allocations: { some: { toDate: null, classGroupId: { in: ids } } } };
}

/** 404 (not 403) when out of scope, so existence of other cadets is not disclosed. */
export async function assertCadetInScope(auth: AuthContext, cadetId: string) {
  const scope = await cadetScopeWhere(auth);
  if (!scope) return;
  const n = await prisma.cadet.count({ where: { id: cadetId, ...scope } });
  if (n === 0) throw notFound("Cadet not found");
}

/**
 * A result run belongs to one class. Class-scoped users (instructors) may read reports/documents derived from a run
 * only for a class they are actively assigned to; for any other class the run is reported as not found.
 */
export async function assertRunInScope(auth: AuthContext, run: { classGroupId: string | null }) {
  if (ADMINISTRATIVE.some((p) => auth.permissions.has(p)) || !auth.facultyId) return;
  const [subj, cls] = await Promise.all([
    prisma.facultySubjectAssignment.findMany({ where: { facultyId: auth.facultyId, endedAt: null }, select: { classGroupId: true } }),
    prisma.facultyClassAssignment.findMany({ where: { facultyId: auth.facultyId, endedAt: null }, select: { classGroupId: true } }),
  ]);
  const ids = new Set([...subj, ...cls].map((x) => x.classGroupId));
  if (!run.classGroupId || !ids.has(run.classGroupId)) throw notFound("Result run not found");
}

export { forbidden };
