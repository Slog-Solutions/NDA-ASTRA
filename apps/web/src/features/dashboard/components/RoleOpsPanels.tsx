import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest, errorMessage } from "../../../lib/api";
import { useAuth } from "../../../context/AuthContext";

/** Role workspaces. Every figure is a database aggregate returned by the backend; failures are shown, never replaced by zeros. */

type Tile = { label: string; value: string | number; hint?: string; to?: string; tone?: "ok" | "warn" | "neutral" };

const TONE: Record<NonNullable<Tile["tone"]>, string> = {
  ok: "text-emerald-700 dark:text-emerald-400",
  warn: "text-[#9A5B00] dark:text-[#E8B04B]",
  neutral: "text-[#231A17] dark:text-[#FAF5EE]",
};

const TileCard: React.FC<Tile> = ({ label, value, hint, to, tone = "neutral" }) => {
  const body = (
    <div className="rounded-2xl bg-white dark:bg-[#231A18] border border-[#E8DFD5] dark:border-[#382C27] p-4 h-full hover:border-[#C5A059] transition-colors">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-[#7A6E65] dark:text-[#A3988E] truncate">{label}</div>
      <div className={`text-2xl font-bold leading-tight my-1 ${TONE[tone]}`}>{value}</div>
      {hint && <div className="text-[11.5px] text-[#7A6E65] dark:text-[#A3988E]">{hint}</div>}
    </div>
  );
  return to ? <Link to={to} className="block focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059] rounded-2xl">{body}</Link> : body;
};

function usePanel<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    apiRequest<T>(path).then((d) => live && setData(d), (e) => live && setError(errorMessage(e)));
    return () => { live = false; };
  }, [path]);
  return { data, error };
}

const Frame: React.FC<{ title: string; subtitle: string; error: string | null; loading: boolean; tiles: Tile[]; actions: { label: string; to: string }[] }> = ({ title, subtitle, error, loading, tiles, actions }) => (
  <section className="mb-6" aria-label={title}>
    <div className="flex flex-wrap items-end justify-between gap-3 mb-3">
      <div>
        <h2 className="text-base font-serif font-bold text-[#2A1810] dark:text-[#F5EDE1]">{title}</h2>
        <p className="text-xs text-[#7A6E65] dark:text-[#A3988E]">{subtitle}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {actions.map((a) => (
          <Link key={a.to} to={a.to} className="px-3 py-1.5 rounded-lg border border-[#C5A059]/60 text-xs font-semibold text-[#761C2C] dark:text-[#E8C27A] hover:bg-[#FAF1DD] dark:hover:bg-[#2D211D]">{a.label}</Link>
        ))}
      </div>
    </div>
    {error ? (
      <div role="alert" className="rounded-xl border border-red-300 bg-red-50 dark:bg-[#2A1514] dark:border-red-900 p-3 text-xs text-red-700 dark:text-red-300">Unable to load this workspace: {error}</div>
    ) : loading ? (
      <div className="text-xs text-[#7A6E65]">Loading…</div>
    ) : (
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">{tiles.map((t) => <TileCard key={t.label} {...t} />)}</div>
    )}
  </section>
);

interface AcademicOps {
  cadets: { total: number; active: number; unallocated: number };
  classes: { active: number; occupancy: { id: string; code: string; name: string; cadets: number }[] };
  faculty: { active: number; withoutSubjectAssignment: number };
  subjects: { active: number; withoutCurriculum: number };
  curricula: { drafts: number };
  allotment: { rulesByStatus: Record<string, number>; lastRun: { state: string; createdAt: string } | null };
}

