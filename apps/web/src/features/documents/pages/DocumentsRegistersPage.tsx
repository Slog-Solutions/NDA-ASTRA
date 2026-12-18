import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  Files,
  TableProperties,
  ClipboardList,
  GraduationCap,
  AlertCircle,
  Download,
  Eye,
  Lock,
  CheckCircle2,
  History,
} from "lucide-react";
import {
  NdaPageShell,
  NdaHero,
  NdaKpiRow,
  ModuleNavigation,
  type ModuleTabItem,
} from "../../../components/NdaPageShell";
import { EmptyState, primaryBtn, ghostBtn, inputCls } from "../../../components/NdaUi";
import { DocumentRegistryGrid } from "../components/DocumentRegistryGrid";
import { DocumentPrintPreviewModal } from "../components/DocumentPrintPreviewModal";
import { DocumentItem } from "../types/documents.types";
import { fetchDocumentCatalog, downloadOfficialDocument, downloadHistoricalDocument } from "../services/documents.service";
import { apiRequest, errorMessage } from "../../../lib/api";

type DocumentsTabKey = "registers" | "tabulation" | "marks-register" | "transcript";
type DocFormat = "pdf" | "html" | "xlsx" | "docx" | "csv";

const DOCUMENT_TABS: ModuleTabItem<DocumentsTabKey>[] = [
  { id: "registers", label: "Official Document Registers", crumb: "Official Document Registers", icon: Files },
  { id: "tabulation", label: "Tabulation Register (TR)", crumb: "Tabulation Register (TR)", icon: TableProperties },
  { id: "marks-register", label: "Marks Register", crumb: "Marks Register", icon: ClipboardList },
  { id: "transcript", label: "Cadet Academic Transcript", crumb: "Cadet Academic Transcript", icon: GraduationCap },
];

const LEGACY_FILTER_MAP: Record<string, DocumentsTabKey> = {
  TABULATION_REGISTER: "tabulation",
  MARKS_REGISTER: "marks-register",
  TRANSCRIPT: "transcript",
};

const DOC_FORMATS: { id: DocFormat; label: string }[] = [
  { id: "pdf", label: "PDF" },
  { id: "xlsx", label: "Excel (.xlsx)" },
  { id: "docx", label: "Word (.docx)" },
  { id: "csv", label: "CSV" },
  { id: "html", label: "HTML" },
];

