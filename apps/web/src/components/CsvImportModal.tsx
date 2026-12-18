import React, { useEffect, useRef, useState } from "react";
import { Upload, X, Download, CheckCircle2, AlertTriangle } from "lucide-react";
import { apiRequest, errorMessage } from "../lib/api";

interface Spec { kind: string; columns: string[]; required: string[]; columnHelp: Record<string, string>; maxRows: number }
interface PreviewRow { line: number; data: Record<string, unknown>; errors: string[] }
interface Preview { total: number; validCount: number; errorCount: number; canCommit: boolean; previewToken: string; rows: PreviewRow[] }

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  title: string;
  /** API base that owns /import/spec, /import/template, /import/preview and /import/commit, e.g. "/api/v1/faculty" */
  base: string;
  noun: string;
}

const btn = "h-9 px-3 rounded-lg text-sm font-semibold disabled:opacity-50";
const primary = `${btn} bg-[#761C2C] text-white hover:bg-[#8A2134]`;
const ghost = `${btn} border border-[#D9CBB8] bg-white text-[#3D2C28] hover:bg-[#F6EFE4]`;

/** CSV-only import: template → upload → server preview with row-level errors → explicit commit → summary. Excel is not accepted (not implemented). */
export const CsvImportModal: React.FC<Props> = ({ isOpen, onClose, onSuccess, title, base, noun }) => {
  const [spec, setSpec] = useState<Spec | null>(null);
  const [csv, setCsv] = useState(""); const [fileName, setFileName] = useState("");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [summary, setSummary] = useState<Record<string, unknown> | null>(null);
  const [err, setErr] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setCsv(""); setFileName(""); setPreview(null); setSummary(null); setErr(null);
    apiRequest<Spec>(`${base}/import/spec`).then(setSpec).catch((e) => setErr(errorMessage(e)));
  }, [isOpen, base]);
  if (!isOpen) return null;

  const downloadTemplate = async () => {
    try {
      const r = await fetch(`${base}/import/template`, { credentials: "include" });
      if (!r.ok) throw new Error("The template could not be downloaded");
      const url = URL.createObjectURL(await r.blob()); const a = document.createElement("a"); a.href = url; a.download = `${spec?.kind ?? "import"}-template.csv`; a.click(); URL.revokeObjectURL(url);
    } catch (e) { setErr(errorMessage(e)); }
  };
  const pick = async (f: File | undefined) => {
    setPreview(null); setSummary(null); setErr(null); if (!f) return;
    if (!/\.csv$/i.test(f.name)) { setErr("Only CSV files are supported. Save the sheet as CSV (UTF-8) and upload that."); return; }
    setFileName(f.name); setCsv(await f.text());
  };
  const doPreview = async () => { setBusy(true); setErr(null); setSummary(null); try { setPreview(await apiRequest<Preview>(`${base}/import/preview`, { method: "POST", body: JSON.stringify({ csv }) })); } catch (e) { setErr(errorMessage(e)); setPreview(null); } finally { setBusy(false); } };
  const doCommit = async () => {
    if (!preview) return; setBusy(true); setErr(null);
    try { setSummary(await apiRequest<Record<string, unknown>>(`${base}/import/commit`, { method: "POST", body: JSON.stringify({ csv, previewToken: preview.previewToken }) })); setPreview(null); setCsv(""); setFileName(""); onSuccess(); }
    catch (e) { setErr(errorMessage(e)); } finally { setBusy(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
      <div role="dialog" aria-label={title} className="bg-white rounded-2xl border border-[#D5C6B5] shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        <div className="bg-[#761C2C] text-white px-6 py-4 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3"><Upload className="w-5 h-5 text-[#D4AF37]" /><div><h3 className="font-serif font-bold">{title}</h3><p className="text-xs text-[#E8DDD0]">CSV upload with a server-side preview before anything is saved</p></div></div>
          <button type="button" aria-label="Close" onClick={onClose} className="p-1 rounded hover:bg-white/10"><X className="w-5 h-5" /></button>
        </div>
        <div className="p-5 space-y-4 overflow-y-auto text-sm">
          {err && <div role="alert" className="rounded-lg border border-red-300 bg-red-50 text-red-800 p-3">{err}</div>}
          {summary && <div role="status" className="rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-800 p-3 flex gap-2"><CheckCircle2 className="w-5 h-5 shrink-0" /><div><strong>Import complete:</strong> {String(summary.imported ?? "")} {noun} imported.{Object.entries(summary).filter(([k]) => !["kind", "imported"].includes(k)).map(([k, v]) => ` ${k}: ${String(v)}.`).join("")}</div></div>}
          <div className="rounded-lg border border-[#E8DDCE] p-3 space-y-2">
            <p><strong>1. Get the template.</strong> Required columns: {spec ? spec.required.join(", ") : "…"}. Up to {spec?.maxRows ?? "…"} rows per file.</p>
            <button type="button" className={ghost} onClick={() => void downloadTemplate()}><Download className="inline w-4 h-4 mr-1" />Download CSV template</button>
            {spec && <details className="text-xs"><summary className="cursor-pointer">Column help</summary><ul className="mt-1 space-y-0.5">{spec.columns.map((c) => <li key={c}><code className="font-mono">{c}</code>{spec.required.includes(c) ? " (required)" : ""} — {spec.columnHelp[c] ?? ""}</li>)}</ul></details>}
          </div>
          <div className="rounded-lg border border-[#E8DDCE] p-3 space-y-2">
            <p><strong>2. Upload and preview.</strong> Only .csv files are accepted.</p>
            <input ref={fileRef} type="file" accept=".csv,text/csv" aria-label="CSV file" onChange={(e) => { const f = e.target.files?.[0]; void pick(f); e.target.value = ""; }} />
            <div><button type="button" className={primary} disabled={!csv || busy} onClick={() => void doPreview()}>{busy && !preview ? "Checking…" : "Preview file"}</button>{fileName && <span className="ml-2 text-xs text-[#6B5B51]">{fileName}</span>}</div>
          </div>
          {preview && (
            <div className="rounded-lg border border-[#E8DDCE] p-3 space-y-2" aria-label="Import preview">
              <p><strong>3. Review.</strong> {preview.total} row(s): <span className="text-emerald-700 font-semibold">{preview.validCount} valid</span>, <span className={preview.errorCount ? "text-red-700 font-semibold" : ""}>{preview.errorCount} with errors</span>. {preview.errorCount > 0 ? "Nothing can be imported until every error is fixed." : "Nothing has been saved yet."}</p>
              {preview.errorCount > 0 && <ul className="text-xs space-y-1 max-h-48 overflow-y-auto">{preview.rows.filter((r) => r.errors.length).map((r) => <li key={r.line} className="text-red-800"><AlertTriangle className="inline w-3.5 h-3.5 mr-1" />Line {r.line}: {r.errors.join("; ")}</li>)}</ul>}
              <button type="button" className={primary} disabled={!preview.canCommit || busy} onClick={() => void doCommit()}>{busy ? "Importing…" : `Confirm and import ${preview.validCount} ${noun}`}</button>
            </div>
          )}
        </div>
        <div className="p-3 border-t border-[#E8DEC8] bg-[#FAF6EE] flex justify-end shrink-0"><button type="button" className={ghost} onClick={onClose}>Close</button></div>
      </div>
    </div>
  );
};
