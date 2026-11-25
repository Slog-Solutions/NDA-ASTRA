import React, { useState } from "react";
import { Layers, Search, Download, Clock } from "lucide-react";
import { MarksStatusOverviewItem } from "../../types/marks.types";

interface EntryStatusViewProps {
  statusItems: MarksStatusOverviewItem[];
}

export const EntryStatusView: React.FC<EntryStatusViewProps> = ({ statusItems }) => {
  const [searchTerm, setSearchTerm] = useState("");

  const filtered = statusItems.filter(
    (item) =>
      item.subjectName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.subjectCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.instructorName.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#7A1526]/10 border border-[#7A1526]/20 flex items-center justify-center">
            <Layers className="w-5 h-5 text-[#7A1526]" />
          </div>
          <div>
            <h2 className="text-base font-serif font-bold text-[#2A1810]">
              Marks Entry Status Overview
            </h2>
            <p className="text-xs text-[#7A6451]">
              Monitor progress, submission compliance and deadlines across all academic departments.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-60">
            <input
              type="text"
              placeholder="Filter by subject or instructor..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-white border border-[#D5C6AF] rounded-lg pl-3 pr-8 py-1.5 text-xs text-[#2A1810] focus:ring-1 focus:ring-[#7A1526]"
            />
            <Search className="w-3.5 h-3.5 text-[#8C735D] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          <button
            onClick={() => {
              const csv =
                "SubjectCode,SubjectName,Instructor,EligibleCadets,Completed,Status,LockStatus,Deadline\n" +
                filtered
                  .map(
                    (f) =>
                      `${f.subjectCode},"${f.subjectName}","${f.instructorName}",${f.eligibleCadets},${f.entriesCompleted},${f.submissionStatus},${f.lockStatus},"${f.deadline}"`
                  )
                  .join("\n");
              const blob = new Blob([csv], { type: "text/csv" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = "NDA_Marks_Status_Report.csv";
              a.click();
            }}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white border border-[#D5C6AF] text-xs font-semibold text-[#4A3222] hover:bg-[#F5EFE6]"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Report</span>
          </button>
        </div>
      </div>

      {/* Status Table */}
      <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F6EFE5] text-[#5C4533] text-[11px] font-bold uppercase tracking-wider border-b border-[#E8DEC8]">
                <th className="py-3 px-4">Subject & Assessment</th>
                <th className="py-3 px-4">Stream & Course</th>
                <th className="py-3 px-4">Assigned Instructor</th>
                <th className="py-3 px-4 text-center">Progress</th>
                <th className="py-3 px-4 text-center">Submission Status</th>
                <th className="py-3 px-4 text-center">Lock Status</th>
                <th className="py-3 px-4">Deadline</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE5D4] text-xs font-sans text-[#2A1810]">
              {filtered.map((item) => {
                const percent = Math.round((item.entriesCompleted / item.eligibleCadets) * 100);
                return (
                  <tr key={item.id} className="hover:bg-[#F7F1E6]">
                    <td className="py-3 px-4">
                      <div className="font-bold text-[#111827]">{item.subjectName}</div>
                      <div className="text-[11px] text-[#6C533E]">{item.subjectCode} • {item.assessmentType}</div>
                    </td>
                    <td className="py-3 px-4 text-[#4B5563]">
                      {item.stream} • {item.course} (Sem {item.semester})
                    </td>
                    <td className="py-3 px-4 font-medium text-[#1F2937]">
                      {item.instructorName}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <div className="w-32 mx-auto">
                        <div className="flex justify-between text-[11px] font-semibold mb-1">
                          <span>{item.entriesCompleted}/{item.eligibleCadets}</span>
                          <span>{percent}%</span>
                        </div>
                        <div className="w-full h-1.5 bg-[#E5E7EB] rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              percent === 100 ? "bg-[#16A34A]" : "bg-[#B8860B]"
                            }`}
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                          item.submissionStatus === "SUBMITTED"
                            ? "bg-[#DEF7EC] text-[#03543F]"
                            : item.submissionStatus === "DRAFT"
                            ? "bg-[#FEF08A]/50 text-[#854D0E]"
                            : "bg-[#FDE8E8] text-[#9B1C1C]"
                        }`}
                      >
                        {item.submissionStatus}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded text-[11px] font-medium ${
                          item.lockStatus === "LOCKED"
                            ? "bg-[#F3F4F6] text-[#4B5563] border border-gray-300"
                            : "bg-[#DEF7EC] text-[#03543F]"
                        }`}
                      >
                        {item.lockStatus}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-[#4B5563]">
                      <div className="flex items-center gap-1.5">
                        <Clock className="w-3 h-3 text-[#C5A059]" />
                        <span>{item.deadline}</span>
                      </div>
                      {item.isOverdue && (
                        <span className="text-[10px] text-red-600 font-bold block mt-0.5">
                          Deadline Exceeded
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

