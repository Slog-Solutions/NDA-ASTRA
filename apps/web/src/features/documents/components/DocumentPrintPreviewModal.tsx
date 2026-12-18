import React, { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, Download, Loader2, Printer, RefreshCw, ShieldAlert, X } from "lucide-react";
import { DocumentItem } from "../types/documents.types";
import { fetchDocumentPreviewHtml } from "../services/documents.service";
import { errorMessage } from "../../../lib/api";

interface DocumentPrintPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  document: (DocumentItem & { blocked?: string }) | null;
  params: { runId?: string; assessmentId?: string; cadetId?: string };
  onDownloadPdf?: () => void;
}

export const DocumentPrintPreviewModal: React.FC<DocumentPrintPreviewModalProps> = ({
  isOpen,
  onClose,
  document: doc,
  params,
  onDownloadPdf,
}) => {
  const [html, setHtml] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const loadPreview = useCallback(async () => {
    if (!isOpen || !doc || doc.blocked) return;
    setLoading(true);
    setErr(null);
    setHtml(null);
    try {
      const content = await fetchDocumentPreviewHtml(doc.id, params);
      setHtml(content);
    } catch (e) {
      setErr(errorMessage(e, "Could not render document preview."));
    } finally {
      setLoading(false);
    }
  }, [isOpen, doc, params]);

  useEffect(() => {
    void loadPreview();
  }, [loadPreview]);

  if (!isOpen || !doc) return null;

  const handlePrint = () => {
    const win = iframeRef.current?.contentWindow;
    if (win) {
      win.focus();
      win.print();
    } else {
      window.print();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="bg-[#FCF9F5] rounded-2xl border border-[#D5C6AF] shadow-2xl w-full max-w-5xl h-[90vh] flex flex-col overflow-hidden">
        <div className="bg-gradient-to-r from-[#4A0E17] via-[#5A141F] to-[#3D0C14] text-white px-6 py-3.5 flex items-center justify-between border-b border-[#761C2C]/60 shrink-0">
          <div>
            <span className="text-[10px] font-mono font-semibold text-[#E5C378] uppercase tracking-wider">
              {doc.documentCode} &bull; Non-Mutating Preview
            </span>
            <h2 className="text-base font-serif font-bold text-[#F7EFE4]">{doc.title}</h2>
          </div>
          <div className="flex items-center gap-2.5">
            {html && (
              <button
                type="button"
                onClick={handlePrint}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white text-[#7A1526] hover:bg-[#FAF6EE] flex items-center gap-1.5 shadow"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print</span>
              </button>
            )}
            {onDownloadPdf && !doc.blocked && !err && (
              <button
                type="button"
                onClick={onDownloadPdf}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#C5A059] text-[#2A070F] hover:bg-[#D4AF37] flex items-center gap-1.5 shadow"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download PDF</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close preview"
              className="p-1.5 rounded-lg hover:bg-white/10 text-[#E8DDD0] hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-hidden bg-white flex flex-col">
          {doc.blocked ? (
            <div className="p-10 text-center space-y-2 my-auto">
              <ShieldAlert className="w-10 h-10 text-amber-700 mx-auto" />
              <h3 className="font-serif font-bold text-base text-[#2A1810]">Template / Policy Required</h3>
              <p className="text-xs text-[#7A6451] max-w-md mx-auto">{doc.blocked}</p>
            </div>
          ) : loading ? (
            <div className="p-12 text-center my-auto space-y-2">
              <Loader2 className="w-7 h-7 animate-spin text-[#7A1526] mx-auto" />
              <p className="text-xs text-[#7A6451]">Rendering institutional document preview...</p>
            </div>
          ) : err ? (
            <div className="p-10 text-center my-auto space-y-3">
              <AlertCircle className="w-8 h-8 text-[#B3261E] mx-auto" />
              <p className="text-xs text-[#B3261E] max-w-md mx-auto">{err}</p>
              <button
                type="button"
                onClick={() => void loadPreview()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#7A1526] text-white text-xs font-semibold"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Retry Preview
              </button>
            </div>
          ) : html ? (
            <iframe
              ref={iframeRef}
              title={`Preview: ${doc.title}`}
              srcDoc={html}
              className="w-full h-full border-0 bg-white"
            />
          ) : null}
        </div>
      </div>
    </div>
  );
};
