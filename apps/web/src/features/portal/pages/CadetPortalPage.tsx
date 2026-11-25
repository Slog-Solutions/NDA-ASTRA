import React, { useState, useEffect, useCallback } from "react";
import { useAuth } from "../../../context/AuthContext";
import { apiRequest, errorMessage } from "../../../lib/api";
import { Award, User, LogOut, AlertCircle, Loader2, RefreshCw, Info } from "lucide-react";

interface PortalSubjectResult {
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
  totalCredits?: number | null;
  allPoliciesConfirmed?: boolean;
  subjects?: PortalSubjectResult[];
}

interface PortalResponse {
  cadet: {
    id: string;
    academyNumber: string;
    fullName: string;
  };
  results: PortalExaminationResult[];
  cgpa: number | null;
}

export const CadetPortalPage: React.FC = () => {
  const { user, logout } = useAuth();
  const [data, setData] = useState<PortalResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedIdx, setSelectedIdx] = useState<number>(0);

  const loadPortalResults = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<PortalResponse>("/api/v1/portal/results");
      setData(res);
      setSelectedIdx(0);
    } catch (err) {
      setError(errorMessage(err));
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPortalResults();
  }, [loadPortalResults]);

  const results = data?.results ?? [];
  const currentResult = results[selectedIdx] ?? null;

  return (
    <div className="min-h-screen bg-[#F5EDE1] dark:bg-[#140D0C] flex flex-col font-sans transition-colors duration-200">
      {/* Cadet Top Header (Clean, Institutional, Zero Administrative Menus) */}
      <header className="bg-gradient-to-r from-[#4A0E17] via-[#5A141F] to-[#3D0C14] text-white px-6 py-4 shadow-lg border-b border-[#761C2C]/60 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <img src="/assets/nda-crest.png" alt="NDA Crest" className="h-10 w-auto" />
          <div>
            <h1 className="font-serif font-bold text-base text-[#F7EFE4] tracking-wide">
              Cadet Academic Result Portal
            </h1>
            <p className="font-serif italic text-xs text-[#D4AF37]">
              National Defence Academy, Khadakwasla, Pune
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right hidden sm:block">
            <span className="block text-xs font-semibold text-[#F7EFE4]">
              {data?.cadet.fullName || user?.displayName || user?.username}
            </span>
            <span className="block text-[11px] text-[#D4AF37] font-mono">
              {data?.cadet.academyNumber || user?.username}
            </span>
          </div>
          <button
            onClick={logout}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-[#C5A059]/40 bg-black/20 hover:bg-[#7A1526] text-white flex items-center gap-1.5 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        </div>
      </header>

      {/* Main Cadet View Canvas */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-5xl w-full mx-auto space-y-6">
        {loading ? (
          <div className="bg-[#FCF9F5] rounded-2xl border border-[#E8DEC8] p-12 text-center space-y-3">
            <Loader2 className="w-8 h-8 animate-spin text-[#7A1526] mx-auto" />
            <p className="text-xs font-semibold text-[#5C4533]">
              Retrieving published academic records...
            </p>
          </div>
        ) : error ? (
          <div className="bg-[#FCF9F5] rounded-2xl border border-red-300 p-6 space-y-3 shadow-sm">
            <div className="flex items-center gap-2 text-red-700 font-bold text-sm">
              <AlertCircle className="w-5 h-5" />
              <span>Unable to Load Published Results</span>
            </div>
            <p className="text-xs text-[#5C4533]">{error}</p>
            <button
              onClick={loadPortalResults}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#7A1526] text-white inline-flex items-center gap-1.5 hover:bg-[#8C1B2E]"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
          </div>
        ) : (
          <>
            {/* Profile Card Summary */}
            <div className="bg-[#FCF9F5] dark:bg-[#1E1614] rounded-2xl border border-[#E8DEC8] dark:border-[#3D2C28] p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-5">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-2xl bg-[#7A1526]/10 border border-[#7A1526]/30 flex items-center justify-center text-[#7A1526] shrink-0 font-serif font-bold text-xl">
                  <User className="w-8 h-8" />
                </div>
                <div>
                  <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 uppercase tracking-wider mb-1">
                    Authenticated Cadet Account
                  </span>
                  <h2 className="text-lg font-serif font-bold text-[#2A1810] dark:text-[#F8F2E8]">
                    {data?.cadet.fullName}
                  </h2>
                  <p className="text-xs text-[#7A6451] dark:text-[#A8988B] font-mono">
                    Academy No.: {data?.cadet.academyNumber}
                  </p>
                </div>
              </div>

              {/* Cumulative CGPA Badge */}
              <div className="flex items-center gap-4 self-stretch sm:self-auto justify-around sm:justify-end border-t sm:border-t-0 sm:border-l border-[#E8DEC8] pt-3 sm:pt-0 sm:pl-6">
                <div className="text-center">
                  <span className="block text-[11px] text-[#7A6451] uppercase font-semibold">
                    Cumulative CGPA
                  </span>
                  <span className="text-2xl font-serif font-bold text-[#7A1526] dark:text-[#E5C378]">
                    {data?.cgpa !== null && data?.cgpa !== undefined
                      ? data.cgpa.toFixed(2)
                      : "Pending"}
                  </span>
                  {data?.cgpa === null && (
                    <span className="block text-[10px] text-amber-700 mt-0.5">
                      Policy / results pending
                    </span>
                  )}
                </div>
              </div>
            </div>

            {results.length === 0 ? (
              <div className="bg-[#FCF9F5] rounded-2xl border border-[#E8DEC8] p-10 text-center space-y-2 shadow-sm">
                <Info className="w-8 h-8 text-[#7A1526]/70 mx-auto" />
                <h3 className="text-sm font-serif font-bold text-[#2A1810]">
                  No Published Results Available
                </h3>
                <p className="text-xs text-[#7A6451] max-w-md mx-auto">
                  No examination results have been published for your academy number yet, or your result is currently held pending administrative release.
                </p>
              </div>
            ) : (
              currentResult && (
                <div className="bg-[#FCF9F5] dark:bg-[#1E1614] rounded-2xl border border-[#E8DEC8] dark:border-[#3D2C28] shadow-sm overflow-hidden">
                  {/* Tabs */}
                  <div className="border-b border-[#E8DEC8] dark:border-[#3D2C28] bg-[#FAF6EE] px-4 pt-3 flex items-center justify-between gap-3 overflow-x-auto">
                    <div className="flex items-center gap-1">
                      {results.map((r, idx) => (
                        <button
                          key={`${r.examination}-${r.version}-${idx}`}
                          onClick={() => setSelectedIdx(idx)}
                          className={`px-4 py-2 rounded-t-lg text-xs font-semibold border-b-2 transition-all whitespace-nowrap ${
                            selectedIdx === idx
                              ? "bg-white text-[#7A1526] border-[#7A1526] shadow-xs"
                              : "text-[#7A6451] hover:text-[#2A1810] border-transparent"
                          }`}
                        >
                          {r.examination} (v{r.version})
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Policy Preview Notice if not confirmed */}
                  {currentResult.allPoliciesConfirmed === false && (
                    <div className="bg-amber-50 border-b border-amber-200 px-4 py-2.5 text-xs text-amber-900 flex items-center gap-2">
                      <Info className="w-4 h-4 text-amber-700 shrink-0" />
                      <span>
                        <strong>Provisional Notice:</strong> Compiled using a grading policy pending final NDA confirmation.
                      </span>
                    </div>
                  )}

                  {/* Results Summary Strip */}
                  <div className="p-4 sm:p-5 border-b border-[#E8DEC8] flex flex-wrap items-center justify-between gap-3 text-xs bg-white/50">
                    <div>
                      <span className="font-semibold text-[#2A1810]">
                        {currentResult.examination}
                      </span>
                      <span className="text-[#7A6451] ml-2">
                        • Published: {new Date(currentResult.publishedAt).toLocaleDateString()}
                      </span>
                    </div>
                    <div className="flex items-center gap-4">
                      <div>
                        <span className="text-[#7A6451]">Term SGPA: </span>
                        <span className="font-bold text-base text-[#7A1526]">
                          {currentResult.sgpa !== null && currentResult.sgpa !== undefined
                            ? currentResult.sgpa.toFixed(2)
                            : "—"}
                        </span>
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                          currentResult.superseded
                            ? "bg-amber-100 text-amber-800"
                            : "bg-emerald-100 text-emerald-800"
                        }`}
                      >
                        {currentResult.superseded ? "SUPERSEDED" : "PUBLISHED"}
                      </span>
                    </div>
                  </div>

                  {/* Subject Grade Table */}
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#FAF6EE] text-[#5C4533] font-bold border-b border-[#E8DEC8]">
                          <th className="py-2.5 px-4 w-28">Subject Code</th>
                          <th className="py-2.5 px-4">Subject Title</th>
                          <th className="py-2.5 px-4 text-center w-20">Credits</th>
                          <th className="py-2.5 px-4 text-center w-20">Grade</th>
                          <th className="py-2.5 px-4 text-center w-24">Grade Points</th>
                          <th className="py-2.5 px-4 text-center w-28">Marks</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFE5D4] text-[#2A1810]">
                        {(currentResult.subjects ?? []).length === 0 ? (
                          <tr>
                            <td colSpan={6} className="py-6 px-4 text-center text-[#7A6451]">
                              No subject breakdown included in this publication payload.
                            </td>
                          </tr>
                        ) : (
                          (currentResult.subjects ?? []).map((sub, i) => (
                            <tr key={`${sub.subjectCode ?? i}`} className="hover:bg-[#F6EFE5] transition-colors">
                              <td className="py-3 px-4 font-mono font-bold text-[#7A1526]">
                                {sub.subjectCode ?? "—"}
                              </td>
                              <td className="py-3 px-4 font-medium">{sub.subjectName ?? "—"}</td>
                              <td className="py-3 px-4 text-center font-mono">
                                {sub.credits ?? "—"}
                              </td>
                              <td className="py-3 px-4 text-center font-mono font-bold text-[#7A1526] text-sm">
                                {sub.incomplete ? "INC" : (sub.grade ?? "—")}
                              </td>
                              <td className="py-3 px-4 text-center font-mono font-semibold">
                                {sub.gradePoint ?? "—"}
                              </td>
                              <td className="py-3 px-4 text-center font-mono">
                                {sub.totalMarks !== null && sub.totalMarks !== undefined
                                  ? sub.maxMarks
                                    ? `${sub.totalMarks} / ${sub.maxMarks}`
                                    : sub.totalMarks
                                  : "—"}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )
            )}
          </>
        )}

        {/* Security & Confidentiality Notice */}
        <div className="bg-[#FAF6EE] rounded-xl border border-[#E8DEC8] p-4 text-xs text-[#7A6451] flex items-start gap-3">
          <Award className="w-4 h-4 text-[#7A1526] shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            This digital record displays only published results for your authenticated cadet account. Official signed transcripts must be collected from the Academic Branch.
          </p>
        </div>
      </main>

      {/* Developer Footer */}
      <footer className="py-4 text-center border-t border-[#E8DEC8] text-xs text-[#8C735D]">
        Developed by SLOG Solutions Pvt. Ltd. • NDA Academic Command
      </footer>
    </div>
  );
};

export default CadetPortalPage;
