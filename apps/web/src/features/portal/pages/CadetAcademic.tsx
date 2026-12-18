import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Award,
  BookOpen,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  Clock,
  GraduationCap,
  KeyRound,
  Lock,
  MapPin,
  Printer,
  Search,
  Sparkles,
  Unlock,
  Users,
} from "lucide-react";
import { apiRequest, errorMessage } from "../../../lib/api";
import { subjectColour } from "../../teaching/kit";
import {
  cadetCard,
  CadetEmptyState,
  CadetLoadingState,
  CadetPageHeader,
  CadetStatCard,
} from "../components/CadetComponents";

function useGet<T>(url: string) {
  const [data, setData] = useState<T | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  const reload = useCallback(() => {
    setErr(null);
    setData(null);
    setTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    apiRequest<T>(url)
      .then((res) => {
        if (!cancelled) {
          setData(res);
          setErr(null);
        }
      })
      .catch((e) => {
        if (!cancelled) setErr(errorMessage(e));
      });
    return () => {
      cancelled = true;
    };
  }, [url, tick]);

  return { data, err, reload };
}

/* ─────────────────────────── MY SUBJECTS ─────────────────────────── */

interface Subj {
  id: string;
  code: string;
  name: string;
  credits: number;
  isElective: boolean;
  instructors: { name: string; rank: string | null; covers: string }[];
  theorySessionsPerWeek: number | null;
  practicalSessionsPerWeek: number | null;
  hasPractical: boolean | null;
}

interface SubjectsPayload {
  available: boolean;
  reason: string | null;
  class: { code: string; name: string } | null;
  semester: { label: string } | null;
  basis?: string;
  subjects: Subj[];
}

