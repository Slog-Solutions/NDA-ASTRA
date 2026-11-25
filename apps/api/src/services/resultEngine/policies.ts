import { validateBands, validateRelativeEnvelope, type AbsenceTreatment, type GradingPolicy, type RoundingMode } from "@nda/academic-domain";
import { prisma, type Tx } from "../../db.js";
import { notFound } from "../../http.js";

type Db = Tx | typeof prisma;

/** A policy version as stored, plus the engine-facing GradingPolicy. */
export interface LoadedPolicy { row: Awaited<ReturnType<typeof fetchRow>>; policy: GradingPolicy }

const fetchRow = (db: Db, id: string) => db.policyVersion.findUnique({ where: { id }, include: { policy: true, bands: true } });

/** Shape check for the NDA-supplied absence-treatment mapping stored in `config.absenceTreatments`. */
export function parseAbsenceTreatments(raw: unknown): Record<string, AbsenceTreatment> | null {
  if (!raw || typeof raw !== "object") return null;
  const out: Record<string, AbsenceTreatment> = {};
  for (const [code, v] of Object.entries(raw as Record<string, any>)) {
    if (v?.action === "EXCLUDE") out[code] = { action: "EXCLUDE" };
    else if (v?.action === "AWARD_PERCENT" && typeof v.percent === "number" && v.percent >= 0 && v.percent <= 100) out[code] = { action: "AWARD_PERCENT", percent: v.percent };
  }
  return out;
}

export function toGradingPolicy(row: NonNullable<Awaited<ReturnType<typeof fetchRow>>>): GradingPolicy {
  const cfg = (row.config && typeof row.config === "object" ? row.config : {}) as Record<string, unknown>;
  return {
    id: row.id, version: row.version, name: row.policy.name, status: row.status, mode: row.mode === "RELATIVE" ? "RELATIVE" : "ABSOLUTE",
    rounding: { decimals: row.roundingDecimals, mode: row.roundingMode as RoundingMode },
    bands: row.bands.map((b) => ({ grade: b.grade, minPercent: Number(b.minPercent), maxPercent: b.maxPercent === null ? null : Number(b.maxPercent), gradePoint: Number(b.gradePoint), isPass: b.isPass })),
    relative: (cfg.relative as Record<string, unknown> | undefined) ?? null,
    absenceTreatments: parseAbsenceTreatments(cfg.absenceTreatments),
  };
}

/** GradingPolicyService (database side). */
export async function loadPolicy(db: Db, id: string): Promise<LoadedPolicy> {
  const row = await fetchRow(db, id);
  if (!row) throw notFound("Policy version not found");
  return { row, policy: toGradingPolicy(row) };
}

export interface PolicyChoice { policyVersionId: string | null; source: "ASSESSMENT" | "ASSIGNMENT" | "DEFAULT" | "NONE"; conflict?: string[] }

/**
 * Which policy governs a subject? Precedence: explicit policy on its assessments → most specific active assignment
 * (subject+stream+semester > subject > stream+semester > stream > semester) effective now → the run's default → none.
 */
export async function resolveSubjectPolicies(
  db: Db,
  subjects: { subjectId: string; assessmentPolicyIds: (string | null)[] }[],
  scope: { streamId: string | null; semesterId: string },
  defaultPolicyVersionId: string | null,
  now = new Date(),
): Promise<Map<string, PolicyChoice>> {
  const assignments = await db.gradingPolicyAssignment.findMany({
    where: {
      active: true, effectiveFrom: { lte: now }, OR: [{ effectiveTo: null }, { effectiveTo: { gt: now } }],
      AND: [
        { OR: [{ subjectId: null }, { subjectId: { in: subjects.map((s) => s.subjectId) } }] },
        { OR: [{ streamId: null }, { streamId: scope.streamId }] },
        { OR: [{ semesterId: null }, { semesterId: scope.semesterId }] },
      ],
      policyVersion: { status: { not: "RETIRED" } },
    },
  });
  const out = new Map<string, PolicyChoice>();
  for (const s of subjects) {
    const explicit = [...new Set(s.assessmentPolicyIds.filter((x): x is string => !!x))];
    if (explicit.length > 1) { out.set(s.subjectId, { policyVersionId: null, source: "ASSESSMENT", conflict: explicit }); continue; }
    if (explicit.length === 1) { out.set(s.subjectId, { policyVersionId: explicit[0]!, source: "ASSESSMENT" }); continue; }
    const cands = assignments
      .filter((a) => (a.subjectId === null || a.subjectId === s.subjectId) && (a.streamId === null || a.streamId === scope.streamId) && (a.semesterId === null || a.semesterId === scope.semesterId))
      .sort((x, y) => specificity(y) - specificity(x) || y.effectiveFrom.getTime() - x.effectiveFrom.getTime());
    if (cands[0]) { out.set(s.subjectId, { policyVersionId: cands[0].policyVersionId, source: "ASSIGNMENT" }); continue; }
    out.set(s.subjectId, defaultPolicyVersionId ? { policyVersionId: defaultPolicyVersionId, source: "DEFAULT" } : { policyVersionId: null, source: "NONE" });
  }
  return out;
}
const specificity = (a: { subjectId: string | null; streamId: string | null; semesterId: string | null }) => (a.subjectId ? 4 : 0) + (a.streamId ? 2 : 0) + (a.semesterId ? 1 : 0);

/** Structural validation of a policy definition (bands, relative envelope, absence mapping). Pure of NDA judgement. */
export function validatePolicyDefinition(def: {
  mode: "ABSOLUTE" | "RELATIVE"; roundingDecimals: number;
  bands: { grade: string; minPercent: number; maxPercent?: number | null; gradePoint: number; isPass: boolean }[];
  config?: Record<string, unknown> | null;
}) {
  const b = validateBands(def.bands, def.roundingDecimals);
  const errors = [...b.errors.map((e) => ({ ...e, area: "bands" }))];
  const warnings = [...b.warnings.map((e) => ({ ...e, area: "bands" }))];
  if (def.mode === "RELATIVE") for (const p of validateRelativeEnvelope((def.config?.relative as Record<string, unknown>) ?? null)) errors.push({ code: "RELATIVE_CONFIG", message: p, area: "relative" } as never);
  if (def.config?.absenceTreatments !== undefined) {
    const raw = def.config.absenceTreatments as Record<string, unknown>;
    const parsed = parseAbsenceTreatments(raw) ?? {};
    for (const code of Object.keys(raw ?? {})) if (!(code in parsed)) errors.push({ code: "ABSENCE_TREATMENT_INVALID", message: `Treatment "${code}" must be {action:"EXCLUDE"} or {action:"AWARD_PERCENT", percent:0-100}`, area: "absence" } as never);
  }
  return { errors, warnings, valid: errors.length === 0 };
}
