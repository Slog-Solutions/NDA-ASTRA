import React, { useCallback, useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { useAuth } from "../../../context/AuthContext";
import { apiRequest, errorMessage } from "../../../lib/api";
import { Award, User, LogOut, AlertCircle, Loader2, Info, Home, BookOpen, CalendarClock, CalendarDays, History, KeyRound, Menu } from "lucide-react";

interface PortalSubjectResult {
  subject?: string; subjectCode?: string; subjectName?: string; credits?: number | null; totalMarks?: number | null; maxMarks?: number | null;
  percent?: number | null; grade?: string | null; gradePoint?: number | null; isPass?: boolean | null; incomplete?: boolean;
}
interface PortalExaminationResult {
  examination: string; publishedAt: string; version: number; current: boolean; superseded: boolean; sgpa?: number | null;
  allPoliciesConfirmed?: boolean; subjects?: PortalSubjectResult[];
}
interface PortalResponse { cadet: { id: string; academyNumber: string; fullName: string }; results: PortalExaminationResult[]; cgpa: number | null }
interface Profile {
  id: string; academyNumber: string; fullName: string; fullNameHindi: string | null; status: string;
  squadron: string | null; course: string | null; currentClass: { code: string; name: string } | null; resultsUnlocked: boolean;
}

/** The cadet's own self-service layout: no administrative sidebar, no staff modules. */
const SECTIONS = [
  { id: "home", label: "Home", icon: Home },
  { id: "profile", label: "My Profile", icon: User },
  { id: "subjects", label: "My Subjects", icon: BookOpen },
  { id: "timetable", label: "My Timetable", icon: CalendarClock },
  { id: "schedule", label: "Examination Schedule", icon: CalendarDays },
  { id: "results", label: "My Results", icon: Award },
  { id: "history", label: "Result History", icon: History },
] as const;
type SectionId = (typeof SECTIONS)[number]["id"];

const card = "bg-[#FCF9F5] rounded-2xl border border-[#E8DEC8] shadow-sm";

const Unavailable: React.FC<{ title: string; text: string }> = ({ title, text }) => (
  <div className={`${card} p-10 text-center space-y-2`}>
    <Info className="w-8 h-8 text-[#7A1526]/70 mx-auto" />
    <h3 className="text-sm font-serif font-bold text-[#2A1810]">{title}</h3>
    <p className="text-xs text-[#7A6451] max-w-md mx-auto">{text}</p>
  </div>
);

const ResultCard: React.FC<{ r: PortalExaminationResult }> = ({ r }) => (
  <div className={`${card} overflow-hidden`}>
    {r.allPoliciesConfirmed === false && (
      <div className="bg-amber-50 border-b border-amber-200 px-4 py-2.5 text-xs text-amber-900 flex items-center gap-2">
        <Info className="w-4 h-4 text-amber-700 shrink-0" />
        <span><strong>Provisional Notice:</strong> Compiled using a grading policy pending final NDA confirmation.</span>
      </div>
    )}
    <div className="p-4 sm:p-5 border-b border-[#E8DEC8] flex flex-wrap items-center justify-between gap-3 text-xs bg-white/50">
      <div>
        <span className="font-semibold text-[#2A1810]">{r.examination}</span>
        <span className="text-[#7A6451] ml-2">• Published: {new Date(r.publishedAt).toLocaleDateString()} • v{r.version}</span>
      </div>
      <div className="flex items-center gap-4">
        <div>
          <span className="text-[#7A6451]">Term SGPA: </span>
          <span className="font-bold text-base text-[#7A1526]">{r.sgpa !== null && r.sgpa !== undefined ? r.sgpa.toFixed(2) : "—"}</span>
        </div>
        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${r.superseded ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"}`}>{r.superseded ? "SUPERSEDED" : "PUBLISHED"}</span>
      </div>
    </div>
    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse text-xs">
        <thead>
          <tr className="bg-[#FAF6EE] text-[#5C4533] font-bold border-b border-[#E8DEC8]">
            <th className="py-2.5 px-4">Subject</th><th className="py-2.5 px-4 text-center w-24">Percentage</th><th className="py-2.5 px-4 text-center w-20">Grade</th><th className="py-2.5 px-4 text-center w-24">Grade Points</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#EFE5D4] text-[#2A1810]">
          {(r.subjects ?? []).length === 0 ? (
            <tr><td colSpan={4} className="py-6 px-4 text-center text-[#7A6451]">No subject breakdown included in this publication payload.</td></tr>
          ) : (
            (r.subjects ?? []).map((sub, i) => (
              <tr key={`${sub.subject ?? sub.subjectCode ?? i}`} className="hover:bg-[#F6EFE5]">
                <td className="py-3 px-4 font-mono font-bold text-[#7A1526]">{sub.subject ?? sub.subjectCode ?? "—"}{sub.subjectName ? <span className="ml-2 font-sans font-normal text-[#2A1810]">{sub.subjectName}</span> : null}</td>
                <td className="py-3 px-4 text-center font-mono">{sub.percent !== null && sub.percent !== undefined ? `${sub.percent}%` : sub.totalMarks ?? "—"}</td>
                <td className="py-3 px-4 text-center font-mono font-bold text-[#7A1526] text-sm">{sub.incomplete ? "INC" : sub.grade ?? "—"}</td>
                <td className="py-3 px-4 text-center font-mono font-semibold">{sub.gradePoint ?? "—"}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  </div>
);

const KeyGate: React.FC<{ onUnlocked: () => void }> = ({ onUnlocked }) => {
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await apiRequest("/api/v1/portal/redeem", { method: "POST", body: JSON.stringify({ key: key.trim() }) });
      setKey("");
      onUnlocked();
    } catch (x) {
      setErr(errorMessage(x, "The access key could not be verified"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className={`${card} p-6 max-w-md mx-auto space-y-3`} autoComplete="off">
      <div className="flex items-center gap-2 text-[#7A1526] font-serif font-bold"><KeyRound className="w-5 h-5" /> Result access key required</div>
      <p className="text-xs text-[#7A6451]">Enter the single-use key issued to you by the Examination Branch to view your published results.</p>
      {err && <div role="alert" className="text-xs rounded-lg border border-red-300 bg-red-50 text-red-800 p-2.5 flex gap-2"><AlertCircle className="w-4 h-4 shrink-0" />{err}</div>}
      <label htmlFor="cadet-key" className="block text-xs font-medium text-[#5C4533]">Access key</label>
      <input id="cadet-key" value={key} onChange={(e) => setKey(e.target.value)} autoComplete="off" spellCheck={false} placeholder="XXXX-XXXX-XXXX" className="w-full h-11 rounded-lg border border-[#D9CBB8] bg-white px-3 font-mono text-sm uppercase tracking-wider" />
      <button type="submit" disabled={busy || key.trim().length < 6} className="w-full h-11 rounded-lg bg-[#7A1526] text-white text-sm font-semibold disabled:opacity-60 inline-flex items-center justify-center gap-2">
        {busy && <Loader2 className="w-4 h-4 animate-spin" />} Unlock my results
      </button>
    </form>
  );
};

export const CadetPortalPage: React.FC = () => {
  const { user, logout } = useAuth();
  const { section } = useParams<{ section?: string }>();
  const active: SectionId = (SECTIONS.find((s) => s.id === section)?.id ?? "home") as SectionId;
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileErr, setProfileErr] = useState<string | null>(null);
  const [results, setResults] = useState<PortalResponse | null>(null);
  const [resultsErr, setResultsErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [navOpen, setNavOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const p = await apiRequest<Profile>("/api/v1/portal/profile");
      setProfile(p);
      setProfileErr(null);
      if (p.resultsUnlocked) {
        try {
          setResults(await apiRequest<PortalResponse>("/api/v1/portal/results"));
          setResultsErr(null);
        } catch (e) {
          setResults(null);
          setResultsErr(errorMessage(e));
        }
      } else {
        setResults(null);
      }
    } catch (e) {
      setProfileErr(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  if (section && !SECTIONS.some((s) => s.id === section)) return <Navigate to="/cadet-portal" replace />;
  const unlocked = !!profile?.resultsUnlocked;
  const current = results?.results.filter((r) => r.current) ?? [];

  const resultsBody = (list: PortalExaminationResult[], emptyText: string) =>
    !unlocked ? <KeyGate onUnlocked={() => void load()} /> : resultsErr ? (
      <div role="alert" className={`${card} p-5 text-xs text-red-700`}>{resultsErr}</div>
    ) : list.length === 0 ? (
      <Unavailable title="No published results" text={emptyText} />
    ) : (
      <div className="space-y-4">{list.map((r) => <ResultCard key={`${r.examination}-${r.version}`} r={r} />)}</div>
    );

  const body = () => {
    if (loading && !profile) return <div className={`${card} p-12 text-center`}><Loader2 className="w-8 h-8 animate-spin text-[#7A1526] mx-auto" /></div>;
    if (profileErr) return <div role="alert" className={`${card} p-6 text-sm text-red-700`}>{profileErr}</div>;
    switch (active) {
      case "profile":
        return (
          <div className={`${card} p-6 max-w-xl`}>
            <dl className="grid grid-cols-[150px_1fr] gap-y-3 text-sm">
              <dt className="text-[#7A6451]">Name</dt><dd className="font-semibold text-[#2A1810]">{profile?.fullName}</dd>
              {profile?.fullNameHindi && (<><dt className="text-[#7A6451]">Name (Hindi)</dt><dd lang="hi">{profile.fullNameHindi}</dd></>)}
              <dt className="text-[#7A6451]">Academy Number</dt><dd className="font-mono">{profile?.academyNumber}</dd>
              <dt className="text-[#7A6451]">Course</dt><dd>{profile?.course ?? "—"}</dd>
              <dt className="text-[#7A6451]">Squadron</dt><dd>{profile?.squadron ?? "—"}</dd>
              <dt className="text-[#7A6451]">Class</dt><dd>{profile?.currentClass ? `${profile.currentClass.code} — ${profile.currentClass.name}` : "Not yet allotted"}</dd>
              <dt className="text-[#7A6451]">Status</dt><dd>{profile?.status}</dd>
            </dl>
          </div>
        );
      case "subjects":
        return <Unavailable title="My Subjects" text="Your subject list will appear here once the Academic Branch publishes it for your class." />;
      case "timetable":
        return <Unavailable title="My Timetable" text="Your class timetable will appear here once it is published." />;
      case "schedule":
        return <Unavailable title="Examination Schedule" text="Your examination schedule will appear here once the Examination Branch publishes it." />;
      case "results":
        return resultsBody(current, "No examination results have been published for you yet, or your result is held pending administrative release.");
      case "history":
        return resultsBody(results?.results ?? [], "No published result history is available.");
      default:
        return (
          <div className="space-y-4">
            <div className={`${card} p-5 sm:p-6 flex flex-col sm:flex-row items-center justify-between gap-5`}>
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-[#7A1526]/10 border border-[#7A1526]/30 flex items-center justify-center text-[#7A1526]"><User className="w-7 h-7" /></div>
                <div>
                  <h2 className="text-lg font-serif font-bold text-[#2A1810]">{profile?.fullName}</h2>
                  <p className="text-xs text-[#7A6451] font-mono">Academy No.: {profile?.academyNumber}</p>
                </div>
              </div>
              <div className="text-center">
                <span className="block text-[11px] text-[#7A6451] uppercase font-semibold">Cumulative CGPA</span>
                <span className="text-2xl font-serif font-bold text-[#7A1526]">{unlocked ? (results?.cgpa != null ? results.cgpa.toFixed(2) : "Pending") : "Locked"}</span>
              </div>
            </div>
            {!unlocked && <KeyGate onUnlocked={() => void load()} />}
          </div>
        );
    }
  };

  const title = SECTIONS.find((s) => s.id === active)!.label;
  return (
    <div className="min-h-screen bg-[#F5EDE1] flex flex-col font-sans">
      <header className="bg-gradient-to-r from-[#4A0E17] via-[#5A141F] to-[#3D0C14] text-white px-4 sm:px-6 py-3 shadow-lg border-b border-[#761C2C]/60 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button type="button" className="md:hidden p-1.5 rounded-lg border border-[#C5A059]/40" aria-label="Menu" onClick={() => setNavOpen(!navOpen)}><Menu className="w-5 h-5" /></button>
          <img src="/assets/nda-crest.png" alt="NDA Crest" className="h-9 w-auto" />
          <div>
            <h1 className="font-serif font-bold text-sm sm:text-base text-[#F7EFE4] tracking-wide">Cadet Portal</h1>
            <p className="font-serif italic text-[11px] text-[#D4AF37]">National Defence Academy, Khadakwasla, Pune</p>
          </div>
        </div>
        <div className="text-right text-xs">
          <span className="block font-semibold text-[#F7EFE4]">{profile?.fullName || user?.displayName}</span>
          <span className="block text-[#D4AF37] font-mono">{profile?.academyNumber}</span>
        </div>
      </header>
      <div className="flex-1 flex min-h-0">
        <nav aria-label="Cadet navigation" className={`${navOpen ? "block" : "hidden"} md:block w-56 shrink-0 bg-[#4A0E17] text-[#F3E8DA] py-3 px-2 space-y-0.5`}>
          {SECTIONS.map((s) => {
            const Icon = s.icon;
            const on = active === s.id;
            return (
              <Link key={s.id} to={s.id === "home" ? "/cadet-portal" : `/cadet-portal/${s.id}`} onClick={() => setNavOpen(false)} aria-current={on ? "page" : undefined} className={`flex items-center gap-3 h-10 px-3 rounded-lg text-[13.5px] ${on ? "bg-[#81182E] text-white font-semibold" : "hover:bg-[#5C1523]"}`}>
                <Icon className="w-[17px] h-[17px]" strokeWidth={1.7} />{s.label}
              </Link>
            );
          })}
          <button type="button" onClick={() => void logout()} className="w-full flex items-center gap-3 h-10 px-3 rounded-lg text-[13.5px] hover:bg-[#5C1523] text-left"><LogOut className="w-[17px] h-[17px]" strokeWidth={1.7} />Sign Out</button>
        </nav>
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-5xl w-full mx-auto space-y-4">
          <h2 className="font-serif font-bold text-xl text-[#2A1810]">{title}</h2>
          {body()}
          <div className="bg-[#FAF6EE] rounded-xl border border-[#E8DEC8] p-4 text-xs text-[#7A6451] flex items-start gap-3">
            <Award className="w-4 h-4 text-[#7A1526] shrink-0 mt-0.5" />
            <p className="leading-relaxed">This portal shows only your own published records. Official signed transcripts must be collected from the Academic Branch.</p>
          </div>
        </main>
      </div>
      <footer className="py-3 text-center border-t border-[#E8DEC8] text-xs text-[#8C735D]">Developed by SLOG Solutions Pvt. Ltd. • NDA Academic Command</footer>
    </div>
  );
};

export default CadetPortalPage;
