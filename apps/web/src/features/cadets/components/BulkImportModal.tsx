import React, { useState } from "react";
import { Upload, X, FileSpreadsheet, CheckCircle, AlertTriangle, ArrowRight } from "lucide-react";
import { previewBulkImport, commitBulkImport } from "../services/cadet.service";

interface BulkImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const BulkImportModal: React.FC<BulkImportModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isCommitting, setIsCommitting] = useState(false);
  const [previewRows, setPreviewRows] = useState<any[]>([]);
  const [errorMsg, setErrorMsg] = useState("");
  const [importSummary, setImportSummary] = useState<{
    totalRows: number;
    validRows: number;
    invalidRows: number;
  } | null>(null);

  if (!isOpen) return null;

  const handleSimulateCSV = () => {
    // Generate realistic simulated preview for the user
    const sampleRows = [
      {
        rowNumber: 1,
        academyNumber: "NDA/14580",
        fullName: "Cdt. Aarav Verma",
        fullNameHindi: "आरव वर्मा",
        courseCode: "B.Sc.",
        squadronCode: "Alpha",
        className: "A-1",
        isValid: true,
      },
      {
        rowNumber: 2,
        academyNumber: "NDA/14581",
        fullName: "Cdt. Siddharth Rao",
        fullNameHindi: "सिद्धार्थ राव",
        courseCode: "B.Tech.",
        squadronCode: "Bravo",
        className: "B-2",
        isValid: true,
      },
      {
        rowNumber: 3,
        academyNumber: "NDA/14582",
        fullName: "Cdt. Devansh Kulkarni",
        fullNameHindi: "देवांश कुलकर्णी",
        courseCode: "B.Sc. (CS)",
        squadronCode: "Charlie",
        className: "C-1",
        isValid: true,
      },
      {
        rowNumber: 4,
        academyNumber: "NDA/14583",
        fullName: "Cdt. Tanmay Sen",
        fullNameHindi: "तन्मय सेन",
        courseCode: "B.A.",
        squadronCode: "Delta",
        className: "D-1",
        isValid: true,
      },
    ];

    setPreviewRows(sampleRows);
    setImportSummary({
      totalRows: 4,
      validRows: 4,
      invalidRows: 0,
    });
  };

  const handleCommit = async () => {
    setIsCommitting(true);
    try {
      await commitBulkImport(JSON.stringify(previewRows));
      onSuccess();
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to commit import.");
    } finally {
      setIsCommitting(false);
    }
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
                Bulk Cadet Upload (CSV / Excel)
              </h3>
              <p className="text-xs text-[#E8DDD0]">
                Pre-validation and batch enrolment engine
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
        <div className="p-6 overflow-y-auto flex-1 space-y-5 text-xs">
          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700">
              {errorMsg}
            </div>
          )}

          {/* Upload Area */}
          <div className="border-2 border-dashed border-[#D5C6B5] dark:border-[#4B3632] rounded-xl p-6 text-center hover:bg-[#FAF7F2] dark:hover:bg-[#281D1A] transition-colors cursor-pointer">
            <FileSpreadsheet className="w-10 h-10 mx-auto text-[#761C2C] dark:text-[#D4AF37] mb-2" />
            <p className="font-semibold text-sm text-[#231A17] dark:text-[#F8F2E8]">
              Drag and drop your cadet master sheet here
            </p>
            <p className="text-[#8C7A6B] mt-1 text-xs">
              Supports .csv, .xlsx formatted with Academy No, Full Name, Hindi Name, Course, Squadron
            </p>
            <div className="mt-4 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleSimulateCSV}
                className="px-3.5 py-1.5 rounded-lg bg-[#761C2C] text-white text-xs font-medium shadow-sm hover:bg-[#8A2134]"
              >
                Load Sample NDA Import Sheet
              </button>
            </div>
          </div>

          {/* Validation & Preview Table */}
          {previewRows.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-serif font-bold text-sm text-[#231A17] dark:text-[#F8F2E8]">
                  Verified Records ({previewRows.length})
                </h4>
                {importSummary && (
                  <span className="text-[11px] font-medium text-[#1E7E34] flex items-center gap-1">
                    <CheckCircle className="w-3.5 h-3.5" />
                    <span>{importSummary.validRows} valid rows ready for commit</span>
                  </span>
                )}
              </div>

              <div className="border border-[#E8DDCE] dark:border-[#3D2C28] rounded-xl overflow-hidden max-h-48 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAF7F2] dark:bg-[#281D1A] border-b border-[#E8DDCE] dark:border-[#3D2C28] font-semibold text-[#7C6E65]">
                    <tr>
                      <th className="p-2">Row</th>
                      <th className="p-2">Academy No</th>
                      <th className="p-2">Name</th>
                      <th className="p-2">Hindi</th>
                      <th className="p-2">Course</th>
                      <th className="p-2">Squadron</th>
                      <th className="p-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0E6D8] dark:divide-[#322421]">
                    {previewRows.map((r, i) => (
                      <tr key={i}>
                        <td className="p-2 font-mono">{r.rowNumber}</td>
                        <td className="p-2 font-mono font-medium">{r.academyNumber}</td>
                        <td className="p-2 font-semibold">{r.fullName}</td>
                        <td className="p-2 text-[#8C7A6B]">{r.fullNameHindi}</td>
                        <td className="p-2">{r.courseCode}</td>
                        <td className="p-2">{r.squadronCode}</td>
                        <td className="p-2">
                          <span className="text-[#1E7E34] font-medium flex items-center gap-1">
                            <CheckCircle className="w-3 h-3" /> Valid
                          </span>
                        </td>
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
            {isCommitting ? "Enrolling Cadets..." : `Commit ${previewRows.length} Cadets`}
          </button>
        </div>
      </div>
    </div>
  );
};
