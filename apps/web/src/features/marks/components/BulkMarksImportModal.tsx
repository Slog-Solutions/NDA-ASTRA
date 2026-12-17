import React, { useRef, useState } from "react";
import { X, Upload, Download, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import { apiBlob, apiRequest, errorMessage } from "../../../lib/api";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  /** called after a confirmed server-side commit so the grid can reload */
  onSuccess: (count: number) => void;
  assessmentId: string | null;
  maxMarks: number;
}

interface PreviewRow {
  line: number;
  academyNumber: string;
  fullName: string | null;
  proposed: { marks: number | null; isAbsent: boolean; isAtc: boolean } | null;
  existing: { marks: number | null; isAbsent: boolean; isAtc: boolean; status: string } | null;
  errors: { code: string; message: string }[];
}
interface Preview { rows: PreviewRow[]; total: number; validCount: number; errorCount: number; canCommit: boolean; stateToken: string; maxMarks: number }

const show = (v: { marks: number | null; isAbsent: boolean; isAtc: boolean } | null) =>
  !v ? "—" : v.isAbsent ? "Absent" : v.isAtc ? "ATC" : v.marks === null ? "blank" : String(v.marks);

export const BulkMarksImportModal: React.FC<Props> = ({ isOpen, onClose, onSuccess, assessmentId, maxMarks }) => {
  const [csv, setCsv] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<number | null>(null);
  const input = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;
  const base = `/api/v1/marks/assessments/${assessmentId}/import`;

  const reset = () => { setCsv(null); setFileName(""); setPreview(null); setError(null); setDone(null); if (input.current) input.current.value = ""; };
  const close = () => { reset(); onClose(); };

  const template = async () => {
    setError(null);
    try {
      const { blob, filename } = await apiBlob(`${base}/template`);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = filename ?? "marks-template.csv"; a.click();
      URL.revokeObjectURL(url);
    } catch (e) { setError(errorMessage(e)); }
  };

  const pick = async (file: File | undefined) => {
    reset();
    if (!file) return;
    if (!/\.csv$/i.test(file.name)) { setError("Only .csv files are supported. Export your sheet as CSV (UTF-8)."); return; }
    if (file.size > 400_000) { setError("File is too large (limit 400 KB, 500 rows)."); return; }
    const text = await file.text();
    setCsv(text); setFileName(file.name);
    setBusy(true);
    try {
      setPreview(await apiRequest<Preview>(`${base}/preview`, { method: "POST", body: JSON.stringify({ csv: text }) }));
    } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
  };

  const commit = async () => {
    if (!csv || !preview?.canCommit) return;
    setBusy(true); setError(null);
    try {
      const r = await apiRequest<{ imported: number }>(`${base}/commit`, { method: "POST", body: JSON.stringify({ csv, stateToken: preview.stateToken }) });
      setDone(r.imported);
      onSuccess(r.imported);
    } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Bulk marks import">
      <div className="bg-[#FCF9F5] rounded-2xl border border-[#D5C6AF] shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="bg-gradient-to-r from-[#4A0E17] via-[#5A141F] to-[#3D0C14] text-white px-5 py-4 flex items-center justify-between border-b border-[#761C2C]/60">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#7A1526] border border-[#C5A059]/40 flex items-center justify-center"><Upload className="w-5 h-5 text-[#E5C378]" /></div>
            <div>
              <h2 className="text-base font-serif font-bold text-[#F8F2E8]">Bulk Upload Cadet Marks</h2>
              <p className="text-xs text-[#E0D3C1]">Maximum marks for this assessment: {maxMarks}. Saved as draft marks; submit afterwards.</p>
            </div>
          </div>
          <button onClick={close} aria-label="Close" className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10"><X className="w-5 h-5" /></button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          {!assessmentId && <p className="text-sm text-amber-800">Select an assessment first.</p>}
          {done === null && assessmentId && (
            <>
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <button type="button" onClick={() => void template()} className="inline-flex items-center gap-1.5 rounded-lg border border-[#C5A059] px-3 py-2 font-semibold text-[#7A1526] hover:bg-[#F6EFE5]"><Download className="w-4 h-4" />Download template for this assessment</button>
                <label className="inline-flex items-center gap-1.5 rounded-lg bg-[#7A1526] px-3 py-2 font-semibold text-white cursor-pointer hover:bg-[#8C1B2E]">
                  <Upload className="w-4 h-4" />Choose CSV file
                  <input ref={input} type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => void pick(e.target.files?.[0])} />
                </label>
                {fileName && <span className="text-[#6B5B51]">{fileName}</span>}
              </div>
              <p className="text-[11.5px] text-[#6B5B51]">Columns: <code>academyNumber, marks, status</code>. Leave <code>marks</code> blank and set <code>status</code> to <code>ABSENT</code> or <code>ATC</code> where applicable. A mark of 0 is stored as 0. Nothing is saved until you press Commit.</p>
            </>
          )}

          {busy && <div className="flex items-center gap-2 text-sm text-[#6B5B51]"><Loader2 className="w-4 h-4 animate-spin" />Working…</div>}
          {error && <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-800"><AlertCircle className="w-4 h-4 shrink-0 mt-0.5" /><span>{error}</span></div>}

          {done !== null && (
            <div className="flex items-start gap-2 rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-900"><CheckCircle2 className="w-5 h-5 shrink-0" /><span>{done} cadet mark entries were saved as drafts and the import was recorded in the audit log. Review them in the grid, then submit.</span></div>
          )}

          {preview && done === null && (
            <>
              <div className="flex gap-4 text-sm font-semibold">
                <span className="text-emerald-700">{preview.validCount} valid</span>
                <span className={preview.errorCount ? "text-red-700" : "text-[#6B5B51]"}>{preview.errorCount} with errors</span>
                <span className="text-[#6B5B51]">{preview.total} rows</span>
              </div>
              <div className="overflow-auto max-h-72 rounded-lg border border-[#E5D9C6]">
                <table className="w-full text-xs">
                  <thead className="bg-[#F1E8D8] text-left sticky top-0"><tr><th className="p-2">Line</th><th className="p-2">Academy No.</th><th className="p-2">Name</th><th className="p-2">Current</th><th className="p-2">Proposed</th><th className="p-2">Result</th></tr></thead>
                  <tbody>
                    {preview.rows.map((r) => (
                      <tr key={r.line} className={r.errors.length ? "bg-red-50" : ""}>
                        <td className="p-2">{r.line}</td><td className="p-2 font-mono">{r.academyNumber}</td><td className="p-2">{r.fullName ?? "—"}</td>
                        <td className="p-2">{show(r.existing)}</td><td className="p-2 font-semibold">{show(r.proposed)}</td>
                        <td className="p-2">{r.errors.length ? <span className="text-red-700">{r.errors.map((e) => e.message).join("; ")}</span> : <span className="text-emerald-700">OK</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          <div className="flex justify-end gap-2 pt-1">
            {done !== null ? (
              <button type="button" onClick={close} className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#7A1526] text-white hover:bg-[#8C1B2E]">Done</button>
            ) : (
              <>
                <button type="button" onClick={close} className="px-4 py-2 rounded-lg text-xs font-semibold border border-[#D5C6AF] text-[#4A3B33] hover:bg-[#F6EFE5]">Cancel</button>
                <button type="button" disabled={!preview?.canCommit || busy} onClick={() => void commit()} className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#7A1526] text-white hover:bg-[#8C1B2E] disabled:opacity-40 disabled:cursor-not-allowed" title={preview && !preview.canCommit ? "Fix the listed errors and upload again" : undefined}>Commit import</button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
