import React from "react";
import { X, Printer, Download, ShieldAlert, Award } from "lucide-react";
import { DocumentItem } from "../types/documents.types";

interface DocumentPrintPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  document: DocumentItem | null;
}

export const DocumentPrintPreviewModal: React.FC<DocumentPrintPreviewModalProps> = ({
  isOpen,
  onClose,
  document: doc,
}) => {
  if (!isOpen || !doc) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm print:p-0 print:bg-white animate-in fade-in duration-200">
      <div className="bg-[#FCF9F5] rounded-2xl border border-[#D5C6AF] shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden print:border-none print:shadow-none print:max-w-none print:max-h-none print:h-auto">
        {/* Modal Controls (Hidden in Print) */}
        <div className="bg-gradient-to-r from-[#4A0E17] via-[#5A141F] to-[#3D0C14] text-white px-6 py-4 flex items-center justify-between border-b border-[#761C2C]/60 shrink-0 print:hidden">
          <div>
            <span className="text-[10px] font-mono font-semibold text-[#E5C378] uppercase tracking-wider">
              {doc.documentCode}
            </span>
            <h2 className="text-base font-serif font-bold text-[#F7EFE4]">
              {doc.title}
            </h2>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={handlePrint}
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-white text-[#7A1526] hover:bg-[#FAF6EE] flex items-center gap-1.5 shadow"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Official Copy</span>
            </button>
            <button
              onClick={onClose}
              className="p-1 rounded-lg hover:bg-white/10 text-[#E8DDD0] hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Document Printable Canvas */}
        <div className="flex-1 overflow-y-auto p-6 sm:p-10 bg-white text-[#2A1810] custom-scrollbar space-y-6 print:p-8">
          {/* Provisional Banner if Applicable */}
          {doc.isProvisional && (
            <div className="bg-amber-50 border border-amber-300 rounded-lg p-3 text-xs text-amber-900 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0" />
              <span>{doc.provisionalNote}</span>
            </div>
          )}

          {/* Institutional Official Header */}
          <div className="text-center border-b-2 border-[#7A1526] pb-5 space-y-1">
            <div className="flex items-center justify-center gap-3 mb-2">
              <img src="/assets/nda-crest.png" alt="NDA Crest" className="h-12 w-auto" />
            </div>
            <h1 className="font-serif font-bold text-lg text-[#7A1526] tracking-wider uppercase">
              National Defence Academy, Khadakwasla, Pune
            </h1>
            <p className="font-serif italic text-xs text-[#5C4533]">
              Examination & Result Management System • Academic Branch
            </p>
            <div className="text-xs font-mono font-bold text-[#2A1810] pt-1">
              {doc.title.toUpperCase()}
            </div>
          </div>

          {/* Metadata Grid */}
          <div className="grid grid-cols-2 gap-4 text-xs border border-[#D5C6AF] p-4 rounded-lg bg-[#FAF6EE]/50">
            <div>
              <span className="font-semibold text-[#7A6451]">Document Ref:</span>{" "}
              <span className="font-mono">{doc.documentCode}</span>
            </div>
            <div>
              <span className="font-semibold text-[#7A6451]">Scope:</span>{" "}
              <span>{doc.targetScope}</span>
            </div>
            <div>
              <span className="font-semibold text-[#7A6451]">Archival Version:</span>{" "}
              <span className="font-mono">{doc.version}</span>
            </div>
            <div>
              <span className="font-semibold text-[#7A6451]">Generation Timestamp:</span>{" "}
              <span>{doc.lastGenerated}</span>
            </div>
          </div>

          {/* Server-Generated Document Notice */}
          <div className="space-y-2 border border-[#D5C6AF] rounded-lg p-5 bg-[#FAF6EE]/60 text-center">
            <h3 className="font-serif font-bold text-xs uppercase tracking-wider text-[#5C4533]">
              Server-Side Document Rendering
            </h3>
            <p className="text-xs text-[#7A6451] max-w-lg mx-auto leading-relaxed">
              This document is rendered directly on the backend from verified database records with SHA-256 content hashing and version tracking. Use the <strong>Download</strong> action on the document card (with a selected Result Run, Assessment, or Cadet) to generate the official PDF.
            </p>
          </div>

          {/* Official Signatory Block */}
          <div className="pt-10 grid grid-cols-3 gap-6 text-center text-xs text-[#5C4533] border-t border-[#D5C6AF] mt-10">
            <div>
              <div className="h-10"></div>
              <div className="border-t border-[#7A1526] pt-1.5 font-bold">Scrutiny Officer</div>
              <div className="text-[10px] text-[#7A6451]">Examination Section</div>
            </div>
            <div>
              <div className="h-10"></div>
              <div className="border-t border-[#7A1526] pt-1.5 font-bold">Head of Faculty / OIC</div>
              <div className="text-[10px] text-[#7A6451]">Academic Department</div>
            </div>
            <div>
              <div className="h-10"></div>
              <div className="border-t border-[#7A1526] pt-1.5 font-bold">Result Admin / Principal</div>
              <div className="text-[10px] text-[#7A6451]">National Defence Academy</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
