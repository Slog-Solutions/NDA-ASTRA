import React, { useState, useEffect, useCallback } from "react";
import { Sidebar } from "../../dashboard/components/Sidebar";
import { TopNav } from "../../dashboard/components/TopNav";
import { DocumentsHeaderBanner } from "../components/DocumentsHeaderBanner";
import { DocumentRegistryGrid } from "../components/DocumentRegistryGrid";
import { DocumentPrintPreviewModal } from "../components/DocumentPrintPreviewModal";
import { DocumentItem } from "../types/documents.types";
import { fetchDocumentCatalog, downloadOfficialDocument } from "../services/documents.service";
import { apiRequest, errorMessage } from "../../../lib/api";
import { AlertCircle } from "lucide-react";

export const DocumentsRegistersPage: React.FC = () => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);

  const [documents, setDocuments] = useState<(DocumentItem & { needs?: string[]; blocked?: string })[]>([]);
  const [notice, setNotice] = useState<string>("");
  const [loadError, setLoadError] = useState<string | null>(null);

  const [runs, setRuns] = useState<{ id: string; scopeLabel: string; state: string }[]>([]);
  const [assessments, setAssessments] = useState<{ id: string; title: string }[]>([]);
  const [cadets, setCadets] = useState<{ id: string; academyNumber: string; fullName: string }[]>([]);

  const [selectedRunId, setSelectedRunId] = useState("");
  const [selectedAssessmentId, setSelectedAssessmentId] = useState("");
  const [selectedCadetId, setSelectedCadetId] = useState("");

  const [selectedDoc, setSelectedDoc] = useState<DocumentItem | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const loadData = useCallback(async () => {
    setLoadError(null);
    try {
      const failed: string[] = [];
      const soft = (name: string, p: Promise<{ items?: any[] }>) => p.catch(() => { failed.push(name); return { items: [] as any[] }; });
      const [cat, runsRes, assRes, cadRes] = await Promise.all([
        fetchDocumentCatalog(),
        soft("result runs", apiRequest<{ items?: any[] }>("/api/v1/results?page=1&pageSize=50")),
        soft("assessments", apiRequest<{ items?: any[] }>("/api/v1/marks/assessments")),
        soft("cadets", apiRequest<{ items?: any[] }>("/api/v1/cadets?pageSize=50")),
      ]);
      if (failed.length) setLoadError(`Could not load: ${failed.join(", ")}. Selectors for these are empty because the data is unavailable, not because none exists.`);
      setDocuments(cat.items);
      setNotice(cat.notice);

      const rList = (runsRes.items ?? []).map((r) => ({
        id: r.id,
        scopeLabel: r.scopeLabel || r.id,
        state: r.state,
      }));
      setRuns(rList);
      if (rList[0]) setSelectedRunId(rList[0].id);

      const aList = (assRes.items ?? []).map((a) => ({
        id: a.id,
        title: `${a.subject?.code ?? ""} ${a.title ?? a.id}`.trim(),
      }));
      setAssessments(aList);
      if (aList[0]) setSelectedAssessmentId(aList[0].id);

      const cList = (cadRes.items ?? []).map((c) => ({
        id: c.id,
        academyNumber: c.academyNumber,
        fullName: c.fullName,
      }));
      setCadets(cList);
      if (cList[0]) setSelectedCadetId(cList[0].id);
    } catch (err) {
      setLoadError(errorMessage(err));
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleToggleTheme = () => {
    setIsDarkMode(!isDarkMode);
    if (!isDarkMode) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  };

  const handleDownload = async (doc: DocumentItem & { blocked?: string }) => {
    if (doc.blocked) {
      showToast(`Document blocked: ${doc.blocked}`);
      return;
    }
    try {
      showToast(`Generating official PDF for ${doc.title}...`);
      await downloadOfficialDocument(doc.id, {
        runId: selectedRunId || undefined,
        assessmentId: selectedAssessmentId || undefined,
        cadetId: selectedCadetId || undefined,
        format: "pdf",
      });
      showToast(`${doc.title} downloaded.`);
    } catch (err) {
      showToast(`Generation failed: ${errorMessage(err)}`);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5EDE1] dark:bg-[#140D0C] flex flex-col font-sans transition-colors duration-200">
      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 bg-[#7A1526] text-white px-4 py-2.5 rounded-xl shadow-xl text-xs font-semibold border border-[#C5A059]/40 animate-in fade-in slide-in-from-top-2">
          {toastMessage}
        </div>
      )}

      <Sidebar
        isCollapsed={sidebarCollapsed}
        isMobileOpen={isMobileOpen}
        onCloseMobile={() => setIsMobileOpen(false)}
        onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
      />

      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-300 ml-0 ${
          sidebarCollapsed ? "md:ml-[var(--nda-sidebar-w-collapsed)]" : "md:ml-[var(--nda-sidebar-w)]"
        }`}
      >
        <TopNav
          onToggleSidebar={() => {
            if (window.innerWidth < 768) {
              setIsMobileOpen(!isMobileOpen);
            } else {
              setSidebarCollapsed(!sidebarCollapsed);
            }
          }}
          isDarkMode={isDarkMode}
          onToggleTheme={handleToggleTheme}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-7 max-w-[1780px] w-full mx-auto space-y-5">
          <DocumentsHeaderBanner />

          {notice && (
            <div className="bg-amber-50 border border-amber-300 rounded-xl p-3.5 text-xs text-amber-900 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
              <span>{notice}</span>
            </div>
          )}

          {loadError && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-xs text-red-800 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{loadError}</span>
            </div>
          )}

          {/* Target Scope Selectors */}
          <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] p-4 shadow-sm grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-[#5C4533] mb-1">Result Run (Grades / Tabulation)</label>
              <select
                value={selectedRunId}
                onChange={(e) => setSelectedRunId(e.target.value)}
                className="w-full bg-white border border-[#D5C6AF] rounded-lg px-2.5 py-1.5 text-xs text-[#2A1810]"
              >
                <option value="">Select Result Run...</option>
                {runs.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.scopeLabel} ({r.state})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#5C4533] mb-1">Assessment (Marks Register)</label>
              <select
                value={selectedAssessmentId}
                onChange={(e) => setSelectedAssessmentId(e.target.value)}
                className="w-full bg-white border border-[#D5C6AF] rounded-lg px-2.5 py-1.5 text-xs text-[#2A1810]"
              >
                <option value="">Select Assessment...</option>
                {assessments.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#5C4533] mb-1">Cadet (Transcript / Dossier)</label>
              <select
                value={selectedCadetId}
                onChange={(e) => setSelectedCadetId(e.target.value)}
                className="w-full bg-white border border-[#D5C6AF] rounded-lg px-2.5 py-1.5 text-xs text-[#2A1810]"
              >
                <option value="">Select Cadet...</option>
                {cadets.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.academyNumber} — {c.fullName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <DocumentRegistryGrid
            documents={documents}
            onPreview={(doc) => {
              setSelectedDoc(doc);
              setIsPreviewOpen(true);
            }}
            onDownload={handleDownload}
          />

          <footer
            className="mt-8 py-4 flex items-center justify-center select-none"
            aria-label="Application Credits"
          >
            <div className="flex items-center justify-center w-full max-w-xl">
              <div
                className="flex-1 h-px bg-gradient-to-r from-transparent via-[#C5A059]/40 to-[#C5A059]/85 max-w-[50px] sm:max-w-[150px]"
                aria-hidden="true"
              />
              <span className="font-serif italic text-[#7C6E65] dark:text-[#D4AF37] text-xs px-4 tracking-wider whitespace-nowrap">
                Developed by SLOG Solutions Pvt. Ltd.
              </span>
              <div
                className="flex-1 h-px bg-gradient-to-l from-transparent via-[#C5A059]/40 to-[#C5A059]/85 max-w-[50px] sm:max-w-[150px]"
                aria-hidden="true"
              />
            </div>
          </footer>
        </main>
      </div>

      <DocumentPrintPreviewModal
        isOpen={isPreviewOpen}
        onClose={() => setIsPreviewOpen(false)}
        document={selectedDoc}
      />
    </div>
  );
};

export default DocumentsRegistersPage;
