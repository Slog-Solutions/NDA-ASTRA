import React, { useState } from "react";
import { BookOpenCheck, Lock, Edit3, Search } from "lucide-react";
import { SubjectMaxMarksItem } from "../../types/examination.types";

interface SubjectMaxMarksViewProps {
  maxMarksList: SubjectMaxMarksItem[];
}

export const SubjectMaxMarksView: React.FC<SubjectMaxMarksViewProps> = ({
  maxMarksList,
}) => {
  const [searchTerm, setSearchTerm] = useState("");

  const filtered = maxMarksList.filter(
    (m) =>
      m.subjectName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.subjectCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.stream.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#7A1526]/10 border border-[#7A1526]/20 flex items-center justify-center">
            <BookOpenCheck className="w-5 h-5 text-[#7A1526]" />
          </div>
          <div>
            <h2 className="text-base font-serif font-bold text-[#2A1810]">
              Subject Maximum Marks Configuration
            </h2>
            <p className="text-xs text-[#7A6451]">
              Statutory academic max marks benchmarks and ceiling configurations per syllabus.
            </p>
          </div>
        </div>

        <div className="relative w-full sm:w-64">
          <input
            type="text"
            placeholder="Search subject code / name..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-white border border-[#D5C6AF] rounded-lg pl-3 pr-8 py-1.5 text-xs text-[#2A1810] focus:ring-1 focus:ring-[#7A1526]"
          />
          <Search className="w-3.5 h-3.5 text-[#8C735D] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>
      </div>

      {/* Table */}
      <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F6EFE5] text-[#5C4533] text-[11px] font-bold uppercase tracking-wider border-b border-[#E8DEC8]">
                <th className="py-3 px-4">Subject Code</th>
                <th className="py-3 px-4">Subject Name</th>
                <th className="py-3 px-4">Stream & Sem</th>
                <th className="py-3 px-4">Assessment Component</th>
                <th className="py-3 px-4 text-center">Theory Max</th>
                <th className="py-3 px-4 text-center">Practical Max</th>
                <th className="py-3 px-4 text-center">Total Max</th>
                <th className="py-3 px-4 text-center">Weight (%)</th>
                <th className="py-3 px-4 text-center">Policy Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE5D4] text-xs font-sans text-[#2A1810]">
              {filtered.map((item) => (
                <tr key={item.id} className="hover:bg-[#F7F1E6]">
                  <td className="py-3 px-4 font-semibold text-[#1F2937]">
                    {item.subjectCode}
                  </td>
                  <td className="py-3 px-4 font-medium text-[#111827]">
                    {item.subjectName}
                  </td>
                  <td className="py-3 px-4 text-[#4B5563]">
                    {item.stream} • Sem {item.semester}
                  </td>
                  <td className="py-3 px-4">
                    <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-[#FAF2E6] text-[#7A1526] border border-[#C5A059]/30">
                      {item.assessmentType}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-center font-semibold">
                    {item.theoryMax ?? "—"}
                  </td>
                  <td className="py-3 px-4 text-center font-semibold">
                    {item.practicalMax ?? "—"}
                  </td>
                  <td className="py-3 px-4 text-center font-bold text-[#7A1526]">
                    {item.maxMarks}
                  </td>
                  <td className="py-3 px-4 text-center font-medium">
                    {item.weightage}%
                  </td>
                  <td className="py-3 px-4 text-center">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#DEF7EC] text-[#03543F]">
                      <Lock className="w-2.5 h-2.5" /> {item.policyVersion}
                    </span>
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
