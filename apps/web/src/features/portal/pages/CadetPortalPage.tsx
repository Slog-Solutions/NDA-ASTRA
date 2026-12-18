import React, { useCallback, useEffect, useState } from "react";
import { Navigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  Award,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  History,
  Info,
  KeyRound,
  Loader2,
  Lock,
  Printer,
  ShieldCheck,
  User,
} from "lucide-react";
import { apiRequest, errorMessage } from "../../../lib/api";
import {
  CADET_SECTIONS,
  CadetPortalShell,
  type CadetSectionId,
} from "../components/CadetPortalShell";
import {
  cadetCard,
  CadetEmptyState,
  CadetLoadingState,
  CadetPageHeader,
  CadetStatCard,
  CadetWelcomeBanner,
} from "../components/CadetComponents";
import { HomeAcademics, MyExams, MySubjects, MyTimetable } from "./CadetAcademic";

interface PortalSubjectResult {
  subject?: string;
  subjectCode?: string;
  subjectName?: string;
  credits?: number | null;
  totalMarks?: number | null;
  maxMarks?: number | null;
  percent?: number | null;
  grade?: string | null;
  gradePoint?: number | null;
  isPass?: boolean | null;
  incomplete?: boolean;
}

interface PortalExaminationResult {
  examination: string;
  publishedAt: string;
  version: number;
  current: boolean;
  superseded: boolean;
  sgpa?: number | null;
  cgpa?: number | null;
  incomplete?: boolean;
  allPoliciesConfirmed?: boolean;
  subjects?: PortalSubjectResult[];
}

interface PortalResponse {
  cadet: { id: string; academyNumber: string; fullName: string };
  results: PortalExaminationResult[];
  cgpa: number | null;
}

interface Profile {
  id: string;
  academyNumber: string;
  fullName: string;
  fullNameHindi: string | null;
  status: string;
  squadron: string | null;
  course: string | null;
  currentClass: { code: string; name: string } | null;
  resultsUnlocked: boolean;
}

/* ─────────────────────────── RESULT ACCESS KEY GATE ─────────────────────────── */

