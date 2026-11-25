import React, { useState } from "react";
import { X, Upload, CheckCircle2, FileSpreadsheet, AlertCircle } from "lucide-react";

interface BulkFacultyImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const BulkFacultyImportModal: React.FC<BulkFacultyImportModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [previewRows, setPreviewRows] = useState<any[]>([]);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) {
      setFile(f);
      // Sample parsed rows
      setPreviewRows([
        { empId: "FAC0111", name: "Dr. Alok Verma", dept: "Physics", desig: "Assistant Professor", role: "Instructor" },
        { empId: "FAC0112", name: "Cdr. K. Saxena", dept: "Aerospace", desig: "Associate Professor", role: "Instructor" },
        { empId: "FAC0113", name: "Dr. Meenakshi S.", dept: "Humanities", desig: "Professor", role: "HoF" },
      ]);
    }
  };

  const handleImport = () => {
    setIsUploading(true);
    setTimeout(() => {
      setIsUploading(false);
      onSuccess();
      onClose();
    }, 600);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/50 backdrop-blur-xs" onClick={onClose} />
      <div className="relative w-full max-w-xl bg-[#FAF7F2] dark:bg-[#1E1614] rounded-2xl border border-[#E8DDCE] dark:border-[#3D2C28] shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-5 bg-gradient-to-r from-[#50131E] to-[#761C2C] text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center">
              <Upload className="w-5 h-5 text-[#E5C378]" />
            </div>
            <div>
              <h3 className="text-base font-serif font-bold tracking-wide">
                Bulk Import Faculty Records
              </h3>
              <p className="text-xs text-[#E0D3C1]">
                Upload CSV or Excel (.xlsx) roster file
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[#E0D3C1] hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4 text-xs">
          <div className="border-2 border-dashed border-[#D5C6B5] dark:border-[#4B3632] rounded-2xl p-6 text-center bg-white dark:bg-[#251A18]">
            <FileSpreadsheet className="w-10 h-10 text-[#761C2C] dark:text-[#E5C378] mx-auto mb-2" />
            <span className="font-semibold block text-[#231A17] dark:text-[#F8F2E8]">
              {file ? file.name : "Select or drag & drop faculty spreadsheet"}
            </span>
            <span className="text-[11px] text-[#7C6E65] block mt-1">
              Supports .csv, .xlsx formats (Max 10 MB)
            </span>
            <label className="mt-3 inline-block px-4 py-2 rounded-xl bg-[#761C2C] text-white font-semibold cursor-pointer hover:bg-[#8A2134]">
              Browse File
              <input
                type="file"
                accept=".csv, .xlsx"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          </div>

          {previewRows.length > 0 && (
            <div className="space-y-2">
              <span className="font-bold text-[#761C2C] dark:text-[#E5C378]">
                Preview ({previewRows.length} valid rows detected):
              </span>
              <div className="overflow-x-auto rounded-xl border border-[#D5C6B5] dark:border-[#4B3632] bg-white dark:bg-[#251A18]">
                <table className="w-full text-left text-[11px]">
                  <thead className="bg-[#FAF7F2] dark:bg-[#281D1A] border-b border-[#E8DDCE] font-semibold text-[#7C6E65]">
                    <tr>
                      <th className="py-2 px-3">Emp ID</th>
                      <th className="py-2 px-3">Name</th>
                      <th className="py-2 px-3">Dept</th>
                      <th className="py-2 px-3">Role</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE5D8]">
                    {previewRows.map((r) => (
                      <tr key={r.empId}>
                        <td className="py-2 px-3 font-mono">{r.empId}</td>
                        <td className="py-2 px-3 font-medium">{r.name}</td>
                        <td className="py-2 px-3">{r.dept}</td>
                        <td className="py-2 px-3">{r.role}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-white dark:bg-[#251A18] border-t border-[#E8DDCE] dark:border-[#3D2C28] flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-[#D5C6B5] dark:border-[#4B3632] hover:bg-[#F0E6D8]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!file || isUploading}
            onClick={handleImport}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#761C2C] hover:bg-[#8A2134] text-white font-semibold disabled:opacity-50"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{isUploading ? "Importing Records..." : "Confirm & Ingest Roster"}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