export const MySubjects: React.FC = () => {
  const { data, err, reload } = useGet<SubjectsPayload>("/api/v1/portal/subjects");
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<"ALL" | "COMPULSORY" | "ELECTIVE">("ALL");

  const filtered = useMemo(() => {
    const list = data?.subjects ?? [];
    const q = query.trim().toLowerCase();
    return list.filter((s) => {
      if (typeFilter === "COMPULSORY" && s.isElective) return false;
      if (typeFilter === "ELECTIVE" && !s.isElective) return false;
      if (!q) return true;
      return (
        s.code.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.instructors.some((i) => i.name.toLowerCase().includes(q))
      );
    });
  }, [data, query, typeFilter]);

  const totalCredits = useMemo(
    () => (data?.subjects ?? []).reduce((sum, s) => sum + (s.credits ?? 0), 0),
    [data]
  );
  const weeklySessions = useMemo(
    () =>
      (data?.subjects ?? []).reduce(
        (sum, s) => sum + (s.theorySessionsPerWeek ?? 0) + (s.practicalSessionsPerWeek ?? 0),
        0
      ),
    [data]
  );

  return (
    <div className="space-y-4">
      <CadetPageHeader
        icon={<BookOpen />}
        title="My Subjects"
        subtitle="Enrolled subjects, credit structure, weekly sessions, and assigned faculty."
      />

      {err ? (
        <CadetEmptyState
          error
          title="Could not load subjects"
          description={err}
          onRetry={reload}
        />
      ) : !data ? (
        <CadetLoadingState label="Loading enrolled subjects…" />
      ) : !data.available || data.subjects.length === 0 ? (
        <CadetEmptyState
          icon={<BookOpen className="w-6 h-6" />}
          title="No Subjects Available Yet"
          description={
            data.reason ??
            "Subjects and faculty assignments will appear here once your class allotment and curriculum mapping are published."
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <CadetStatCard
              title="Enrolled Subjects"
              value={data.subjects.length}
              sub={data.basis ?? "Confirmed curriculum"}
              icon={<BookOpen />}
            />
            <CadetStatCard
              title="Total Credits"
              value={totalCredits}
              sub={data.semester?.label ?? "Current semester"}
              icon={<GraduationCap />}
              iconBg="bg-gradient-to-br from-[#C59326] to-[#9E7316]"
            />
            <CadetStatCard
              title="Assigned Class"
              value={data.class?.code ?? "—"}
              sub={data.class?.name ?? "Class allotment"}
              icon={<Users />}
              iconBg="bg-gradient-to-br from-[#2B5D47] to-[#1D4031]"
            />
            <CadetStatCard
              title="Weekly Sessions"
              value={weeklySessions > 0 ? weeklySessions : "Pending"}
              sub={weeklySessions > 0 ? "Theory & practical periods" : "Not yet configured"}
              icon={<CalendarClock />}
              iconBg="bg-gradient-to-br from-[#5A4235] to-[#3B2A21]"
            />
          </div>

          <section className={`${cadetCard} overflow-hidden`}>
            {/* Filter Bar */}
            <div className="p-4 border-b border-[#E8DDCE] dark:border-[#3A2C26] bg-[#FAF6EE] dark:bg-[#1E1614] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-[#8C7A6B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search by subject code, name, or instructor…"
                  aria-label="Search subjects"
                  className="w-full h-9 pl-9 pr-3 rounded-lg bg-white dark:bg-[#2A201C] border border-[#D5C6B5] dark:border-[#4A3B33] text-xs text-[#231A17] dark:text-[#F5EDE1] placeholder-[#8C7A6B] focus:outline-none focus:border-[#7A1526] focus:ring-2 focus:ring-[#C5A059]/40"
                />
              </div>

              <div className="flex items-center gap-1.5 bg-white dark:bg-[#2A201C] p-1 rounded-lg border border-[#E8DDCE] dark:border-[#3A2C26] self-start sm:self-auto">
                {(
                  [
                    { id: "ALL", label: "All" },
                    { id: "COMPULSORY", label: "Compulsory" },
                    { id: "ELECTIVE", label: "Elective" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setTypeFilter(tab.id)}
                    className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                      typeFilter === tab.id
                        ? "bg-[#7A1526] text-white"
                        : "text-[#5C4533] dark:text-[#C5B3A3] hover:bg-[#F3E9D8] dark:hover:bg-[#382C27]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {filtered.length === 0 ? (
              <div className="p-10 text-center text-xs text-[#6B5B51] dark:text-[#B8A99A]">
                No subjects match "{query}".
              </div>
            ) : (
              <>
                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#50131E] text-[#FAF6EE] uppercase tracking-wider text-[11px]">
                        <th className="py-3 px-4 font-semibold">Subject Code</th>
                        <th className="py-3 px-4 font-semibold">Subject Name</th>
                        <th className="py-3 px-4 font-semibold text-center">Credits</th>
                        <th className="py-3 px-4 font-semibold">Classification</th>
                        <th className="py-3 px-4 font-semibold">Weekly Load</th>
                        <th className="py-3 px-4 font-semibold">Allocated Faculty</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFE5D4] dark:divide-[#332622]">
                      {filtered.map((s) => {
                        const [bg, fg] = subjectColour(s.code);
                        return (
                          <tr
                            key={s.id}
                            className="hover:bg-[#F6EFE5]/70 dark:hover:bg-[#2A201C] transition-colors"
                          >
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <span
                                className="font-mono font-bold text-xs px-2 py-0.5 rounded-md border"
                                style={{ background: bg, color: fg, borderColor: `${fg}33` }}
                              >
                                {s.code}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 font-semibold text-[#231A17] dark:text-[#F5EDE1]">
                              {s.name}
                            </td>
                            <td className="py-3.5 px-4 text-center font-serif font-bold text-sm text-[#7A1526] dark:text-[#E9C25A]">
                              {s.credits}
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="flex flex-wrap gap-1.5">
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                                    s.isElective
                                      ? "bg-amber-50 text-amber-900 border-amber-200"
                                      : "bg-[#F4ECE1] text-[#50131E] border-[#DFCBB5]"
                                  }`}
                                >
                                  {s.isElective ? "Elective" : "Compulsory"}
                                </span>
                                {s.hasPractical && (
                                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                                    Theory + Practical
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 text-[#5C4533] dark:text-[#C5B3A3]">
                              {s.theorySessionsPerWeek === null ? (
                                <span className="italic text-[#8C7A6B]">Not configured</span>
                              ) : (
                                `${s.theorySessionsPerWeek}T${
                                  s.hasPractical ? ` + ${s.practicalSessionsPerWeek}P` : ""
                                } / wk`
                              )}
                            </td>
                            <td className="py-3.5 px-4 text-[#231A17] dark:text-[#F5EDE1]">
                              {s.instructors.length > 0 ? (
                                s.instructors
                                  .map((i) => `${i.rank ? `${i.rank} ` : ""}${i.name}`)
                                  .join(", ")
                              ) : (
                                <span className="italic text-[#8C7A6B]">Instructor to be assigned</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards */}
                <div className="md:hidden p-3 space-y-3">
                  {filtered.map((s) => {
                    const [bg, fg] = subjectColour(s.code);
                    return (
                      <article
                        key={s.id}
                        className="rounded-xl bg-white dark:bg-[#2A201C] border border-[#E8DDCE] dark:border-[#3A2C26] p-4 border-l-4 space-y-2"
                        style={{ borderLeftColor: fg }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span
                              className="font-mono text-xs font-bold px-2 py-0.5 rounded"
                              style={{ background: bg, color: fg }}
                            >
                              {s.code}
                            </span>
                            <h3 className="font-serif font-bold text-sm text-[#231A17] dark:text-[#F5EDE1] mt-1.5">
                              {s.name}
                            </h3>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="block text-lg font-serif font-bold text-[#7A1526] dark:text-[#E9C25A]">
                              {s.credits}
                            </span>
                            <span className="text-[11px] text-[#7A6451]">credits</span>
                          </div>
                        </div>
                        <p className="text-xs text-[#5C4533] dark:text-[#C5B3A3]">
                          <strong>Faculty:</strong>{" "}
                          {s.instructors.length
                            ? s.instructors.map((i) => `${i.rank ? `${i.rank} ` : ""}${i.name}`).join(", ")
                            : "Instructor to be assigned"}
                        </p>
                        <p className="text-xs text-[#6B5B51] dark:text-[#B8A99A]">
                          {s.theorySessionsPerWeek === null
                            ? "Weekly sessions not yet configured"
                            : `${s.theorySessionsPerWeek} theory/wk${
                                s.hasPractical ? ` · ${s.practicalSessionsPerWeek} practical/wk` : ""
                              }`}
                        </p>
                      </article>
                    );
                  })}
                </div>
              </>
            )}
          </section>
        </>
      )}
    </div>
  );
};

/* ─────────────────────────── MY TIMETABLE ─────────────────────────── */

interface Sess {
  dayOfWeek: number;
  day: string;
  startPeriod: number;
  periods: number;
  kind: string;
  startTime: string | null;
  endTime: string | null;
  subjectCode: string;
  subjectName: string;
  faculty: string | null;
  room: string | null;
  exception?: { action: "CANCEL" | "SUBSTITUTE"; reason: string; substitute: string | null };
}

interface Tt {
  published: boolean;
  reason?: string;
  version?: number;
  publishedAt?: string;
  class?: { code: string; name: string };
  workingDays?: number[];
  periods?: { number: number; label: string; startTime: string; endTime: string; isBreak: boolean }[];
  today?: { date: string; weekday: string; holiday: string | null; sessions: Sess[] };
  changes?: {
    date: string;
    subjectCode: string;
    subjectName: string;
    startTime: string | null;
    action: "CANCEL" | "SUBSTITUTE";
    substitute: string | null;
    reason: string;
  }[];
  sessions: Sess[];
}

const DAYS = ["", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

function isNowBetween(startTime: string | null, endTime: string | null): "CURRENT" | "UPCOMING" | null {
  if (!startTime || !endTime) return null;
  const now = new Date();
  const curMin = now.getHours() * 60 + now.getMinutes();
  const [sh, sm] = startTime.split(":").map(Number);
  const [eh, em] = endTime.split(":").map(Number);
  if (Number.isNaN(sh) || Number.isNaN(sm) || Number.isNaN(eh) || Number.isNaN(em)) return null;
  const sMin = sh! * 60 + sm!;
  const eMin = eh! * 60 + em!;
  if (curMin >= sMin && curMin <= eMin) return "CURRENT";
  if (curMin < sMin) return "UPCOMING";
  return null;
}

const SessionCard: React.FC<{ s: Sess; badge?: "CURRENT" | "NEXT" | null }> = ({ s, badge }) => {
  const [bg, fg] = subjectColour(s.subjectCode);
  return (
    <div
      className="rounded-lg px-2.5 py-2 text-xs border-l-4 shadow-xs transition-shadow"
      style={{ background: bg, borderLeftColor: fg }}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-bold flex items-center gap-1.5 flex-wrap" style={{ color: fg }}>
          <span>{s.subjectCode}</span>
          {s.kind === "PRACTICAL" && (
            <span className="px-1.5 py-0.2 rounded bg-white/80 text-[10px] font-semibold">
              Practical
            </span>
          )}
          {badge === "CURRENT" && (
            <span className="px-1.5 py-0.2 rounded bg-[#7A1526] text-white text-[10px] font-semibold">
              In Progress
            </span>
          )}
          {badge === "NEXT" && (
            <span className="px-1.5 py-0.2 rounded bg-[#C59326] text-[#231A17] text-[10px] font-semibold">
              Next
            </span>
          )}
        </span>
        <span className="font-mono text-[11px] text-[#4A3B32] shrink-0">
          {s.startTime}–{s.endTime}
        </span>
      </div>
      <div className="font-medium text-[#231A17] mt-0.5 leading-snug">{s.subjectName}</div>
      <div className="text-[#5C4533] mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
        <span>
          {s.exception?.action === "SUBSTITUTE" && s.exception.substitute
            ? `${s.exception.substitute} (substitute)`
            : s.faculty ?? "Instructor to be announced"}
        </span>
        <span>&bull;</span>
        <span className="font-medium">{s.room ?? "Room TBA"}</span>
      </div>
      {s.exception?.action === "CANCEL" && (
        <div role="status" className="mt-1 font-semibold text-red-800 bg-red-100/80 px-1.5 py-0.5 rounded">
          Cancelled today — {s.exception.reason}
        </div>
      )}
      {s.exception?.action === "SUBSTITUTE" && (
        <div className="mt-1 text-amber-900 bg-amber-100/80 px-1.5 py-0.5 rounded">
          Substitute teacher today — {s.exception.reason}
        </div>
      )}
    </div>
  );
};

export const MyTimetable: React.FC = () => {
  const { data, err, reload } = useGet<Tt>("/api/v1/portal/timetable");
  const [viewMode, setViewMode] = useState<"WEEKLY" | "DAILY">("WEEKLY");
  const [selectedDay, setSelectedDay] = useState<number | null>(null);

  const days = data?.workingDays ?? [];
  const periods = data?.periods ?? [];

  const todayWeekdayNum = useMemo(() => {
    const idx = DAYS.indexOf(data?.today?.weekday ?? "");
    return idx > 0 ? idx : days[0] ?? 1;
  }, [data, days]);

  const activeDay = selectedDay ?? (days.includes(todayWeekdayNum) ? todayWeekdayNum : days[0] ?? 1);

  const nextSessionKey = useMemo(() => {
    const list = data?.today?.sessions ?? [];
    for (const s of list) {
      const st = isNowBetween(s.startTime, s.endTime);
      if (st === "UPCOMING") return `${s.startPeriod}-${s.subjectCode}`;
    }
    return null;
  }, [data]);

  return (
    <div className="space-y-4">
      <CadetPageHeader
        icon={<CalendarClock />}
        title="My Timetable"
        subtitle="Official published class schedule, period timings, and room allocations."
        actions={
          data?.published ? (
            <button
              type="button"
              onClick={() => window.print()}
              className="h-9 inline-flex items-center gap-1.5 px-3.5 rounded-lg bg-[#C5A059] hover:bg-[#D4AF37] text-[#2A070F] text-xs font-bold shadow-sm transition-colors print:hidden"
            >
              <Printer className="w-4 h-4" /> Print Timetable
            </button>
          ) : undefined
        }
      />

      {err ? (
        <CadetEmptyState error title="Could not load timetable" description={err} onRetry={reload} />
      ) : !data ? (
        <CadetLoadingState label="Loading published timetable…" />
      ) : !data.published ? (
        <CadetEmptyState
          icon={<CalendarClock className="w-6 h-6" />}
          title="Timetable Not Yet Published"
          description={data.reason ?? "Your class timetable will appear here once it is published by the Academic Branch."}
        />
      ) : (
        <>
          {(data.changes?.length ?? 0) > 0 && (
            <section
              aria-label="Upcoming changes"
              className="rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-700/60 p-4 text-xs text-amber-950 dark:text-amber-100"
            >
              <h3 className="font-serif font-bold text-sm mb-1.5 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-700 dark:text-amber-400" />
                Upcoming Timetable Exceptions &amp; Substitutions
              </h3>
              <ul className="space-y-1">
                {data.changes!.map((c, i) => (
                  <li key={i}>
                    <strong>{c.date}</strong> &bull; {c.subjectCode} {c.startTime ?? ""} —{" "}
                    {c.action === "CANCEL"
                      ? "Cancelled"
                      : `Substituted by ${c.substitute ?? "assigned faculty"}`}{" "}
                    <span className="text-amber-800 dark:text-amber-300">({c.reason})</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Metadata & View Switcher */}
          <div className={`${cadetCard} px-4 py-3 flex flex-wrap items-center justify-between gap-3`}>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#5C4533] dark:text-[#C5B3A3]">
              <span className="px-2.5 py-1 rounded-md bg-[#FAF6EE] dark:bg-[#2A201C] border border-[#E8DDCE] dark:border-[#3A2C26] font-semibold text-[#50131E] dark:text-[#E9C25A]">
                Class {data.class?.code}
              </span>
              <span>Version {data.version}</span>
              {data.publishedAt && (
                <span>&bull; Published {new Date(data.publishedAt).toLocaleDateString()}</span>
              )}
            </div>

            <div className="flex items-center gap-1 bg-[#FAF6EE] dark:bg-[#1E1614] p-1 rounded-lg border border-[#E8DDCE] dark:border-[#3A2C26] print:hidden">
              <button
                type="button"
                onClick={() => setViewMode("WEEKLY")}
                className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                  viewMode === "WEEKLY"
                    ? "bg-[#7A1526] text-white"
                    : "text-[#5C4533] dark:text-[#C5B3A3] hover:bg-white/60"
                }`}
              >
                Weekly Grid
              </button>
              <button
                type="button"
                onClick={() => setViewMode("DAILY")}
                className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                  viewMode === "DAILY"
                    ? "bg-[#7A1526] text-white"
                    : "text-[#5C4533] dark:text-[#C5B3A3] hover:bg-white/60"
                }`}
              >
                Daily View
              </button>
            </div>
          </div>

          {/* Today's Schedule Summary */}
          <section aria-label="Today's classes" className={`${cadetCard} p-4 sm:p-5`}>
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="font-serif font-bold text-base text-[#231A17] dark:text-[#F5EDE1] flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#7A1526] dark:text-[#E9C25A]" />
                Today — {data.today?.weekday}, {data.today?.date}
              </h2>
              <span className="text-xs text-[#7A6451] dark:text-[#B8A99A]">
                {data.today?.holiday
                  ? "Academy Holiday"
                  : `${data.today?.sessions.length ?? 0} scheduled session(s)`}
              </span>
            </div>

            {data.today?.holiday ? (
              <p className="text-sm text-[#5C4533] dark:text-[#C5B3A3] bg-[#FAF6EE] dark:bg-[#2A201C] rounded-lg p-3 border border-[#E8DDCE] dark:border-[#3A2C26]">
                Holiday: <strong>{data.today.holiday}</strong>. No regular classes scheduled.
              </p>
            ) : (data.today?.sessions.length ?? 0) === 0 ? (
              <p className="text-sm text-[#6B5B51] dark:text-[#B8A99A]">No classes scheduled for today.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
                {data.today!.sessions.map((s, i) => {
                  const st = isNowBetween(s.startTime, s.endTime);
                  const badge =
                    st === "CURRENT"
                      ? "CURRENT"
                      : nextSessionKey === `${s.startPeriod}-${s.subjectCode}`
                      ? "NEXT"
                      : null;
                  return <SessionCard key={i} s={s} badge={badge} />;
                })}
              </div>
            )}
          </section>

          {/* Desktop Weekly Grid */}
          {viewMode === "WEEKLY" && (
            <section
              aria-label="Weekly timetable"
              className={`${cadetCard} hidden md:block overflow-x-auto`}
            >
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-[#50131E] text-[#FAF6EE]">
                    <th className="text-left py-3 px-3.5 font-semibold border-r border-white/10 w-32">
                      Period
                    </th>
                    {days.map((d) => {
                      const isToday = DAYS[d] === data.today?.weekday;
                      return (
                        <th
                          key={d}
                          className={`py-3 px-3 font-semibold text-left border-r border-white/10 last:border-r-0 ${
                            isToday ? "bg-[#7A1526]" : ""
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span>{DAYS[d]}</span>
                            {isToday && (
                              <span className="px-1.5 py-0.5 rounded bg-[#C5A059] text-[#2A070F] text-[10px] font-bold">
                                Today
                              </span>
                            )}
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {periods.map((p) => (
                    <tr key={p.number} className="border-b border-[#EFE5D4] dark:border-[#332622]">
                      <th
                        scope="row"
                        className="text-left p-3 bg-[#FAF6EE] dark:bg-[#1E1614] border-r border-[#E8DDCE] dark:border-[#3A2C26] whitespace-nowrap align-top"
                      >
                        <span className="font-semibold text-[#231A17] dark:text-[#F5EDE1] block">
                          {p.label}
                        </span>
                        <span className="font-mono text-[11px] font-normal text-[#7A6451] dark:text-[#B8A99A]">
                          {p.startTime}–{p.endTime}
                        </span>
                      </th>
                      {days.map((d) => {
                        if (p.isBreak) {
                          return (
                            <td
                              key={d}
                              className="bg-[#F3ECE1] dark:bg-[#2A201C] text-center text-[11px] font-medium text-[#7A6451] dark:text-[#B8A99A] py-2 border-r border-[#EFE5D4] dark:border-[#332622] last:border-r-0"
                            >
                              Break
                            </td>
                          );
                        }
                        const covering = data.sessions.filter(
                          (s) =>
                            s.dayOfWeek === d &&
                            p.number >= s.startPeriod &&
                            p.number < s.startPeriod + s.periods
                        );
                        const isToday = DAYS[d] === data.today?.weekday;
                        return (
                          <td
                            key={d}
                            className={`p-1.5 align-top border-r border-[#EFE5D4] dark:border-[#332622] last:border-r-0 ${
                              isToday ? "bg-[#FAF6EE]/70 dark:bg-[#2A201C]/40" : "bg-white dark:bg-[#231A17]"
                            }`}
                          >
                            <div className="space-y-1.5">
                              {covering.map((s, i) =>
                                p.number === s.startPeriod ? (
                                  <SessionCard key={i} s={s} />
                                ) : (
                                  <div
                                    key={i}
                                    className="text-[11px] font-medium text-[#6B5B51] dark:text-[#B8A99A] bg-[#FAF6EE] dark:bg-[#1E1614] border border-dashed border-[#D5C6B5] rounded-md px-2 py-1.5"
                                  >
                                    ↳ {s.subjectCode} (Practical cont.)
                                  </div>
                                )
                              )}
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {/* Day-wise View (always on mobile, or when Daily View selected on desktop) */}
          <section
            aria-label="Daily timetable"
            className={`${viewMode === "DAILY" ? "block" : "md:hidden"} space-y-3`}
          >
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {days.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setSelectedDay(d)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap border transition-colors ${
                    activeDay === d
                      ? "bg-[#7A1526] text-white border-[#7A1526]"
                      : "bg-[#FCF9F5] dark:bg-[#231A17] text-[#3D2C28] dark:text-[#F5EDE1] border-[#E8DDCE] dark:border-[#3A2C26] hover:border-[#C5A059]"
                  }`}
                >
                  {DAYS[d]}
                  {DAYS[d] === data.today?.weekday ? " (Today)" : ""}
                </button>
              ))}
            </div>

            <div className={`${cadetCard} p-4 space-y-2.5`}>
              <h3 className="font-serif font-bold text-base text-[#231A17] dark:text-[#F5EDE1]">
                {DAYS[activeDay]}
              </h3>
              {data.sessions.filter((s) => s.dayOfWeek === activeDay).length === 0 ? (
                <p className="text-xs text-[#6B5B51] dark:text-[#B8A99A]">No classes scheduled on {DAYS[activeDay]}.</p>
              ) : (
                <div className="space-y-2.5">
                  {data.sessions
                    .filter((s) => s.dayOfWeek === activeDay)
                    .map((s, i) => (
                      <SessionCard key={i} s={s} />
                    ))}
                </div>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
};

/* ─────────────────────────── EXAMINATION SCHEDULE ─────────────────────────── */

interface Exam {
  id: string;
  title: string;
  examType: string;
  subject: { code: string; name: string } | null;
  startsAt: string;
  endsAt: string;
  venue: string | null;
  upcoming: boolean;
}

export const MyExams: React.FC = () => {
  const { data, err, reload } = useGet<{ items: Exam[]; reason?: string }>("/api/v1/portal/examinations");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "UPCOMING" | "COMPLETED">("ALL");

  const items = data?.items ?? [];
  const upcomingCount = items.filter((e) => e.upcoming).length;
  const completedCount = items.length - upcomingCount;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((e) => {
      if (statusFilter === "UPCOMING" && !e.upcoming) return false;
      if (statusFilter === "COMPLETED" && e.upcoming) return false;
      if (!q) return true;
      return (
        e.title.toLowerCase().includes(q) ||
        e.examType.toLowerCase().includes(q) ||
        (e.subject?.code ?? "").toLowerCase().includes(q) ||
        (e.subject?.name ?? "").toLowerCase().includes(q) ||
        (e.venue ?? "").toLowerCase().includes(q)
      );
    });
  }, [items, query, statusFilter]);

  return (
    <div className="space-y-4">
      <CadetPageHeader
        icon={<CalendarDays />}
        title="Examination Schedule"
        subtitle="Published examination dates, timings, subjects, and authorized venues."
      />

      {err ? (
        <CadetEmptyState error title="Could not load examination schedule" description={err} onRetry={reload} />
      ) : !data ? (
        <CadetLoadingState label="Loading examination schedule…" />
      ) : items.length === 0 ? (
        <CadetEmptyState
          icon={<CalendarDays className="w-6 h-6" />}
          title="No Examinations Published"
          description={data.reason ?? "No examination schedule has been published for your class yet."}
        />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <CadetStatCard title="Published Exams" value={items.length} sub="Total scheduled" icon={<CalendarDays />} />
            <CadetStatCard
              title="Upcoming"
              value={upcomingCount}
              sub="Scheduled ahead"
              icon={<CalendarCheck />}
              iconBg="bg-gradient-to-br from-[#2B5D47] to-[#1D4031]"
            />
            <CadetStatCard
              title="Completed"
              value={completedCount}
              sub="Past window"
              icon={<Clock />}
              iconBg="bg-gradient-to-br from-[#5A4235] to-[#3B2A21]"
            />
          </div>

          <section className={`${cadetCard} overflow-hidden`}>
            <div className="p-4 border-b border-[#E8DDCE] dark:border-[#3A2C26] bg-[#FAF6EE] dark:bg-[#1E1614] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-[#8C7A6B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search by subject, exam title, or venue…"
                  aria-label="Search examinations"
                  className="w-full h-9 pl-9 pr-3 rounded-lg bg-white dark:bg-[#2A201C] border border-[#D5C6B5] dark:border-[#4A3B33] text-xs text-[#231A17] dark:text-[#F5EDE1] placeholder-[#8C7A6B] focus:outline-none focus:border-[#7A1526] focus:ring-2 focus:ring-[#C5A059]/40"
                />
              </div>
              <div className="flex items-center gap-1.5 bg-white dark:bg-[#2A201C] p-1 rounded-lg border border-[#E8DDCE] dark:border-[#3A2C26] self-start sm:self-auto">
                {(
                  [
                    { id: "ALL", label: "All" },
                    { id: "UPCOMING", label: "Upcoming" },
                    { id: "COMPLETED", label: "Completed" },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setStatusFilter(t.id)}
                    className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                      statusFilter === t.id
                        ? "bg-[#7A1526] text-white"
                        : "text-[#5C4533] dark:text-[#C5B3A3] hover:bg-[#F3E9D8] dark:hover:bg-[#382C27]"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {filtered.length === 0 ? (
              <div className="p-10 text-center text-xs text-[#6B5B51] dark:text-[#B8A99A]">
                No examinations match the current filter.
              </div>
            ) : (
              <>
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#50131E] text-[#FAF6EE] uppercase tracking-wider text-[11px]">
                        <th className="py-3 px-4 font-semibold">Date &amp; Time</th>
                        <th className="py-3 px-4 font-semibold">Subject</th>
                        <th className="py-3 px-4 font-semibold">Examination</th>
                        <th className="py-3 px-4 font-semibold">Type</th>
                        <th className="py-3 px-4 font-semibold">Venue</th>
                        <th className="py-3 px-4 font-semibold text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFE5D4] dark:divide-[#332622]">
                      {filtered.map((e) => (
                        <tr key={e.id} className="hover:bg-[#F6EFE5]/70 dark:hover:bg-[#2A201C]">
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span className="font-semibold text-[#231A17] dark:text-[#F5EDE1] block">
                              {new Date(e.startsAt).toLocaleDateString(undefined, {
                                weekday: "short",
                                day: "2-digit",
                                month: "short",
                                year: "numeric",
                              })}
                            </span>
                            <span className="font-mono text-[11px] text-[#7A6451] dark:text-[#B8A99A]">
                              {new Date(e.startsAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} –{" "}
                              {new Date(e.endsAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            {e.subject ? (
                              <div>
                                <span className="font-mono font-bold text-[#7A1526] dark:text-[#E9C25A]">
                                  {e.subject.code}
                                </span>
                                <span className="block text-[#231A17] dark:text-[#F5EDE1]">{e.subject.name}</span>
                              </div>
                            ) : (
                              <span className="text-[#8C7A6B]">—</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 font-semibold text-[#231A17] dark:text-[#F5EDE1]">
                            {e.title}
                          </td>
                          <td className="py-3.5 px-4 text-[#5C4533] dark:text-[#C5B3A3]">{e.examType}</td>
                          <td className="py-3.5 px-4 text-[#5C4533] dark:text-[#C5B3A3]">
                            {e.venue ? (
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="w-3.5 h-3.5 text-[#7A1526] dark:text-[#E9C25A]" />
                                {e.venue}
                              </span>
                            ) : (
                              <span className="italic text-[#8C7A6B]">To be announced</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                                e.upcoming
                                  ? "bg-[#E6F4EA] text-[#137333] border-[#CEEAD6]"
                                  : "bg-stone-100 text-stone-600 border-stone-200"
                              }`}
                            >
                              {e.upcoming ? "Upcoming" : "Completed"}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="md:hidden p-3 space-y-2.5">
                  {filtered.map((e) => (
                    <article
                      key={e.id}
                      className="rounded-xl bg-white dark:bg-[#2A201C] border border-[#E8DDCE] dark:border-[#3A2C26] p-3.5 space-y-1.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold text-sm text-[#231A17] dark:text-[#F5EDE1]">{e.title}</p>
                          <p className="text-xs text-[#7A6451] dark:text-[#B8A99A]">
                            {e.examType}
                            {e.subject ? ` · ${e.subject.code} ${e.subject.name}` : ""}
                          </p>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold shrink-0 ${
                            e.upcoming ? "bg-[#E6F4EA] text-[#137333]" : "bg-stone-100 text-stone-600"
                          }`}
                        >
                          {e.upcoming ? "Upcoming" : "Completed"}
                        </span>
                      </div>
                      <p className="text-xs font-mono text-[#5C4533] dark:text-[#C5B3A3]">
                        {new Date(e.startsAt).toLocaleString()} – {new Date(e.endsAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </p>
                      {e.venue && (
                        <p className="text-xs text-[#6B5B51] dark:text-[#B8A99A] flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-[#7A1526]" /> {e.venue}
                        </p>
                      )}
                    </article>
                  ))}
                </div>
              </>
            )}
          </section>
        </>
      )}
    </div>
  );
};

/* ─────────────────────────── DASHBOARD ACADEMICS ─────────────────────────── */

interface Dash {
  class: { code: string; name: string; semester: string | null } | null;
  upcomingExaminations: {
    id: string;
    title: string;
    subject: { code: string; name: string } | null;
    startsAt: string;
    endsAt: string;
    venue: string | null;
  }[];
  results: { published: boolean; unlocked: boolean };
}

export const HomeAcademics: React.FC<{ courseLabel?: string | null }> = ({ courseLabel }) => {
  const dash = useGet<Dash>("/api/v1/portal/academics");
  const tt = useGet<Tt>("/api/v1/portal/timetable");

  if (dash.err) {
    return <CadetEmptyState error title="Could not load academic overview" description={dash.err} onRetry={dash.reload} />;
  }
  if (!dash.data) return <CadetLoadingState label="Loading academic overview…" />;

  const d = dash.data;
  const resultLabel = !d.results.published
    ? "Not Published"
    : d.results.unlocked
    ? "Unlocked"
    : "Locked";
  const resultSub = !d.results.published
    ? "Awaiting official release"
    : d.results.unlocked
    ? "Authorized for viewing"
    : "Access key required";

  return (
    <div className="space-y-5">
      {/* 4-Card Academic Overview KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <CadetStatCard
          title="Course & Semester"
          value={d.class?.semester ?? "Not Assigned"}
          sub={courseLabel ?? "Academic enrollment"}
          icon={<GraduationCap />}
        />
        <CadetStatCard
          title="Assigned Class"
          value={d.class ? d.class.code : "Unallocated"}
          sub={d.class ? d.class.name : "Pending class allotment"}
          icon={<Users />}
          iconBg="bg-gradient-to-br from-[#C59326] to-[#9E7316]"
        />
        <CadetStatCard
          title="Upcoming Examinations"
          value={d.upcomingExaminations.length}
          sub={d.upcomingExaminations.length > 0 ? "Published schedules" : "None scheduled"}
          icon={<CalendarDays />}
          iconBg="bg-gradient-to-br from-[#2B5D47] to-[#1D4031]"
        />
        <CadetStatCard
          title="Published Result Status"
          value={resultLabel}
          sub={resultSub}
          icon={d.results.unlocked ? <Unlock /> : <Lock />}
          iconBg={
            d.results.unlocked
              ? "bg-gradient-to-br from-[#137333] to-[#0D5224]"
              : "bg-gradient-to-br from-[#7A1526] to-[#50131E]"
          }
        />
      </div>

      {/* Main Dashboard 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Today's Timetable */}
        <section className={`${cadetCard} lg:col-span-7 p-5 space-y-4`} aria-label="Today's timetable">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E8DDCE] dark:border-[#3A2C26]">
            <div>
              <h2 className="font-serif font-bold text-lg text-[#231A17] dark:text-[#F5EDE1] flex items-center gap-2">
                <CalendarClock className="w-5 h-5 text-[#7A1526] dark:text-[#E9C25A]" />
                Today&apos;s Timetable
              </h2>
              <p className="text-xs text-[#7A6451] dark:text-[#B8A99A] mt-0.5">
                {tt.data?.today ? `${tt.data.today.weekday}, ${tt.data.today.date}` : "Daily class schedule"}
              </p>
            </div>
            <Link
              to="/cadet-portal/timetable"
              className="text-xs font-semibold text-[#7A1526] dark:text-[#E9C25A] hover:underline inline-flex items-center gap-1"
            >
              Full Weekly Timetable <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {tt.err ? (
            <CadetEmptyState error title="Timetable Unavailable" description={tt.err} onRetry={tt.reload} />
          ) : !tt.data ? (
            <CadetLoadingState label="Loading today's classes…" />
          ) : !d.class ? (
            <div className="rounded-xl bg-[#FAF6EE] dark:bg-[#2A201C] border border-[#E8DDCE] dark:border-[#3A2C26] p-6 text-center space-y-1.5">
              <p className="text-sm font-semibold text-[#231A17] dark:text-[#F5EDE1]">Class Allotment Pending</p>
              <p className="text-xs text-[#6B5B51] dark:text-[#B8A99A]">
                You have not been allotted to a class yet. Your timetable will appear once allotment and publication are complete.
              </p>
            </div>
          ) : !tt.data.published ? (
            <div className="rounded-xl bg-[#FAF6EE] dark:bg-[#2A201C] border border-[#E8DDCE] dark:border-[#3A2C26] p-6 text-center space-y-1.5">
              <p className="text-sm font-semibold text-[#231A17] dark:text-[#F5EDE1]">Timetable Not Yet Published</p>
              <p className="text-xs text-[#6B5B51] dark:text-[#B8A99A]">
                {tt.data.reason ?? "Your class timetable has not been published for this semester yet."}
              </p>
            </div>
          ) : tt.data.today?.holiday ? (
            <div className="rounded-xl bg-[#FAF6EE] dark:bg-[#2A201C] border border-[#E8DDCE] dark:border-[#3A2C26] p-6 text-center space-y-1.5">
              <p className="text-sm font-semibold text-[#231A17] dark:text-[#F5EDE1]">
                Academy Holiday: {tt.data.today.holiday}
              </p>
              <p className="text-xs text-[#6B5B51] dark:text-[#B8A99A]">No classes scheduled today.</p>
            </div>
          ) : (tt.data.today?.sessions.length ?? 0) === 0 ? (
            <div className="rounded-xl bg-[#FAF6EE] dark:bg-[#2A201C] border border-[#E8DDCE] dark:border-[#3A2C26] p-6 text-center space-y-1.5">
              <p className="text-sm font-semibold text-[#231A17] dark:text-[#F5EDE1]">No Classes Today</p>
              <p className="text-xs text-[#6B5B51] dark:text-[#B8A99A]">There are no scheduled periods for today.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {tt.data.today!.sessions.map((s, i) => (
                <SessionCard key={i} s={s} badge={isNowBetween(s.startTime, s.endTime) === "CURRENT" ? "CURRENT" : null} />
              ))}
            </div>
          )}
        </section>

        {/* Right Column: Result Access + Upcoming Exams + Quick Links */}
        <div className="lg:col-span-5 space-y-5">
          {/* Natural Result Access Card */}
          <section className={`${cadetCard} p-5 space-y-3`} aria-label="Result access status">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                    d.results.unlocked
                      ? "bg-[#E6F4EA] text-[#137333] border border-[#CEEAD6]"
                      : "bg-[#7A1526]/10 text-[#7A1526] dark:text-[#E9C25A] border border-[#7A1526]/25"
                  }`}
                >
                  {d.results.unlocked ? <Unlock className="w-5 h-5" /> : <KeyRound className="w-5 h-5" />}
                </div>
                <div>
                  <h2 className="font-serif font-bold text-base text-[#231A17] dark:text-[#F5EDE1]">
                    Examination Results
                  </h2>
                  <p className="text-xs text-[#7A6451] dark:text-[#B8A99A]">
                    {!d.results.published
                      ? "No published result available yet"
                      : d.results.unlocked
                      ? "Session unlocked for result viewing"
                      : "Published result available — Access Key required"}
                  </p>
                </div>
              </div>
            </div>

            <p className="text-xs text-[#5C4533] dark:text-[#C5B3A3] leading-relaxed">
              {!d.results.published
                ? "Your term grades and SGPA/CGPA will appear here once published by the Examination Branch."
                : d.results.unlocked
                ? "Your authorized grade sheet and published semester summary are ready to inspect."
                : "To protect cadet privacy, published results remain locked until you verify your single-use Result Access Key issued by the Examination Branch."}
            </p>

            {d.results.published && (
              <Link
                to="/cadet-portal/results"
                className="w-full h-10 rounded-lg bg-[#7A1526] hover:bg-[#8A1A2E] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 shadow-sm transition-colors"
              >
                {d.results.unlocked ? (
                  <>
                    <Award className="w-4 h-4" /> View My Grade Sheet
                  </>
                ) : (
                  <>
                    <KeyRound className="w-4 h-4" /> Unlock Results
                  </>
                )}
              </Link>
            )}
          </section>

          {/* Upcoming Examinations */}
          <section className={`${cadetCard} p-5 space-y-3`} aria-label="Upcoming examinations">
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#E8DDCE] dark:border-[#3A2C26]">
              <h2 className="font-serif font-bold text-base text-[#231A17] dark:text-[#F5EDE1] flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-[#7A1526] dark:text-[#E9C25A]" />
                Upcoming Examinations
              </h2>
              <Link
                to="/cadet-portal/schedule"
                className="text-xs font-semibold text-[#7A1526] dark:text-[#E9C25A] hover:underline inline-flex items-center gap-1"
              >
                View All <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {d.upcomingExaminations.length === 0 ? (
              <p className="text-xs text-[#6B5B51] dark:text-[#B8A99A] py-2">
                No upcoming examinations have been published for your class.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {d.upcomingExaminations.map((e) => (
                  <li
                    key={e.id}
                    className="rounded-lg bg-[#FAF6EE] dark:bg-[#2A201C] border border-[#E8DDCE] dark:border-[#3A2C26] p-3 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#231A17] dark:text-[#F5EDE1]">{e.title}</span>
                      {e.subject && (
                        <span className="font-mono font-bold text-[#7A1526] dark:text-[#E9C25A]">
                          {e.subject.code}
                        </span>
                      )}
                    </div>
                    <p className="text-[#5C4533] dark:text-[#C5B3A3] font-mono text-[11px]">
                      {new Date(e.startsAt).toLocaleString([], {
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                      {e.venue ? ` · ${e.venue}` : ""}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Quick Navigation */}
          <section className={`${cadetCard} p-5 space-y-3`} aria-label="Quick navigation">
            <h2 className="font-serif font-bold text-sm text-[#231A17] dark:text-[#F5EDE1]">Quick Navigation</h2>
            <div className="grid grid-cols-2 gap-2.5">
              {[
                { to: "/cadet-portal/timetable", label: "My Timetable", icon: CalendarClock },
                { to: "/cadet-portal/subjects", label: "My Subjects", icon: BookOpen },
                { to: "/cadet-portal/schedule", label: "Exam Schedule", icon: CalendarDays },
                { to: "/cadet-portal/results", label: "My Results", icon: Award },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className="flex items-center gap-2.5 p-2.5 rounded-lg bg-[#FAF6EE] dark:bg-[#2A201C] border border-[#E8DDCE] dark:border-[#3A2C26] hover:border-[#C5A059] text-xs font-semibold text-[#231A17] dark:text-[#F5EDE1] transition-colors"
                  >
                    <Icon className="w-4 h-4 text-[#7A1526] dark:text-[#E9C25A] shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
