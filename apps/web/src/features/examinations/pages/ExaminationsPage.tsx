import React, { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Calendar, Layers, ClipboardList, CheckSquare, Scale, BookOpen, SlidersHorizontal } from "lucide-react";
import { NdaPageShell, NdaHero, NdaKpiRow } from "../../../components/NdaPageShell";
import { NdaTabs } from "../../../components/NdaUi";
import { MasterCrudView, type MasterSpec } from "../../academics/components/views/MasterCrudView";
import { ScheduleView } from "../components/ScheduleView";
import { AssessmentWeightageView, ExamStatusView, SubjectMaxMarksView } from "../components/AssessmentViews";
import { invalidateExams, loadExamSnapshot } from "../services/examination.service";
import { errorMessage } from "../../../lib/api";
import { useAuth } from "../../../context/AuthContext";
import type { ExamSnapshot, ExamTabType } from "../types/examination.types";

type Key = "types" | "schedules" | "assessments" | "max-marks" | "status";
const TABS: { id: Key; label: string; crumb: string; icon: React.ElementType }[] = [
  { id: "types", label: "Exam Types", crumb: "Exam Types", icon: Layers },
  { id: "schedules", label: "Exam Schedule", crumb: "Exam Schedule", icon: Calendar },
  { id: "assessments", label: "Assessment & Weightage", crumb: "Assessment & Weightage", icon: Scale },
  { id: "max-marks", label: "Subject Max Marks", crumb: "Subject Max Marks", icon: BookOpen },
  { id: "status", label: "Exam Status & Control", crumb: "Exam Status & Control", icon: SlidersHorizontal },
];
const ALIAS: Record<string, Key> = { schedule: "schedules", weightage: "assessments" };

const mono = "font-mono font-semibold text-[#7A1526] whitespace-nowrap";
const TYPES_SPEC: MasterSpec = {
  path: "examination-types", title: "Exam Types Management", subtitle: "Configure the examination categories used across academic programmes. Types are deactivated, never deleted, because assessments refer to them.",
  noun: "exam types", singular: "Exam Type", icon: null, hasActive: true, lookups: [],
  cols: [
    { header: "Code", cell: (r) => <span className={mono}>{r.code}</span> },
    { header: "Exam type name", cell: (r) => <span className="font-semibold">{r.name}</span> },
  ],
  fields: [
    { key: "code", label: "Code", type: "text", required: true, upper: true },
    { key: "name", label: "Exam type name", type: "text", required: true },
  ],
};

export const ExaminationsPage: React.FC<{ initialTab?: ExamTabType }> = ({ initialTab = "schedule" }) => {
  const { tab } = useParams<{ tab?: string }>();
  const navigate = useNavigate();
  const raw = tab ?? initialTab;
  const active: Key = (TABS.some((t) => t.id === raw) ? raw : ALIAS[raw] ?? "schedules") as Key;
  const { permissions } = useAuth();
  const can = (p: string) => permissions.includes(p);

  const [snap, setSnap] = useState<ExamSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true);
    try { setSnap(await loadExamSnapshot()); setError(null); }
    catch (e) { setSnap(null); setError(errorMessage(e, "Could not load examination data")); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const changed = useCallback(() => { invalidateExams(); void load(); }, [load]);
  const retry = changed;

  const published = snap?.schedules.filter((s) => s.published).length ?? 0;
  const open = snap?.assessments.filter((a) => a.status === "OPEN").length ?? 0;
  const closed = snap?.assessments.filter((a) => a.status === "CLOSED" || a.status === "LOCKED").length ?? 0;
  const view = { snap, loading, error, onRetry: retry, onChanged: changed, canManage: can("examination.manage"), canSchedule: can("examination.schedule") };

  return (
    <NdaPageShell crumbs={["Examinations", TABS.find((t) => t.id === active)!.crumb]}>
      <NdaHero icon={<Calendar />} title="Examination Management" subtitle="Configure examinations, set assessment structures, schedule exams and monitor execution." />
      <NdaKpiRow loading={loading && !snap} error={snap ? null : error} onRetry={retry} cards={[
        { title: "Exam Types", value: snap?.examTypes.length, sub: `${snap?.examTypes.filter((t) => t.active).length ?? 0} active`, icon: <Layers strokeWidth={1.8} />, iconBg: "bg-[#7A1526]", tint: "bg-white" },
        { title: "Scheduled Exams", value: snap?.schedules.length, sub: `${published} published, ${(snap?.schedules.length ?? 0) - published} draft`, icon: <Calendar strokeWidth={1.8} />, iconBg: "bg-[#1E4E8C]", tint: "bg-[#F6F9FE]" },
        { title: "Assessments Open", value: open, sub: "Marks entry open now", icon: <ClipboardList strokeWidth={1.8} />, iconBg: "bg-[#B87A28]", tint: "bg-[#FFFAF0]" },
        { title: "Assessments Closed", value: closed, sub: `Entry closed or locked (of ${snap?.assessments.length ?? 0})`, icon: <CheckSquare strokeWidth={1.8} />, iconBg: "bg-[#237844]", tint: "bg-[#F5FBF7]" },
      ]} />
      <NdaTabs label="Examination management sections" tabs={TABS} active={active} onSelect={(k) => navigate(`/examinations/${k}`)} />

      {active === "types" && <MasterCrudView spec={TYPES_SPEC} canManage={can("examination.manage")} onChanged={changed} />}
      {active === "schedules" && <ScheduleView {...view} />}
      {active === "assessments" && <AssessmentWeightageView {...view} />}
      {active === "max-marks" && <SubjectMaxMarksView {...view} />}
      {active === "status" && <ExamStatusView {...view} />}
    </NdaPageShell>
  );
};

export default ExaminationsPage;