export const DocumentsRegistersPage: React.FC = () => {
  const { tab: routeTab } = useParams<{ tab?: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const activeTab: DocumentsTabKey = useMemo(() => {
    const legacy = searchParams.get("filter");
    if (legacy && LEGACY_FILTER_MAP[legacy]) return LEGACY_FILTER_MAP[legacy];
    const raw = (routeTab || "registers").toLowerCase();
    if (raw === "tabulation") return "tabulation";
    if (raw === "marks-register") return "marks-register";
    if (raw === "transcript") return "transcript";
    return "registers";
  }, [routeTab, searchParams]);

  const [documents, setDocuments] = useState<(DocumentItem & { needs?: string[]; blocked?: string })[]>([]);
  const [history, setHistory] = useState<{ id: string; kind: string; title: string; version: number; sha256: string; createdAt: string; retained?: boolean }[]>([]);
  const [notice, setNotice] = useState<string>("");
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [runs, setRuns] = useState<{ id: string; scopeLabel: string; state: string }[]>([]);
  const [assessments, setAssessments] = useState<{ id: string; title: string }[]>([]);
  const [cadets, setCadets] = useState<{ id: string; academyNumber: string; fullName: string }[]>([]);

  const [selectedRunId, setSelectedRunId] = useState("");
  const [selectedAssessmentId, setSelectedAssessmentId] = useState("");
  const [selectedCadetId, setSelectedCadetId] = useState("");
  const [selectedFormat, setSelectedFormat] = useState<DocFormat>("pdf");

  const [selectedDoc, setSelectedDoc] = useState<DocumentItem | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const failed: string[] = [];
      const soft = (name: string, p: Promise<{ items?: any[] }>) =>
        p.catch(() => {
          failed.push(name);
          return { items: [] as any[] };
        });

      const [cat, runsRes, assRes, cadRes, histRes] = await Promise.all([
        fetchDocumentCatalog(),
        soft("result runs", apiRequest<{ items?: any[] }>("/api/v1/results?page=1&pageSize=50")),
        soft("assessments", apiRequest<{ items?: any[] }>("/api/v1/marks/assessments")),
        soft("cadets", apiRequest<{ items?: any[] }>("/api/v1/cadets?pageSize=200")),
        soft("document history", apiRequest<{ items?: any[] }>("/api/v1/documents/history")),
      ]);
      if (failed.length) {
        setLoadError(`Could not load: ${failed.join(", ")}.`);
      }
      setDocuments(cat.items);
      setNotice(cat.notice);
      setHistory(histRes.items ?? []);

      const rList = (runsRes.items ?? []).map((r) => ({
        id: r.id,
        scopeLabel: r.scopeLabel || r.id,
        state: r.state,
      }));
      setRuns(rList);
      const firstRun = rList[0];
      if (firstRun) setSelectedRunId((prev) => prev || firstRun.id);

      const aList = (assRes.items ?? []).map((a) => ({
        id: a.id,
        title: `${a.subject?.code ?? ""} ${a.title ?? a.id}`.trim(),
      }));
      setAssessments(aList);
      const firstAss = aList[0];
      if (firstAss) setSelectedAssessmentId((prev) => prev || firstAss.id);

      const cList = (cadRes.items ?? []).map((c) => ({
        id: c.id,
        academyNumber: c.academyNumber,
        fullName: c.fullName,
      }));
      setCadets(cList);
      const firstCadet = cList[0];
      if (firstCadet) setSelectedCadetId((prev) => prev || firstCadet.id);
    } catch (err) {
      setLoadError(errorMessage(err));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleDownload = async (doc: DocumentItem & { blocked?: string }, format: DocFormat = "pdf") => {
    if (doc.blocked) {
      showToast(`Document blocked: ${doc.blocked}`);
      return;
    }
    setIsDownloading(true);
    try {
      showToast(`Generating ${format.toUpperCase()} for ${doc.title}...`);
      await downloadOfficialDocument(doc.id, {
        runId: selectedRunId || undefined,
        assessmentId: selectedAssessmentId || undefined,
        cadetId: selectedCadetId || undefined,
        format,
      });
      showToast(`${doc.title} downloaded.`);
      void loadData();
    } catch (err) {
      showToast(`Generation failed: ${errorMessage(err)}`);
    } finally {
      setIsDownloading(false);
    }
  };

  const selectTab = (next: DocumentsTabKey) => {
    navigate(next === "registers" ? "/documents/registers" : `/documents/${next}`);
  };

  const currentCrumb = DOCUMENT_TABS.find((t) => t.id === activeTab)?.crumb ?? "Official Document Registers";
  const availableCount = documents.filter((d) => !d.blocked).length;
  const blockedCount = documents.filter((d) => !!d.blocked).length;

  const tabulationDoc = documents.find((d) => d.id === "tabulation");
  const marksRegDoc = documents.find((d) => d.id === "marks-register");
  const transcriptDoc = documents.find((d) => d.id === "transcript");

  return (
    <NdaPageShell crumbs={["Documents & Registers", currentCrumb]}>
      {toastMessage && (
        <div role="status" className="fixed top-5 right-5 z-50 bg-[#7A1526] text-white px-4 py-2.5 rounded-xl shadow-xl text-xs font-semibold border border-[#C5A059]/40">
          {toastMessage}
        </div>
      )}

      <NdaHero
        icon={<Files />}
        title="Official Documents & Academic Registers"
        subtitle="Generate provisional tabulation registers, marks registers, cadet transcripts, and institutional dossiers."
      />

      <NdaKpiRow
        loading={isLoading && documents.length === 0 && !loadError}
        error={loadError}
        onRetry={loadData}
        cards={[
          {
            title: "Available Registers",
            value: availableCount,
            sub: "Ready for on-demand generation",
            icon: <CheckCircle2 className="w-5 h-5" />,
            iconBg: "bg-[#1E7E34]",
            tint: "bg-[#F7FCF8]",
          },
          {
            title: "Policy-Blocked Templates",
            value: blockedCount,
            sub: "Awaiting NDA approval",
            icon: <Lock className="w-5 h-5" />,
            iconBg: "bg-[#B8860B]",
            tint: "bg-[#FFFDF7]",
          },
          {
            title: "Generated Versions",
            value: history.length,
            sub: "Recorded in document log",
            icon: <History className="w-5 h-5" />,
            iconBg: "bg-[#7A1526]",
            tint: "bg-[#FDF8F8]",
          },
          {
            title: "Eligible Result Runs",
            value: runs.length,
            sub: "Published/eligible for registers",
            icon: <Files className="w-5 h-5" />,
            iconBg: "bg-[#1D4ED8]",
            tint: "bg-[#F6FAFF]",
          },
        ]}
      />

      <ModuleNavigation
        tabs={DOCUMENT_TABS}
        activeTab={activeTab}
        onSelectTab={selectTab}
        ariaLabel="Documents and registers sections"
      />

      {notice && (
        <div className="bg-amber-50 border border-amber-300 rounded-xl p-3.5 text-xs text-amber-900 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* TAB 1: OFFICIAL DOCUMENT REGISTERS (Full Catalogue + History) */}
      {activeTab === "registers" && (
        <div className="space-y-5">
          <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] p-4 shadow-sm grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-[#5C4533] mb-1">Result Compilation (Grades / Tabulation)</label>
              <select
                value={selectedRunId}
                onChange={(e) => setSelectedRunId(e.target.value)}
                className={inputCls}
              >
                <option value="">{runs.length === 0 ? "No result compilations yet" : "Select Result Compilation..."}</option>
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
                className={inputCls}
              >
                <option value="">{assessments.length === 0 ? "No assessments configured yet" : "Select Assessment..."}</option>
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
                className={inputCls}
              >
                <option value="">{cadets.length === 0 ? "No cadets registered yet" : "Select Cadet..."}</option>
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
            onDownload={(doc) => void handleDownload(doc, "pdf")}
          />

          <section className="rounded-xl border border-[#E8DDCE] bg-white shadow-[0_2px_10px_rgba(61,13,25,0.06)] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E8DDCE] bg-[#FAF7F2]">
              <h2 className="font-serif font-bold text-base text-[#231A17]">Document Generation History</h2>
              <p className="text-xs text-[#6B5B51]">Versioned audit log of generated provisional documents and SHA-256 digests.</p>
            </div>
            {history.length === 0 ? (
              <EmptyState noun="generated document versions" />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[13px]">
                  <thead>
                    <tr className="bg-[#50131E] text-[#FAF6EE] text-[11.5px] uppercase tracking-wider font-semibold">
                      <th className="py-2.5 px-4">Kind</th>
                      <th className="py-2.5 px-4">Target Key</th>
                      <th className="py-2.5 px-4">Version</th>
                      <th className="py-2.5 px-4">SHA-256</th>
                      <th className="py-2.5 px-4">Generated At</th>
                      <th className="py-2.5 px-4 text-right">Archive</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0E6D8]">
                    {history.slice(0, 20).map((h) => (
                      <tr key={h.id} className="hover:bg-[#F8F0E2]">
                        <td className="py-2.5 px-4 font-semibold uppercase text-xs text-[#7A1526]">{h.kind}</td>
                        <td className="py-2.5 px-4 font-mono text-xs">{h.title}</td>
                        <td className="py-2.5 px-4">v{h.version}</td>
                        <td className="py-2.5 px-4 font-mono text-xs text-[#6B5B51]">{h.sha256.slice(0, 16)}…</td>
                        <td className="py-2.5 px-4 text-xs text-[#6B5B51]">{new Date(h.createdAt).toLocaleString()}</td>
                        <td className="py-2.5 px-4 text-right">
                          {h.retained !== false ? (
                            <button
                              type="button"
                              onClick={() => void downloadHistoricalDocument(h.id, `${h.kind}-v${h.version}.pdf`)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#7A1526] hover:underline"
                            >
                              <Download className="w-3.5 h-3.5" /> Download
                            </button>
                          ) : (
                            <span className="text-[11px] italic text-[#8C7A6B]">Not retained</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: TABULATION REGISTER (TR) */}
      {activeTab === "tabulation" && (
        <section className="rounded-xl border border-[#E8DDCE] bg-white shadow-[0_2px_10px_rgba(61,13,25,0.06)] p-6 space-y-5">
          <div>
            <h2 className="font-serif font-bold text-lg text-[#231A17]">Tabulation Register (TR)</h2>
            <p className="text-xs text-[#6B5B51] mt-0.5">
              Select a compiled or published result run to generate the subject-wise Tabulation Register.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="block">
              <span className="block text-xs font-semibold text-[#5C4533] mb-1">Result Compilation Run *</span>
              <select value={selectedRunId} onChange={(e) => setSelectedRunId(e.target.value)} className={inputCls}>
                <option value="">{runs.length === 0 ? "No result runs compiled yet" : "Select Result Run..."}</option>
                {runs.map((r) => (
                  <option key={r.id} value={r.id}>{r.scopeLabel} ({r.state})</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="block text-xs font-semibold text-[#5C4533] mb-1">Output Format</span>
              <select value={selectedFormat} onChange={(e) => setSelectedFormat(e.target.value as DocFormat)} className={inputCls}>
                {DOC_FORMATS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
              </select>
            </label>
          </div>

          {!selectedRunId ? (
            <EmptyState noun="selected result compilation run" />
          ) : (
            <div className="flex items-center gap-3 flex-wrap pt-2">
              {tabulationDoc && (
                <button
                  type="button"
                  onClick={() => { setSelectedDoc(tabulationDoc); setIsPreviewOpen(true); }}
                  className={ghostBtn}
                >
                  <Eye className="w-4 h-4" />
                  <span>Preview Document</span>
                </button>
              )}
              <button
                type="button"
                disabled={!selectedRunId || isDownloading || !tabulationDoc}
                onClick={() => tabulationDoc && void handleDownload(tabulationDoc, selectedFormat)}
                className={primaryBtn}
              >
                <Download className="w-4 h-4" />
                <span>{isDownloading ? "Generating..." : `Download Tabulation Register (${selectedFormat.toUpperCase()})`}</span>
              </button>
            </div>
          )}
        </section>
      )}

      {/* TAB 3: MARKS REGISTER */}
      {activeTab === "marks-register" && (
        <section className="rounded-xl border border-[#E8DDCE] bg-white shadow-[0_2px_10px_rgba(61,13,25,0.06)] p-6 space-y-5">
          <div>
            <h2 className="font-serif font-bold text-lg text-[#231A17]">Assessment Marks Register</h2>
            <p className="text-xs text-[#6B5B51] mt-0.5">
              Select an assessment to generate the official provisional marks register with absentee and ATC markers.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="block">
              <span className="block text-xs font-semibold text-[#5C4533] mb-1">Assessment *</span>
              <select value={selectedAssessmentId} onChange={(e) => setSelectedAssessmentId(e.target.value)} className={inputCls}>
                <option value="">{assessments.length === 0 ? "No assessments configured yet" : "Select Assessment..."}</option>
                {assessments.map((a) => (
                  <option key={a.id} value={a.id}>{a.title}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="block text-xs font-semibold text-[#5C4533] mb-1">Output Format</span>
              <select value={selectedFormat} onChange={(e) => setSelectedFormat(e.target.value as DocFormat)} className={inputCls}>
                {DOC_FORMATS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
              </select>
            </label>
          </div>

          {!selectedAssessmentId ? (
            <EmptyState noun="selected assessment" />
          ) : (
            <div className="flex items-center gap-3 flex-wrap pt-2">
              {marksRegDoc && (
                <button
                  type="button"
                  onClick={() => { setSelectedDoc(marksRegDoc); setIsPreviewOpen(true); }}
                  className={ghostBtn}
                >
                  <Eye className="w-4 h-4" />
                  <span>Preview Document</span>
                </button>
              )}
              <button
                type="button"
                disabled={!selectedAssessmentId || isDownloading || !marksRegDoc}
                onClick={() => marksRegDoc && void handleDownload(marksRegDoc, selectedFormat)}
                className={primaryBtn}
              >
                <Download className="w-4 h-4" />
                <span>{isDownloading ? "Generating..." : `Download Marks Register (${selectedFormat.toUpperCase()})`}</span>
              </button>
            </div>
          )}
        </section>
      )}

      {/* TAB 4: CADET ACADEMIC TRANSCRIPT */}
      {activeTab === "transcript" && (
        <section className="rounded-xl border border-[#E8DDCE] bg-white shadow-[0_2px_10px_rgba(61,13,25,0.06)] p-6 space-y-5">
          <div>
            <h2 className="font-serif font-bold text-lg text-[#231A17]">Cadet Academic Transcript</h2>
            <p className="text-xs text-[#6B5B51] mt-0.5">
              Select a cadet to generate their published academic transcript (withheld or unpublished results are excluded by the server).
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="block">
              <span className="block text-xs font-semibold text-[#5C4533] mb-1">Cadet *</span>
              <select value={selectedCadetId} onChange={(e) => setSelectedCadetId(e.target.value)} className={inputCls}>
                <option value="">{cadets.length === 0 ? "No cadets registered yet" : "Select Cadet..."}</option>
                {cadets.map((c) => (
                  <option key={c.id} value={c.id}>{c.academyNumber} — {c.fullName}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="block text-xs font-semibold text-[#5C4533] mb-1">Output Format</span>
              <select value={selectedFormat} onChange={(e) => setSelectedFormat(e.target.value as DocFormat)} className={inputCls}>
                {DOC_FORMATS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
              </select>
            </label>
          </div>

          {!selectedCadetId ? (
            <EmptyState noun="selected cadet" />
          ) : (
            <div className="flex items-center gap-3 flex-wrap pt-2">
              {transcriptDoc && (
                <button
                  type="button"
                  onClick={() => { setSelectedDoc(transcriptDoc); setIsPreviewOpen(true); }}
                  className={ghostBtn}
                >
                  <Eye className="w-4 h-4" />
                  <span>Preview Document</span>
                </button>
              )}
              <button
                type="button"
                disabled={!selectedCadetId || isDownloading || !transcriptDoc}
                onClick={() => transcriptDoc && void handleDownload(transcriptDoc, selectedFormat)}
                className={primaryBtn}
              >
                <Download className="w-4 h-4" />
                <span>{isDownloading ? "Generating..." : `Download Academic Transcript (${selectedFormat.toUpperCase()})`}</span>
              </button>
            </div>
          )}
        </section>
      )}

      <DocumentPrintPreviewModal
        isOpen={isPreviewOpen}
        onClose={() => setIsPreviewOpen(false)}
        document={selectedDoc}
        params={{
          runId: selectedRunId || undefined,
          assessmentId: selectedAssessmentId || undefined,
          cadetId: selectedCadetId || undefined,
        }}
        onDownloadPdf={selectedDoc ? () => void handleDownload(selectedDoc, "pdf") : undefined}
      />
    </NdaPageShell>
  );
};

export default DocumentsRegistersPage;