export const AcademicOpsPanel: React.FC = () => {
  const { data, error } = usePanel<AcademicOps>("/api/v1/dashboard/academic-ops");
  const d = data;
  const tiles: Tile[] = d ? [
    { label: "Active cadets", value: d.cadets.active, hint: `${d.cadets.total} registered`, to: "/cadets" },
    { label: "Unallocated cadets", value: d.cadets.unallocated, hint: "active, no class", to: "/cadets?tab=classes", tone: d.cadets.unallocated ? "warn" : "ok" },
    { label: "Active classes", value: d.classes.active, hint: "see occupancy below", to: "/academics/classes" },
    { label: "Active faculty", value: d.faculty.active, hint: `${d.faculty.withoutSubjectAssignment} without a subject assignment`, to: "/faculty", tone: d.faculty.withoutSubjectAssignment ? "warn" : "neutral" },
    { label: "Subjects", value: d.subjects.active, hint: `${d.subjects.withoutCurriculum} not in any curriculum`, to: "/academics/subjects", tone: d.subjects.withoutCurriculum ? "warn" : "neutral" },
    { label: "Allotment rules", value: Object.entries(d.allotment.rulesByStatus).map(([k, v]) => `${v} ${k.toLowerCase()}`).join(" · ") || "none", hint: d.curricula.drafts ? `${d.curricula.drafts} draft curriculum version(s)` : "no draft curricula", to: "/academics/class-allotment-rules" },
  ] : [];
  return (
    <>
      <Frame title="Academic operations" subtitle="Registration, class allocation, faculty and curriculum readiness" error={error} loading={!d && !error} tiles={tiles}
        actions={[{ label: "Register cadet", to: "/cadets?action=new" }, { label: "Class allotment", to: "/academics/class-allotment-rules" }, { label: "Curriculum", to: "/academics/curriculum" }]} />
      {d && d.classes.occupancy.length > 0 && (
        <div className="mb-6 rounded-2xl bg-white dark:bg-[#231A18] border border-[#E8DFD5] dark:border-[#382C27] p-4">
          <h3 className="text-sm font-serif font-bold mb-2">Class occupancy</h3>
          <ul className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-x-6 gap-y-1 text-xs">
            {d.classes.occupancy.map((c) => (
              <li key={c.id} className="flex justify-between border-b border-[#EFE5D4] dark:border-[#382C27] py-1"><span className="font-mono">{c.code}</span><span>{c.cadets} cadet{c.cadets === 1 ? "" : "s"}</span></li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
};

interface ResultOps {
  assessments: { total: number; byStatus: Record<string, number>; fullySubmitted: number; pending: number };
  marks: { expectedEntries: number; draft: number; submitted: number; missing: number };
  activeLocks: number;
  compilation: { byState: Record<string, number>; openModeration: number };
  withheldResults: number;
  accessKeys: { active: number; redeemed: number; revoked: number; expired: number };
  policies: Record<string, number>;
}

export const ResultOpsPanel: React.FC = () => {
  const { data: d, error } = usePanel<ResultOps>("/api/v1/dashboard/result-ops");
  const confirmed = d?.policies.CONFIRMED ?? 0;
  const runs = d ? Object.values(d.compilation.byState).reduce((a, b) => a + b, 0) : 0;
  const tiles: Tile[] = d ? [
    { label: "Assessments", value: d.assessments.total, hint: Object.entries(d.assessments.byStatus).map(([k, v]) => `${v} ${k.toLowerCase()}`).join(" · ") || "none configured", to: "/examinations/assessments" },
    { label: "Fully submitted", value: `${d.assessments.fullySubmitted}/${d.assessments.total}`, hint: `${d.assessments.pending} pending`, to: "/marks/submissions", tone: d.assessments.pending ? "warn" : "ok" },
    { label: "Missing entries", value: d.marks.missing, hint: `${d.marks.draft} draft · ${d.marks.submitted} submitted`, to: "/marks/submissions", tone: d.marks.missing ? "warn" : "ok" },
    { label: "Active locks", value: d.activeLocks, to: "/marks/locks" },
    { label: "Grading policies", value: confirmed ? `${confirmed} confirmed` : "none confirmed", hint: Object.entries(d.policies).map(([k, v]) => `${v} ${k.toLowerCase()}`).join(" · ") || "none configured", to: "/results/policies", tone: confirmed ? "ok" : "warn" },
    { label: "Result runs", value: runs, hint: `${d.compilation.openModeration} moderation open · ${d.withheldResults} withheld`, to: "/results/history" },
  ] : [];
  return (
    <Frame title="Examination & result processing" subtitle="Assessments, marks completeness, locks, grading and compilation status" error={error} loading={!d && !error} tiles={tiles}
      actions={[{ label: "Marks entry", to: "/marks/entry" }, { label: "Compile results", to: "/results/compile" }, { label: "Grading policies", to: "/results/policies" }]} />
  );
};

/** Chooses the workspaces from the signed-in user's PERMISSIONS (not role names), so delegated or custom roles behave correctly. */
export const RoleWorkspaces: React.FC<{ only?: "academic" | "results" }> = ({ only }) => {
  const { permissions } = useAuth();
  const has = (p: string) => permissions.includes(p);
  const academic = only !== "results" && (has("academic.manage") || has("class.allocate"));
  const result = only !== "academic" && has("marks.read_all") && (has("results.compile") || has("examination.manage"));
  if (!academic && !result) return null;
  return <>{academic && <AcademicOpsPanel />}{result && <ResultOpsPanel />}</>;
};
