import React, { useState } from "react";
import { X, Upload, FileSpreadsheet, CheckCircle2 } from "lucide-react";

interface BulkMarksImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (count: number) => void;
  maxMarks: number;
}

export const BulkMarksImportModal: React.FC<BulkMarksImportModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  maxMarks,
}) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedFile(e.target.files[0]);
    }
  };

  const handleUpload = () => {
    if (!selectedFile) return;
    setIsUploading(true);
    setTimeout(() => {
      setIsUploading(false);
      onSuccess(142);
      onClose();
    }, 900);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-[#FCF9F5] rounded-2xl border border-[#D5C6AF] shadow-2xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#4A0E17] via-[#5A141F] to-[#3D0C14] text-white px-5 py-4 flex items-center justify-between border-b border-[#761C2C]/60">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#7A1526] border border-[#C5A059]/40 flex items-center justify-center">
              <Upload className="w-5 h-5 text-[#E5C378]" />
            </div>
            <div>
              <h2 className="text-base font-serif font-bold text-[#F8F2E8]">
                Bulk Upload Cadet Marks
              </h2>
              <p className="text-xs text-[#E0D3C1]">
                Upload CSV or Excel Marks Matrix
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4 text-xs text-[#2A1810]">
          <div className="border-2 border-dashed border-[#D5C6AF] rounded-xl p-8 text-center bg-white/70 hover:bg-white transition-colors cursor-pointer relative">
            <input
              type="file"
              accept=".csv,.xlsx,.xls"
              onChange={handleFileChange}
              className="absolute inset-0 opacity-0 cursor-pointer"
            />
            <FileSpreadsheet className="w-12 h-12 text-[#7A1526] mx-auto mb-3" />
            <p className="font-semibold text-sm text-[#2A1810]">
              {selectedFile ? selectedFile.name : "Click or drag marks sheet here"}
            </p>
            <p className="text-[#6C533E] mt-1 text-[11px]">
              Supported formats: .CSV, .XLSX (Scale: 0 – {maxMarks})
            </p>
          </div>

          <div className="p-3 bg-[#FAF6F0] rounded-lg border border-[#E8DEC8] flex items-center justify-between">
            <span className="text-[#6C533E]">Download Standard Marks Entry Template:</span>
            <button
              onClick={() => {
                const csvData =
                  "AcademyNumber,CadetName,Marks,IsAbsent,IsATC,Remarks\nNDA/154/001,Cdt. Arjun Singh,92,FALSE,FALSE,\nNDA/154/002,Cdt. Vihaan Sharma,88,FALSE,FALSE,\nNDA/154/005,Cdt. Ishaan Verma,,TRUE,FALSE,Medical leave";
                const blob = new Blob([csvData], { type: "text/csv" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = "NDA_Marks_Template_CSE201.csv";
                a.click();
              }}
              className="text-[#7A1526] hover:underline font-semibold"
            >
              Download .CSV
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-[#F6EFE5] border-t border-[#E8DEC8] flex items-center justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-[#D5C6AF] bg-white hover:bg-[#F5EFE6] text-[#4A3222] font-medium"
          >
            Cancel
          </button>
          <button
            disabled={!selectedFile || isUploading}
            onClick={handleUpload}
            className="flex items-center gap-2 px-5 py-2 rounded-lg bg-[#7A1526] hover:bg-[#63101E] disabled:opacity-50 text-white font-semibold shadow-sm border border-[#8E1B2D]"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{isUploading ? "Validating & Importing..." : "Confirm & Import"}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

