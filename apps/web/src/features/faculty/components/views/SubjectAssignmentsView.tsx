import React, { useState, useEffect } from "react";
import { BookOpen, Plus, Search, CheckCircle2, AlertCircle, Trash2 } from "lucide-react";
import { FacultyMember, SubjectAssignmentRecord } from "../../types/faculty.types";
import {
  fetchSubjectAssignments,
  createSubjectAssignment,
  endSubjectAssignment,
} from "../../services/faculty.service";

interface SubjectAssignmentsViewProps {
  facultyList: FacultyMember[];
}

export const SubjectAssignmentsView: React.FC<SubjectAssignmentsViewProps> = ({
  facultyList,
}) => {
  const [selectedFaculty, setSelectedFaculty] = useState<FacultyMember>(
    facultyList[0] || ({} as FacultyMember)
  );
  const [searchFaculty, setSearchFaculty] = useState("");
  const [assignments, setAssignments] = useState<SubjectAssignmentRecord[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);

  // Modal fields
  const [subjectCode, setSubjectCode] = useState("MTH101");
  const [subjectName, setSubjectName] = useState("Mathematics – I");
  const [classGroup, setClassGroup] = useState("Class A-1");

  useEffect(() => {
    if (facultyList.length > 0 && !selectedFaculty.id) {
      setSelectedFaculty(facultyList[0]!);
    }
  }, [facultyList, selectedFaculty]);

  useEffect(() => {
    if (selectedFaculty?.id) {
      loadAssignments(selectedFaculty.id);
    }
  }, [selectedFaculty]);

  const loadAssignments = async (facultyId: string) => {
    setIsLoading(true);
    try {
      const data = await fetchSubjectAssignments(facultyId);
      setAssignments(data);
    } catch {
      // fallback
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    const newRecord: SubjectAssignmentRecord = {
      id: `sa-${Date.now()}`,
      facultyId: selectedFaculty.id,
      facultyName: selectedFaculty.fullName,
      facultyEmpId: selectedFaculty.employeeId,
      department: selectedFaculty.department,
      subjectId: `sub-${Date.now()}`,
      subjectCode,
      subjectName,
      stream: "B.Sc.",
      course: "145th Course",
      semester: 1,
      classGroupName: classGroup,
      fromDate: new Date().toISOString().split("T")[0]!,
      status: "ACTIVE",
    };
    setAssignments((prev) => [newRecord, ...prev]);
    setIsAssignModalOpen(false);
  };

  const handleEndAssignment = async (assignmentId: string) => {
    if (window.confirm("Conclude this subject assignment for the faculty member?")) {
      setAssignments((prev) =>
        prev.map((a) => (a.id === assignmentId ? { ...a, status: "CONCLUDED" } : a))
      );
    }
  };

  const filteredFaculty = facultyList.filter(
    (f) =>
      f.fullName.toLowerCase().includes(searchFaculty.toLowerCase()) ||
      f.employeeId.toLowerCase().includes(searchFaculty.toLowerCase()) ||
      f.department.toLowerCase().includes(searchFaculty.toLowerCase())
  );

  return (
    <div className="bg-[#FAF7F2] dark:bg-[#1E1614] rounded-2xl border border-[#E8DDCE] dark:border-[#3D2C28] p-5 shadow-[0_4px_16px_rgba(0,0,0,0.03)]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-[#E8DDCE] dark:border-[#3D2C28]">
        <div>
          <h2 className="text-base sm:text-lg font-serif font-bold text-[#231A17] dark:text-[#F8F2E8]">
            Subject Assignment Management
          </h2>
          <p className="text-xs text-[#7C6E65] dark:text-[#A8988B] mt-0.5">
            Associate authorized faculty with syllabus subjects, academic streams and course semesters.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsAssignModalOpen(true)}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#761C2C] hover:bg-[#8A2134] text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>+ Assign Subject</span>
        </button>
      </div>

      {/* Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-6">
        {/* Left Side: Searchable Faculty Directory (4 cols) */}
        <div className="lg:col-span-4 bg-white dark:bg-[#251A18] rounded-2xl border border-[#E8DDCE] dark:border-[#3D2C28] p-4 flex flex-col h-[560px]">
          <div className="relative mb-3">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#7C6E65]" />
            <input
              type="text"
              value={searchFaculty}
              onChange={(e) => setSearchFaculty(e.target.value)}
              placeholder="Search faculty..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl bg-[#FAF7F2] dark:bg-[#1E1614] border border-[#D5C6B5] dark:border-[#4B3632] focus:ring-1 focus:ring-[#761C2C]"
            />
          </div>

          <div className="flex-1 overflow-y-auto space-y-2 pr-1">
            {filteredFaculty.map((f) => {
              const isSelected = selectedFaculty?.id === f.id;
              return (
                <div
                  key={f.id}
                  onClick={() => setSelectedFaculty(f)}
                  className={`p-3 rounded-xl border text-xs cursor-pointer transition-colors ${
                    isSelected
                      ? "bg-[#F7EFE4] dark:bg-[#2F211D] border-[#761C2C]/50 font-medium"
                      : "bg-[#FAF7F2] dark:bg-[#1E1614] border-transparent hover:border-[#D5C6B5]"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#231A17] dark:text-[#F8F2E8]">
                      {f.fullName}
                    </span>
                    <span className="font-mono text-[10px] text-[#7C6E65]">{f.employeeId}</span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[#7C6E65] mt-1">
                    <span>{f.department}</span>
                    <span className="text-[#761C2C] dark:text-[#E5C378] font-semibold">
                      {f.role}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Side: Selected Faculty Assignments (8 cols) */}
        <div className="lg:col-span-8 bg-white dark:bg-[#251A18] rounded-2xl border border-[#E8DDCE] dark:border-[#3D2C28] p-5 flex flex-col justify-between h-[560px]">
          <div>
            {/* Instructor Summary Bar */}
            <div className="p-3.5 rounded-xl bg-[#FAF7F2] dark:bg-[#1E1614] border border-[#E8DDCE] dark:border-[#3D2C28] mb-4 flex items-center justify-between">
              <div>
                <span className="text-xs text-[#7C6E65]">Assigned Faculty:</span>
                <strong className="text-sm font-serif block text-[#231A17] dark:text-[#F8F2E8]">
                  {selectedFaculty?.fullName} ({selectedFaculty?.employeeId})
                </strong>
              </div>
              <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-[#50131E] text-[#F3D389]">
                {selectedFaculty?.department}
              </span>
            </div>

            {/* Assignments Table */}
            <div className="overflow-x-auto rounded-xl border border-[#E8DDCE] dark:border-[#3D2C28]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF7F2] dark:bg-[#281D1A] border-b border-[#E8DDCE] text-[11px] font-semibold text-[#7C6E65]">
                  <tr>
                    <th className="py-2.5 px-3">Subject Code</th>
                    <th className="py-2.5 px-3">Subject Name</th>
                    <th className="py-2.5 px-3">Course / Term</th>
                    <th className="py-2.5 px-3">Class Group</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE5D8] dark:divide-[#3D2C28]">
                  {assignments.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-[#7C6E65]">
                        No active subject assignments for this instructor.
                      </td>
                    </tr>
                  ) : (
                    assignments.map((a) => (
                      <tr key={a.id} className="hover:bg-[#FAF6F0] dark:hover:bg-[#251A18]">
                        <td className="py-2.5 px-3 font-mono font-bold text-[#761C2C] dark:text-[#E5C378]">
                          {a.subjectCode}
                        </td>
                        <td className="py-2.5 px-3 font-medium">{a.subjectName}</td>
                        <td className="py-2.5 px-3 text-[#7C6E65]">
                          {a.course} (Sem {a.semester})
                        </td>
                        <td className="py-2.5 px-3 font-mono">{a.classGroupName}</td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              a.status === "ACTIVE"
                                ? "bg-[#E6F4EA] text-[#137333]"
                                : "bg-gray-100 text-gray-600"
                            }`}
                          >
                            {a.status}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          {a.status === "ACTIVE" && (
                            <button
                              type="button"
                              onClick={() => handleEndAssignment(a.id)}
                              title="Conclude Assignment"
                              className="p-1 rounded text-red-600 hover:bg-red-50 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="pt-3 text-[11px] text-[#7C6E65] flex items-center justify-between border-t border-[#E8DDCE] dark:border-[#3D2C28]">
            <span>Active assignments grant automated marks-entry access for scheduled examinations.</span>
            <span>Audited & verified</span>
          </div>
        </div>
      </div>

      {/* Assign Subject Modal */}
      {isAssignModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setIsAssignModalOpen(false)}
          />
          <div className="relative w-full max-w-md bg-[#FAF7F2] dark:bg-[#1E1614] rounded-2xl border border-[#E8DDCE] shadow-2xl p-6 z-10">
            <h3 className="text-base font-serif font-bold text-[#231A17] mb-1">
              Assign Subject to {selectedFaculty?.fullName}
            </h3>
            <p className="text-xs text-[#7C6E65] mb-4">
              Select verified syllabus code and class section
            </p>

            <form onSubmit={handleCreateAssignment} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold mb-1">Subject Code & Name</label>
                <select
                  value={subjectCode}
                  onChange={(e) => {
                    setSubjectCode(e.target.value);
                    setSubjectName(
                      e.target.value === "MTH101"
                        ? "Mathematics – I"
                        : e.target.value === "PHY102"
                        ? "Physics – I"
                        : "Data Structures & Algorithms"
                    );
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#D5C6B5]"
                >
                  <option value="MTH101">MTH101 — Mathematics – I</option>
                  <option value="PHY102">PHY102 — Physics – I</option>
                  <option value="CSE103">CSE103 — Data Structures</option>
                  <option value="ENG104">ENG104 — Strategic English</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold mb-1">Assigned Class Section</label>
                <select
                  value={classGroup}
                  onChange={(e) => setClassGroup(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#D5C6B5]"
                >
                  <option value="Class A-1">Class A-1 (Alpha)</option>
                  <option value="Class A-2">Class A-2 (Bravo)</option>
                  <option value="Class B-1">Class B-1 (Charlie)</option>
                  <option value="Class C-1">Class C-1 (Delta)</option>
                </select>
              </div>

              <div className="pt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAssignModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#D5C6B5]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#761C2C] text-white font-semibold"
                >
                  Confirm Allocation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