const KeyGate: React.FC<{ onUnlocked: () => void; title?: string }> = ({
  onUnlocked,
  title = "Result Access Key Required",
}) => {
  const [key, setKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await apiRequest("/api/v1/portal/redeem", {
        method: "POST",
        body: JSON.stringify({ key: key.trim() }),
      });
      setKey("");
      onUnlocked();
    } catch (x) {
      setErr(errorMessage(x, "The access key could not be verified."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto py-2">
      <form
        onSubmit={submit}
        className={`${cadetCard} overflow-hidden`}
        autoComplete="off"
      >
        <div className="bg-gradient-to-r from-[#3D0D19] to-[#50131E] px-6 py-4 text-white flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#C5A059]/20 border border-[#C5A059]/50 flex items-center justify-center text-[#E9C25A] shrink-0">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-serif font-bold text-base text-[#FAF6EE]">{title}</h2>
            <p className="text-[11.5px] text-[#E8D9C2]">
              Protected academic record &bull; Result Access Key verification
            </p>
          </div>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-xs text-[#5C4533] dark:text-[#C5B3A3] leading-relaxed">
            Published grades, SGPA, and CGPA are protected until verified. Enter the Result Access
            Key issued to you by the Examination Branch to unlock your results for this session.
          </p>

          {err && (
            <div
              role="alert"
              className="text-xs rounded-lg border border-red-300 bg-red-50 text-red-800 p-3 flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{err}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="cadet-key"
              className="block text-xs font-semibold text-[#5C4533] dark:text-[#C5B3A3] mb-1.5"
            >
              Result Access Key
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-[#8C7A6B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="cadet-key"
                type={showKey ? "text" : "password"}
                value={key}
                onChange={(e) => setKey(e.target.value)}
                autoComplete="off"
                spellCheck={false}
                placeholder="Enter access key"
                className="w-full h-11 rounded-lg border border-[#D5C6B5] dark:border-[#4A3B33] bg-white dark:bg-[#2A201C] pl-9 pr-10 font-mono text-sm uppercase tracking-wider text-[#231A17] dark:text-[#F5EDE1] placeholder-[#8C7A6B] focus:outline-none focus:border-[#7A1526] focus:ring-2 focus:ring-[#C5A059]/40"
              />
              <button
                type="button"
                onClick={() => setShowKey((s) => !s)}
                aria-label={showKey ? "Hide access key" : "Show access key"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded text-[#7A6451] hover:text-[#7A1526]"
              >
                {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={busy || key.trim().length < 6}
            className="w-full h-11 rounded-lg bg-[#7A1526] hover:bg-[#8A1A2E] text-white text-sm font-semibold shadow-sm disabled:opacity-60 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2 transition-colors"
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            Unlock Published Results
          </button>

          <p className="text-[11px] text-[#7A6451] dark:text-[#B8A99A] flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#7A1526] dark:text-[#E9C25A] shrink-0" />
            Your Result Access Key is entered each time you sign in. A permanent or time-limited key can be used again on later visits until it expires, or is withdrawn or replaced by the Examination Branch. A legacy single-use key works once.
          </p>
        </div>
      </form>
    </div>
  );
};

/* ─────────────────────────── DIGITAL GRADE SHEET CARD ─────────────────────────── */

const ResultGradeSheet: React.FC<{
  r: PortalExaminationResult;
  profile: Profile | null;
}> = ({ r, profile }) => (
  <article className={`${cadetCard} overflow-hidden`}>
    {r.allPoliciesConfirmed === false && (
      <div className="bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-700/60 px-5 py-2.5 text-xs text-amber-950 dark:text-amber-100 flex items-center gap-2">
        <Info className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
        <span>
          <strong>Provisional UAT Policy Notice:</strong> Compiled using an illustrative UAT grading
          policy pending final NDA Academic Council confirmation.
        </span>
      </div>
    )}

    {/* Institutional Grade Sheet Header */}
    <div className="p-5 border-b border-[#E8DDCE] dark:border-[#3A2C26] bg-[#FAF6EE] dark:bg-[#1E1614] flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-3.5">
        <img src="/assets/nda-crest.png" alt="NDA Crest" className="h-11 w-auto object-contain" />
        <div>
          <p className="text-[10.5px] uppercase tracking-[0.14em] font-semibold text-[#7A1526] dark:text-[#E9C25A]">
            National Defence Academy, Khadakwasla, Pune
          </p>
          <h3 className="font-serif font-bold text-lg text-[#231A17] dark:text-[#F5EDE1]">
            {r.examination}
          </h3>
          <p className="text-xs text-[#6B5B51] dark:text-[#B8A99A]">
            {profile?.fullName} &bull; Acad. No.{" "}
            <span className="font-mono font-semibold">{profile?.academyNumber}</span>
            {profile?.course ? ` · ${profile.course}` : ""}
            {" · "}Published {new Date(r.publishedAt).toLocaleDateString()} &bull; v{r.version}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <div className="text-right">
          <span className="block text-[11px] uppercase tracking-wider text-[#7A6451] dark:text-[#B8A99A] font-semibold">
            Term SGPA
          </span>
          <span className="text-2xl font-serif font-bold text-[#7A1526] dark:text-[#E9C25A] tabular-nums">
            {r.sgpa !== null && r.sgpa !== undefined ? r.sgpa.toFixed(2) : "—"}
          </span>
        </div>
        <span
          className={`px-3 py-1 rounded-full text-[11px] font-bold border ${r.superseded
            ? "bg-amber-100 text-amber-900 border-amber-200"
            : "bg-[#E6F4EA] text-[#137333] border-[#CEEAD6]"
            }`}
        >
          {r.superseded ? "SUPERSEDED" : "PUBLISHED"}
        </span>
      </div>
    </div>

    {/* Subject-Wise Grade Table */}
    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse text-xs">
        <thead>
          <tr className="bg-[#50131E] text-[#FAF6EE] uppercase tracking-wider text-[11px]">
            <th className="py-3 px-4 font-semibold">Subject</th>
            <th className="py-3 px-4 font-semibold text-center w-24">Credits</th>
            <th className="py-3 px-4 font-semibold text-center w-28">Marks / %</th>
            <th className="py-3 px-4 font-semibold text-center w-24">Grade</th>
            <th className="py-3 px-4 font-semibold text-center w-28">Grade Points</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#EFE5D4] dark:divide-[#332622] text-[#231A17] dark:text-[#F5EDE1]">
          {(r.subjects ?? []).length === 0 ? (
            <tr>
              <td colSpan={5} className="py-8 px-4 text-center text-[#7A6451] dark:text-[#B8A99A]">
                No subject breakdown was included in this publication payload.
              </td>
            </tr>
          ) : (
            (r.subjects ?? []).map((sub, i) => (
              <tr
                key={`${sub.subject ?? sub.subjectCode ?? i}`}
                className="hover:bg-[#F6EFE5]/70 dark:hover:bg-[#2A201C]"
              >
                <td className="py-3 px-4">
                  <span className="font-mono font-bold text-[#7A1526] dark:text-[#E9C25A]">
                    {sub.subject ?? sub.subjectCode ?? "—"}
                  </span>
                  {sub.subjectName && (
                    <span className="ml-2 font-sans font-medium text-[#231A17] dark:text-[#F5EDE1]">
                      {sub.subjectName}
                    </span>
                  )}
                </td>
                <td className="py-3 px-4 text-center font-mono">
                  {sub.credits !== null && sub.credits !== undefined ? sub.credits : "—"}
                </td>
                <td className="py-3 px-4 text-center font-mono">
                  {sub.percent !== null && sub.percent !== undefined
                    ? `${sub.percent}%`
                    : sub.totalMarks !== null && sub.totalMarks !== undefined
                      ? `${sub.totalMarks}${sub.maxMarks ? ` / ${sub.maxMarks}` : ""}`
                      : "—"}
                </td>
                <td className="py-3 px-4 text-center">
                  <span className="inline-flex items-center justify-center min-w-9 px-2 py-0.5 rounded bg-[#FAF6EE] dark:bg-[#2A201C] border border-[#E8DDCE] dark:border-[#3A2C26] font-mono font-bold text-[#7A1526] dark:text-[#E9C25A]">
                    {sub.incomplete ? "INC" : sub.grade ?? "—"}
                  </span>
                </td>
                <td className="py-3 px-4 text-center font-mono font-semibold">
                  {sub.gradePoint !== null && sub.gradePoint !== undefined ? sub.gradePoint : "—"}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  </article>
);

/* ─────────────────────────── MAIN CADET PORTAL PAGE ─────────────────────────── */

export const CadetPortalPage: React.FC = () => {
  const { section } = useParams<{ section?: string }>();
  const active: CadetSectionId = (CADET_SECTIONS.find((s) => s.id === section)?.id ?? "home") as CadetSectionId;

  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileErr, setProfileErr] = useState<string | null>(null);
  const [results, setResults] = useState<PortalResponse | null>(null);
  const [resultsErr, setResultsErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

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

  useEffect(() => {
    void load();
  }, [load]);

  if (section && !CADET_SECTIONS.some((s) => s.id === section)) {
    return <Navigate to="/cadet-portal" replace />;
  }

  const unlocked = !!profile?.resultsUnlocked;
  const current = results?.results.filter((r) => r.current) ?? [];

  const renderProfile = () => (
    <div className="space-y-5">
      <CadetPageHeader
        icon={<User />}
        title="My Profile"
        subtitle="Official cadet identity and academic enrollment record (read-only)."
      />

      {/* Profile Identity Header Card */}
      <section className={`${cadetCard} p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4`}>
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#7A1526] to-[#3D0D19] text-[#F0BE48] font-serif font-bold text-xl flex items-center justify-center shrink-0 shadow-sm border border-[#C5A059]/40">
            {(profile?.fullName ?? "C")
              .split(/\s+/)
              .filter(Boolean)
              .slice(0, 2)
              .map((w) => w[0]!.toUpperCase())
              .join("")}
          </div>
          <div className="min-w-0">
            <h2 className="font-serif font-bold text-xl text-[#231A17] dark:text-[#F5EDE1] truncate">
              {profile?.fullName}
            </h2>
            {profile?.fullNameHindi && (
              <p lang="hi" className="text-base font-semibold text-[#5C4533] dark:text-[#E9C25A] mt-0.5 leading-snug">
                {profile.fullNameHindi}
              </p>
            )}
            <p className="text-xs font-mono text-[#7A6451] dark:text-[#B8A99A] mt-1">
              Academy Number: <strong className="text-[#231A17] dark:text-[#F5EDE1]">{profile?.academyNumber}</strong>
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#E6F4EA] text-[#137333] border border-[#CEEAD6] self-start sm:self-center">
          <CheckCircle2 className="w-3.5 h-3.5" />
          {profile?.status ?? "ACTIVE"}
        </span>
      </section>

      {/* Personal & Academic Information Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className={`${cadetCard} p-5 space-y-4`} aria-label="Personal information">
          <h3 className="font-serif font-bold text-base text-[#231A17] dark:text-[#F5EDE1] pb-2.5 border-b border-[#E8DDCE] dark:border-[#3A2C26]">
            Personal Information
          </h3>
          <dl className="grid grid-cols-1 sm:grid-cols-[160px_1fr] gap-y-3 gap-x-4 text-sm">
            <dt className="text-[#7A6451] dark:text-[#B8A99A]">Full Name (English)</dt>
            <dd className="font-semibold text-[#231A17] dark:text-[#F5EDE1]">{profile?.fullName}</dd>

            <dt className="text-[#7A6451] dark:text-[#B8A99A]">Full Name (Hindi)</dt>
            <dd lang="hi" className="font-semibold text-[#231A17] dark:text-[#F5EDE1]">
              {profile?.fullNameHindi || "Not recorded"}
            </dd>

            <dt className="text-[#7A6451] dark:text-[#B8A99A]">Academy Number</dt>
            <dd className="font-mono font-semibold text-[#231A17] dark:text-[#F5EDE1]">
              {profile?.academyNumber}
            </dd>

            <dt className="text-[#7A6451] dark:text-[#B8A99A]">Registration Status</dt>
            <dd className="font-medium text-[#231A17] dark:text-[#F5EDE1]">{profile?.status}</dd>
          </dl>
        </section>

        <section className={`${cadetCard} p-5 space-y-4`} aria-label="Academic information">
          <h3 className="font-serif font-bold text-base text-[#231A17] dark:text-[#F5EDE1] pb-2.5 border-b border-[#E8DDCE] dark:border-[#3A2C26]">
            Academic Information
          </h3>
          <dl className="grid grid-cols-1 sm:grid-cols-[160px_1fr] gap-y-3 gap-x-4 text-sm">
            <dt className="text-[#7A6451] dark:text-[#B8A99A]">Course / Batch</dt>
            <dd className="font-semibold text-[#231A17] dark:text-[#F5EDE1]">
              {profile?.course ?? "Not assigned"}
            </dd>

            <dt className="text-[#7A6451] dark:text-[#B8A99A]">Squadron</dt>
            <dd className="font-medium text-[#231A17] dark:text-[#F5EDE1]">
              {profile?.squadron ?? "Not assigned"}
            </dd>

            <dt className="text-[#7A6451] dark:text-[#B8A99A]">Assigned Class</dt>
            <dd className="font-medium text-[#231A17] dark:text-[#F5EDE1]">
              {profile?.currentClass
                ? `${profile.currentClass.code} — ${profile.currentClass.name}`
                : "Not yet allotted"}
            </dd>

            <dt className="text-[#7A6451] dark:text-[#B8A99A]">Result Access</dt>
            <dd className="font-medium text-[#231A17] dark:text-[#F5EDE1]">
              {profile?.resultsUnlocked ? "Unlocked for current session" : "Locked (Access key required)"}
            </dd>
          </dl>
        </section>
      </div>
    </div>
  );

  const renderResultsSection = (mode: "results" | "history") => {
    const list = mode === "results" ? current : results?.results ?? [];
    const headerTitle = mode === "results" ? "My Results" : "Result History";
    const headerSub =
      mode === "results"
        ? "Official published term grade sheet and SGPA/CGPA summary."
        : "Chronological record of published semester examination results.";

    return (
      <div className="space-y-5">
        <CadetPageHeader
          icon={mode === "results" ? <Award /> : <History />}
          title={headerTitle}
          subtitle={headerSub}
          actions={
            unlocked && list.length > 0 ? (
              <button
                type="button"
                onClick={() => window.print()}
                className="h-9 inline-flex items-center gap-1.5 px-3.5 rounded-lg bg-[#C5A059] hover:bg-[#D4AF37] text-[#2A070F] text-xs font-bold shadow-sm transition-colors print:hidden"
              >
                <Printer className="w-4 h-4" /> Print Grade Sheet
              </button>
            ) : undefined
          }
        />

        {!unlocked ? (
          <KeyGate
            onUnlocked={() => void load()}
            title={
              mode === "results"
                ? "Unlock Published Results"
                : "Unlock Result History"
            }
          />
        ) : resultsErr ? (
          <CadetEmptyState
            error
            title="Could not load published results"
            description={resultsErr}
            onRetry={() => void load()}
          />
        ) : list.length === 0 ? (
          <CadetEmptyState
            icon={<Award className="w-6 h-6" />}
            title="No Published Results"
            description={
              mode === "results"
                ? "No examination results have been published for you yet, or your result is held pending administrative release."
                : "No published result history is available yet."
            }
          />
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <CadetStatCard
                title="Latest Term SGPA"
                value={
                  list[0]?.sgpa !== null && list[0]?.sgpa !== undefined
                    ? list[0].sgpa.toFixed(2)
                    : "—"
                }
                sub={list[0]?.examination ?? "Published term"}
                icon={<Award />}
              />
              <CadetStatCard
                title="Cumulative CGPA"
                value={results?.cgpa !== null && results?.cgpa !== undefined ? results.cgpa.toFixed(2) : "Pending"}
                sub="Across published terms"
                icon={<GraduationCap />}
                iconBg="bg-gradient-to-br from-[#C59326] to-[#9E7316]"
              />
              <CadetStatCard
                title="Published Records"
                value={list.length}
                sub={mode === "results" ? "Current publication(s)" : "Total published releases"}
                icon={<History />}
                iconBg="bg-gradient-to-br from-[#2B5D47] to-[#1D4031]"
              />
            </div>

            {mode === "history" && (
              <section className={`${cadetCard} overflow-hidden`} aria-label="Semester history summary">
                <div className="px-5 py-3.5 border-b border-[#E8DDCE] dark:border-[#3A2C26] bg-[#FAF6EE] dark:bg-[#1E1614]">
                  <h2 className="font-serif font-bold text-base text-[#231A17] dark:text-[#F5EDE1]">
                    Published Semester Summary
                  </h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#50131E] text-[#FAF6EE] uppercase tracking-wider text-[11px]">
                        <th className="py-3 px-4 font-semibold">Examination / Term</th>
                        <th className="py-3 px-4 font-semibold">Published Date</th>
                        <th className="py-3 px-4 font-semibold text-center">Version</th>
                        <th className="py-3 px-4 font-semibold text-center">SGPA</th>
                        <th className="py-3 px-4 font-semibold text-center">CGPA</th>
                        <th className="py-3 px-4 font-semibold text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFE5D4] dark:divide-[#332622] text-[#231A17] dark:text-[#F5EDE1]">
                      {list.map((r) => (
                        <tr key={`${r.examination}-${r.version}`} className="hover:bg-[#F6EFE5]/70 dark:hover:bg-[#2A201C]">
                          <td className="py-3 px-4 font-semibold">{r.examination}</td>
                          <td className="py-3 px-4 font-mono">
                            {new Date(r.publishedAt).toLocaleDateString()}
                          </td>
                          <td className="py-3 px-4 text-center font-mono">v{r.version}</td>
                          <td className="py-3 px-4 text-center font-serif font-bold text-sm text-[#7A1526] dark:text-[#E9C25A]">
                            {r.sgpa !== null && r.sgpa !== undefined ? r.sgpa.toFixed(2) : "—"}
                          </td>
                          <td className="py-3 px-4 text-center font-mono">
                            {r.cgpa !== null && r.cgpa !== undefined ? r.cgpa.toFixed(2) : "—"}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold border ${r.superseded
                                ? "bg-amber-100 text-amber-900 border-amber-200"
                                : "bg-[#E6F4EA] text-[#137333] border-[#CEEAD6]"
                                }`}
                            >
                              {r.superseded ? "SUPERSEDED" : "PUBLISHED"}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            <div className="space-y-4">
              {list.map((r) => (
                <ResultGradeSheet key={`${r.examination}-${r.version}`} r={r} profile={profile} />
              ))}
            </div>
          </>
        )}
      </div>
    );
  };

  const renderBody = () => {
    if (loading && !profile) return <CadetLoadingState label="Loading Cadet Portal…" />;
    if (profileErr) {
      return (
        <CadetEmptyState
          error
          title="Unable to Load Cadet Profile"
          description={profileErr}
          onRetry={() => void load()}
        />
      );
    }

    switch (active) {
      case "profile":
        return renderProfile();
      case "subjects":
        return <MySubjects />;
      case "timetable":
        return <MyTimetable />;
      case "schedule":
        return <MyExams />;
      case "results":
        return renderResultsSection("results");
      case "history":
        return renderResultsSection("history");
      default:
        return (
          <div className="space-y-5">
            <CadetWelcomeBanner
              fullName={profile?.fullName ?? "Cadet"}
              academyNumber={profile?.academyNumber ?? "—"}
              course={profile?.course}
              classCode={profile?.currentClass?.code}
              className={profile?.currentClass?.name}
              squadron={profile?.squadron}
            />
            <HomeAcademics courseLabel={profile?.course} />
          </div>
        );
    }
  };

  return (
    <CadetPortalShell
      activeSection={active}
      cadetName={profile?.fullName}
      academyNumber={profile?.academyNumber}
      courseLabel={profile?.course}
    >
      {renderBody()}

      <div className="bg-[#FAF6EE] dark:bg-[#1E1614] rounded-xl border border-[#E8DDCE] dark:border-[#3A2C26] px-4 py-3 text-xs text-[#6B5B51] dark:text-[#B8A99A] flex items-start gap-2.5 mt-auto">
        <Award className="w-4 h-4 text-[#7A1526] dark:text-[#E9C25A] shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          This portal displays only your own authorized, published academic records. Official signed
          transcripts and certificates must be collected from the Academic Branch.
        </p>
      </div>
    </CadetPortalShell>
  );
};

export default CadetPortalPage;
