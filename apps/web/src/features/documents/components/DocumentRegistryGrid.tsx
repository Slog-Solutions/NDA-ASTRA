import React, { useState } from "react";
import { FileText, Eye, Download, Printer, ShieldAlert } from "lucide-react";
import { DocumentItem } from "../types/documents.types";

interface DocumentRegistryGridProps {
  documents: DocumentItem[];
  onPreview: (doc: DocumentItem) => void;
  onDownload: (doc: DocumentItem) => void;
}

export const DocumentRegistryGrid: React.FC<DocumentRegistryGridProps> = ({
  documents,
  onPreview,
  onDownload,
}) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
      {documents.map((doc) => (
        <div
          key={doc.id}
          className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="font-mono text-[10px] font-bold text-[#7A1526] bg-[#7A1526]/10 px-2 py-0.5 rounded">
                {doc.documentCode}
              </span>
              {doc.isProvisional ? (
                <span className="text-[10px] font-bold bg-amber-100 text-amber-800 px-2 py-0.5 rounded uppercase">
                  Provisional
                </span>
              ) : (
                <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded uppercase">
                  Ratified
                </span>
              )}
            </div>

            <h3 className="text-sm font-serif font-bold text-[#2A1810] mb-1.5 leading-snug">
              {doc.title}
            </h3>

            <p className="text-xs text-[#7A6451] mb-3 leading-relaxed">
              {doc.description}
            </p>

            <div className="bg-white rounded-lg p-2.5 border border-[#E0D5C1] text-[11px] text-[#5C4533] space-y-1 mb-4">
              <div>
                <span className="text-[#8C735D]">Scope:</span>{" "}
                <span className="font-semibold">{doc.targetScope}</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Version: <span className="font-mono font-semibold">{doc.version}</span></span>
                <span>Size: <span className="font-mono">{doc.fileSize}</span></span>
              </div>
              <div className="text-[10px] text-[#8C735D]">
                Last generated: {doc.lastGenerated} by {doc.generatedBy}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-2 border-t border-[#E8DEC8]">
            <button
              onClick={() => onPreview(doc)}
              className="flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold bg-white hover:bg-[#FAF6EE] text-[#7A1526] border border-[#D5C6AF] flex items-center justify-center gap-1.5 shadow-xs transition-colors"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Preview</span>
            </button>
            <button
              onClick={() => onDownload(doc)}
              className="flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold bg-[#7A1526] hover:bg-[#8C1B2E] text-white flex items-center justify-center gap-1.5 shadow transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download</span>
            </button>
          </div>
        </div>
      ))}
    </div>
  );
};
