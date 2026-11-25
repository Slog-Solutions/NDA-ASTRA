import React, { useState } from "react";
import { Settings2, Play, CheckCircle2, AlertOctagon, RefreshCw, Search } from "lucide-react";
import { ExamStatusControlItem, ExamScheduleStatus } from "../../types/examination.types";

interface ExamStatusControlViewProps {
  statusControls: ExamStatusControlItem[];
  onUpdateStatus: (id: string, status: ExamScheduleStatus) => void;
}

export const ExamStatusControlView: React.FC<ExamStatusControlViewProps> = ({
  statusControls,
  onUpdateStatus,
}) => {
  const [searchTerm, setSearchTerm] = useState("");

  const filtered = statusControls.filter(
    (s) =>
      s.subjectName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.examCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.subjectCode.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#7A1526]/10 border border-[#7A1526]/20 flex items-center justify-center">
            <Settings2 className="w-5 h-5 text-[#7A1526]" />
          </div>
          <div>
            <h2 className="text-base font-serif font-bold text-[#2A1810]">
              Exam Lifecycle Status & Control Panel
            </h2>
            <p className="text-xs text-[#7A6451]">
              Live invigilation, marks entry unlock, and academic lockdown management.
            </p>
          </div>
        </div>

        <div className="relative w-full sm:w-64">
          <input
            type="text"
            placeholder="Search exam code..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-white border border-[#D5C6AF] rounded-lg pl-3 pr-8 py-1.5 text-xs text-[#2A1810] focus:ring-1 focus:ring-[#7A1526]"
          />
          <Search className="w-3.5 h-3.5 text-[#8C735D] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>
      </div>

      {/* Status Table */}
      <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F6EFE5] text-[#5C4533] text-[11px] font-bold uppercase tracking-wider border-b border-[#E8DEC8]">
                <th className="py-3 px-4">Exam Code</th>
                <th className="py-3 px-4">Subject</th>
                <th className="py-3 px-4">Class / Cohort</th>
                <th className="py-3 px-4">Exam Status</th>
                <th className="py-3 px-4">Marks Submission Status</th>
                <th className="py-3 px-4 text-center">Cadets</th>
                <th className="py-3 px-4 text-center">State Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE5D4] text-xs font-sans text-[#2A1810]">
              {filtered.map((item) => (
                <tr key={item.id} className="hover:bg-[#F7F1E6]">
                  <td className="py-3 px-4 font-bold text-[#1F2937]">
                    {item.examCode}
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-semibold text-[#111827]">{item.subjectName}</div>
                    <div className="text-[11px] text-[#6C533E]">{item.subjectCode}</div>
                  </td>
                  <td className="py-3 px-4 text-[#4B5563]">
                    {item.course} • {item.classGroup}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                        item.status === "Scheduled"
                          ? "bg-[#DEF7EC] text-[#03543F]"
                          : item.status === "Ongoing"
                          ? "bg-[#FDF6B2] text-[#723B13]"
                          : item.status === "Completed"
                          ? "bg-[#E1EFFE] text-[#1E429F]"
                          : "bg-gray-100 text-gray-700"
                      }`}
                    >
                      {item.status}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded text-[11px] font-medium ${
                        item.marksEntryStatus === "SUBMITTED"
                          ? "bg-[#DEF7EC] text-[#03543F]"
                          : item.marksEntryStatus === "IN_PROGRESS"
                          ? "bg-[#FEF08A]/50 text-[#854D0E]"
                          : "bg-[#F3F4F6] text-[#4B5563]"
                      }`}
                    >
                      {item.marksEntryStatus} ({item.submittedCount}/{item.cadetCount})
                    </span>
                  </td>
                  <td className="py-3 px-4 text-center font-semibold">
                    {item.cadetCount}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center justify-center gap-2">
                      {item.status === "Scheduled" && (
                        <button
                          onClick={() => onUpdateStatus(item.id, "Ongoing")}
                          className="px-2.5 py-1 rounded bg-[#B8860B] hover:bg-[#996F08] text-white text-[11px] font-semibold transition-colors cursor-pointer"
                        >
                          Start Exam
                        </button>
                      )}
                      {item.status === "Ongoing" && (
                        <button
                          onClick={() => onUpdateStatus(item.id, "Completed")}
                          className="px-2.5 py-1 rounded bg-[#2E7D32] hover:bg-[#236327] text-white text-[11px] font-semibold transition-colors cursor-pointer"
                        >
                          Conclude Exam
                        </button>
                      )}
                      {item.status === "Completed" && (
                        <span className="text-[11px] text-[#03543F] font-semibold flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Concluded
                        </span>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
