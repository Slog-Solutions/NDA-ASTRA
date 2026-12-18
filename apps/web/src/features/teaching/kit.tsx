import React, { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Users2, CalendarRange, IdCard, GraduationCap, Gauge, CalendarClock, ClipboardList, Wand2, History, LayoutDashboard, CalendarDays, Clock, DoorOpen, Cog, PencilRuler, Send, AlertTriangle } from "lucide-react";
import { NdaPageShell, NdaHero, ModuleNavigation, type ModuleTabItem } from "../../components/NdaPageShell";
import { apiRequest, errorMessage } from "../../lib/api";

export const api = <T,>(url: string, method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE" = "GET", body?: unknown) =>
  apiRequest<T>(url, { method, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
export { errorMessage };

export interface Semester { id: string; label: string; number: number; startDate: string | null; endDate: string | null; academicYear: { label: string; isCurrent: boolean } }
export interface Period { id?: string; number: number; label: string; startTime: string; endTime: string; isBreak: boolean }
export interface Room { id: string; code: string; name: string; roomType: string; capacity: number; active: boolean }
export interface Config { workingDays: number[] | null; dayNames: string[]; periods: Period[]; rooms: Room[]; holidays: { id: string; date: string; name: string }[]; extraWorkingDays: { date: string; name: string; follows: number }[]; semesters: Semester[] }
export interface FacultyRow { id: string; fullName: string; employeeNo: string | null; rank: string | null; specialization: string | null; active: boolean; departments: { department: { code: string; name?: string } }[] }
export interface SubjectRow { id: string; code: string; name: string; active: boolean }

export const btn = "h-9 inline-flex items-center justify-center gap-1.5 px-3 rounded-lg text-[13px] font-semibold disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059]";
export const primary = `${btn} bg-[#7A1526] text-white hover:bg-[#8A1A2E] shadow-[0_2px_6px_rgba(122,21,38,0.3)]`;
export const ghost = `${btn} border border-[#D5C6B5] bg-white text-[#3D2C28] hover:bg-[#FCF9F5] hover:border-[#C5A059]`;
export const input = "h-9 rounded-lg bg-white border border-[#D5C6B5] px-2.5 text-[13px] text-[#231A17] focus:outline-none focus:border-[#7A1526] focus:ring-2 focus:ring-[#C5A059]/40 disabled:opacity-60";
export const card = "bg-white rounded-xl border border-[#E8DDCE] shadow-[0_2px_8px_rgba(61,13,25,0.05)]";
export const th = "text-left text-[11.5px] font-bold uppercase tracking-wide text-[#6B5B51] px-3 py-2 bg-[#FAF6EE] border-b border-[#E8DDCE] whitespace-nowrap";
export const td = "px-3 py-2 text-[13px] border-b border-[#F0E6D8] align-middle";

type NavTab = ModuleTabItem<string> & { end?: boolean };
const PLANNING_TABS: NavTab[] = [
  { id: "/faculty", label: "Faculty Registry", icon: IdCard, end: true },
  { id: "/teaching/eligibility", label: "Eligibility", icon: GraduationCap },
  { id: "/teaching/workload", label: "Workload", icon: Gauge },
  { id: "/teaching/availability", label: "Availability", icon: CalendarClock },
  { id: "/teaching/requirements", label: "Teaching Requirements", icon: ClipboardList },
  { id: "/teaching/allocation", label: "Automatic Allocation", icon: Wand2 },
  { id: "/teaching/history", label: "Allocation History", icon: History },
];
const TIMETABLE_TABS: NavTab[] = [
  { id: "/timetable", label: "Overview", icon: LayoutDashboard, end: true },
  { id: "/timetable/calendar", label: "Academic Calendar", icon: CalendarDays },
  { id: "/timetable/periods", label: "Teaching Periods", icon: Clock },
  { id: "/timetable/rooms", label: "Rooms & Laboratories", icon: DoorOpen },
  { id: "/timetable/generate", label: "Generate Timetable", icon: Cog },
  { id: "/timetable/editor", label: "Timetable Editor", icon: PencilRuler },
  { id: "/timetable/published", label: "Published Timetables", icon: Send },
  { id: "/timetable/history", label: "History & Conflicts", icon: AlertTriangle },
];

const SEM_KEY = "nda_teaching_semester";
/** The semester choice is remembered across every teaching page so filters are never re-applied. */
export function useConfig() {
  const [config, setConfig] = useState<Config | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [semesterId, setSem] = useState<string>(() => localStorage.getItem(SEM_KEY) ?? "");
  const reload = useCallback(async () => {
    try {
      const c = await api<Config>("/api/v1/timetable/config");
      setConfig(c); setError(null);
      setSem((cur) => { const ok = c.semesters.some((s) => s.id === cur); const next = ok ? cur : (c.semesters.find((s) => s.academicYear.isCurrent) ?? c.semesters[0])?.id ?? ""; if (next) localStorage.setItem(SEM_KEY, next); return next; });
    } catch (e) { setError(errorMessage(e)); }
  }, []);
  useEffect(() => { void reload(); }, [reload]);
  const setSemesterId = (id: string) => { localStorage.setItem(SEM_KEY, id); setSem(id); };
  return { config, error, semesterId, setSemesterId, reload, semester: config?.semesters.find((s) => s.id === semesterId) ?? null };
}

export const Notice: React.FC<{ kind: "ok" | "err" | "warn" | "info"; children: React.ReactNode; onClose?: () => void }> = ({ kind, children, onClose }) => (
  <div role={kind === "err" ? "alert" : "status"} className={`rounded-lg border p-3 text-[13px] flex items-start justify-between gap-3 ${kind === "err" ? "border-red-300 bg-red-50 text-red-800" : kind === "ok" ? "border-emerald-300 bg-emerald-50 text-emerald-800" : kind === "warn" ? "border-amber-300 bg-amber-50 text-amber-900" : "border-sky-200 bg-sky-50 text-sky-900"}`}>
    <div className="min-w-0">{children}</div>
    {onClose && <button type="button" onClick={onClose} className="shrink-0 font-bold" aria-label="Dismiss">×</button>}
  </div>
);

export const Stat: React.FC<{ label: string; value: React.ReactNode; tone?: "good" | "bad" | "warn" | "plain"; sub?: string }> = ({ label, value, tone = "plain", sub }) => (
  <div className={`${card} px-4 py-3 min-w-[130px]`}>
    <div className="text-[11.5px] font-semibold uppercase tracking-wide text-[#6B5B51]">{label}</div>
    <div className={`text-2xl font-serif font-bold ${tone === "good" ? "text-emerald-700" : tone === "bad" ? "text-red-700" : tone === "warn" ? "text-amber-700" : "text-[#3D0D19]"}`}>{value}</div>
    {sub && <div className="text-[11.5px] text-[#8C7A6B]">{sub}</div>}
  </div>
);

/** One page frame for every teaching workspace: breadcrumb, hero, horizontal module navigation, and the remembered semester. */
export const TeachingFrame: React.FC<{ module: "planning" | "timetable"; title: string; subtitle: string; crumb: string; semesters?: { list: Semester[]; value: string; onChange: (id: string) => void } | null; actions?: React.ReactNode; children: React.ReactNode }> = ({ module, title, subtitle, crumb, semesters, actions, children }) => {
  const tabs = module === "planning" ? PLANNING_TABS : TIMETABLE_TABS;
  const navigate = useNavigate(); const { pathname } = useLocation();
  const activeId = tabs.find((t) => (t.end ? pathname === t.id : pathname === t.id || pathname.startsWith(t.id + "/")))?.id ?? tabs[0]!.id;
  return (
    <NdaPageShell crumbs={[module === "planning" ? "Faculty Planning" : "Timetable Management", crumb]}>
      <NdaHero icon={module === "planning" ? <Users2 /> : <CalendarRange />} title={title} subtitle={subtitle} />
      <ModuleNavigation tabs={tabs} activeTab={activeId} onSelectTab={(id) => navigate(id)} ariaLabel={module === "planning" ? "Faculty planning sections" : "Timetable sections"} />
      {(semesters || actions) && (
        <div className="flex flex-wrap items-end justify-between gap-3">
          {semesters ? (
            <label className="block"><span className="block text-[11.5px] font-semibold text-[#6B5B51] mb-1">Semester</span>
              <select aria-label="Semester" className={`${input} min-w-[260px]`} value={semesters.value} onChange={(e) => semesters.onChange(e.target.value)}>
                {semesters.list.length === 0 && <option value="">No semesters configured</option>}
                {semesters.list.map((s) => <option key={s.id} value={s.id}>{s.academicYear.label} — {s.label}</option>)}
              </select></label>
          ) : <span />}
          <div className="flex flex-wrap gap-2">{actions}</div>
        </div>
      )}
      {children}
    </NdaPageShell>
  );
};

export const Loading: React.FC<{ what?: string }> = ({ what = "Loading" }) => <div className={`${card} p-8 text-center text-sm text-[#6B5B51]`} role="status">{what}…</div>;

/** Deterministic colour per subject so the same subject always looks the same. */
const PALETTE = [["#F3E3E6", "#7A1526"], ["#E4EEF8", "#1F4E79"], ["#E6F2E8", "#1E6B3A"], ["#FBF0D5", "#8A5A00"], ["#EAE4F5", "#4B2E83"], ["#E0F1F1", "#0F5F63"], ["#F8E6D8", "#9A4B12"], ["#E9EDD9", "#4C5F12"], ["#F4E1EE", "#8A2B6B"], ["#E3E8EE", "#33475B"]];
export const subjectColour = (code: string) => { let h = 0; for (const ch of code) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return PALETTE[h % PALETTE.length]!; };

export const roomTypes = ["CLASSROOM", "LABORATORY"];
export const pct = (n: number | null | undefined) => (n === null || n === undefined ? "—" : `${n.toFixed(0)}%`);
export const listFaculty = async () => (await api<{ items: FacultyRow[] }>("/api/v1/faculty?pageSize=200")).items.filter((f) => f.active);
export const listSubjects = async () => (await api<{ items: SubjectRow[] }>("/api/v1/masters/subjects?pageSize=200")).items.filter((s) => s.active);
