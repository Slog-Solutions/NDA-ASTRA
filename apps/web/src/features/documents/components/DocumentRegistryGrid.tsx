import React from "react";
import { Download, Eye, Lock } from "lucide-react";
import { DocumentItem } from "../types/documents.types";

interface DocumentRegistryGridProps {
  documents: (DocumentItem & { blocked?: string })[];
  onPreview: (doc: DocumentItem & { blocked?: string }) => void;
  onDownload: (doc: DocumentItem & { blocked?: string }) => void;
}

export const DocumentRegistryGrid: React.FC<DocumentRegistryGridProps> = ({
  documents,
  onPreview,
  onDownload,
}) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
      {documents.map((doc) => {
        const isBlocked = Boolean(doc.blocked);
        const badgeLabel = isBlocked
          ? doc.id === "migration"
            ? "Template Required"
            : "Policy Required"
          : "Available — Provisional";

        return (
          <div
            key={doc.id}
            className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="font-mono text-[10px] font-bold text-[#7A1526] bg-[#7A1526]/10 px-2 py-0.5 rounded">
                  {doc.documentCode}
                </span>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                    isBlocked ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"
                  }`}
                >
                  {badgeLabel}
                </span>
              </div>

              <h3 className="text-sm font-serif font-bold text-[#2A1810] mb-1.5 leading-snug">
                {doc.title}
              </h3>

              <p className="text-xs text-[#7A6451] mb-3 leading-relaxed">{doc.description}</p>

              <div className="bg-white rounded-lg p-2.5 border border-[#E0D5C1] text-[11px] text-[#5C4533] space-y-1 mb-4">
                <div>
                  <span className="text-[#8C735D]">Scope:</span>{" "}
                  <span className="font-semibold">{doc.targetScope}</span>
                </div>
                <div>
                  <span className="text-[#8C735D]">Formats:</span>{" "}
                  <span className="font-mono">{isBlocked ? "Unavailable" : doc.fileSize}</span>
                </div>
              </div>
            </div>

            {isBlocked ? (
              <div className="pt-2 border-t border-[#E8DEC8] flex items-center gap-1.5 text-[11px] font-semibold text-amber-800">
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span>Awaiting official NDA template / directive</span>
              </div>
            ) : (
              <div className="flex items-center gap-2 pt-2 border-t border-[#E8DEC8]">
                <button
                  type="button"
                  onClick={() => onPreview(doc)}
                  className="flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold bg-white hover:bg-[#FAF6EE] text-[#7A1526] border border-[#D5C6AF] flex items-center justify-center gap-1.5 shadow-xs transition-colors"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Preview</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDownload(doc)}
                  className="flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold bg-[#7A1526] hover:bg-[#8C1B2E] text-white flex items-center justify-center gap-1.5 shadow transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Generate PDF</span>
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
