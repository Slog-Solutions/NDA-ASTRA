import React, { useState } from "react";
import { Upload, X, FileSpreadsheet, CheckCircle } from "lucide-react";

interface BulkSubjectImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const BulkSubjectImportModal: React.FC<BulkSubjectImportModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [isCommitting, setIsCommitting] = useState(false);
  const [previewRows, setPreviewRows] = useState<any[]>([]);

  if (!isOpen) return null;

  const handleSimulateCSV = () => {
    setPreviewRows([
      { code: "MAS201", name: "Advanced Calculus & Complex Variables", stream: "B.Sc.", credits: 4, theoryMax: 70, practicalMax: 30 },
      { code: "PHY202", name: "Electromagnetism & Quantum Basics", stream: "B.Sc.", credits: 4, theoryMax: 60, practicalMax: 40 },
      { code: "AERO203", name: "Aerodynamics & Flight Dynamics", stream: "B.Tech.", credits: 4, theoryMax: 70, practicalMax: 30 },
      { code: "MIL204", name: "Military Strategy & Geopolitics", stream: "B.A.", credits: 3, theoryMax: 100, practicalMax: 0 },
    ]);
  };

  const handleCommit = () => {
    setIsCommitting(true);
    setTimeout(() => {
      setIsCommitting(false);
      onSuccess();
      onClose();
    }, 700);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in select-none">
      <div className="bg-white dark:bg-[#1E1614] rounded-2xl border border-[#D5C6B5] dark:border-[#4B3632] shadow-2xl max-w-2xl w-full overflow-hidden flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="bg-[#761C2C] text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#D4AF37]/20 flex items-center justify-center text-[#D4AF37]">
              <Upload className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-serif font-bold text-base sm:text-lg tracking-tight">
                Bulk Subject Master Upload (CSV / Excel)
              </h3>
              <p className="text-xs text-[#E8DDD0]">
                Pre-validation and curriculum batch ingestion engine
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-[#8A2134] text-[#E8DDD0] hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto flex-1 space-y-4 text-xs">
          <div className="border-2 border-dashed border-[#D5C6B5] dark:border-[#4B3632] rounded-xl p-6 text-center hover:bg-[#FAF7F2] dark:hover:bg-[#281D1A] transition-colors cursor-pointer">
            <FileSpreadsheet className="w-10 h-10 mx-auto text-[#761C2C] dark:text-[#D4AF37] mb-2" />
            <p className="font-semibold text-sm text-[#231A17] dark:text-[#F8F2E8]">
              Upload Subject Definitions Master File
            </p>
            <p className="text-[#8C7A6B] mt-1 text-xs">
              Columns: Subject Code, Subject Name, Stream, Credits, Theory Max, Practical Max
            </p>
            <div className="mt-4">
              <button
                type="button"
                onClick={handleSimulateCSV}
                className="px-3.5 py-1.5 rounded-lg bg-[#761C2C] text-white text-xs font-medium shadow-sm hover:bg-[#8A2134]"
              >
                Load Sample Subject Batch Data
              </button>
            </div>
          </div>

          {previewRows.length > 0 && (
            <div className="space-y-2">
              <h4 className="font-semibold text-xs text-[#231A17] dark:text-[#F8F2E8] flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                <CheckCircle className="w-3.5 h-3.5" />
                <span>{previewRows.length} Valid Records Ready to Ingest</span>
              </h4>

              <div className="border border-[#E8DDCE] dark:border-[#3D2C28] rounded-xl overflow-hidden max-h-48 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAF7F2] dark:bg-[#281D1A] font-semibold text-[#7C6E65]">
                    <tr>
                      <th className="p-2">Code</th>
                      <th className="p-2">Name</th>
                      <th className="p-2">Stream</th>
                      <th className="p-2 text-center">Credits</th>
                      <th className="p-2 text-center">Theory</th>
                      <th className="p-2 text-center">Practical</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0E6D8] dark:divide-[#322421]">
                    {previewRows.map((r, i) => (
                      <tr key={i}>
                        <td className="p-2 font-mono font-bold text-[#761C2C] dark:text-[#D4AF37]">{r.code}</td>
                        <td className="p-2 font-semibold">{r.name}</td>
                        <td className="p-2">{r.stream}</td>
                        <td className="p-2 text-center">{r.credits}</td>
                        <td className="p-2 text-center">{r.theoryMax}</td>
                        <td className="p-2 text-center">{r.practicalMax}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-[#FAF7F2] dark:bg-[#281D1A] border-t border-[#E8DDCE] dark:border-[#3D2C28] flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-[#D5C6B5] dark:border-[#4B3632] text-xs font-medium hover:bg-[#F0E6D8]"
          >
            Cancel
          </button>

          <button
            type="button"
            disabled={previewRows.length === 0 || isCommitting}
            onClick={handleCommit}
            className="px-5 py-2 rounded-lg bg-[#761C2C] hover:bg-[#8A2134] disabled:opacity-40 text-white text-xs font-bold shadow-md transition-all"
          >
            {isCommitting ? "Ingesting..." : `Commit ${previewRows.length} Subjects`}
          </button>
        </div>
      </div>
    </div>
  );
};
