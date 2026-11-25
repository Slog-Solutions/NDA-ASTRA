import React, { useState, useEffect } from "react";
import { Monitor, Plus, CheckCircle2, Search } from "lucide-react";
import { ClassAssignmentRecord } from "../../types/faculty.types";
import { fetchClassAssignments } from "../../services/faculty.service";

export const ClassAssignmentsView: React.FC = () => {
  const [classAssignments, setClassAssignments] = useState<ClassAssignmentRecord[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);

  // New allocation form
  const [newClass, setNewClass] = useState("A-1");
  const [newCourse, setNewCourse] = useState("145th Course (B.Sc.)");
  const [newSubject, setNewSubject] = useState("MTH101");
  const [newFaculty, setNewFaculty] = useState("Col. Arvind Sharma");
  const [hours, setHours] = useState(4);

  useEffect(() => {
    fetchClassAssignments().then(setClassAssignments);
  }, []);

  const handleCreateAssignment = (e: React.FormEvent) => {
    e.preventDefault();
    const created: ClassAssignmentRecord = {
      id: `ca-${Date.now()}`,
      classGroupId: `cls-${Date.now()}`,
      classCode: newClass,
      className: `Class ${newClass}`,
      course: newCourse,
      semester: 1,
      subjectCode: newSubject,
      subjectName: newSubject === "MTH101" ? "Mathematics – I" : "Physics – I",
      facultyId: "fac-101",
      facultyName: newFaculty,
      facultyEmpId: "FAC0101",
      workloadHours: hours,
      status: "ACTIVE",
    };
    setClassAssignments([created, ...classAssignments]);
    setIsAssignModalOpen(false);
  };

  const filtered = classAssignments.filter(
    (c) =>
      c.className.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.facultyName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.subjectCode.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="bg-[#FAF7F2] dark:bg-[#1E1614] rounded-2xl border border-[#E8DDCE] dark:border-[#3D2C28] p-5 shadow-[0_4px_16px_rgba(0,0,0,0.03)]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-[#E8DDCE] dark:border-[#3D2C28]">
        <div>
          <h2 className="text-base sm:text-lg font-serif font-bold text-[#231A17] dark:text-[#F8F2E8]">
            Class Assignment Management
          </h2>
          <p className="text-xs text-[#7C6E65] dark:text-[#A8988B] mt-0.5">
            HoF / Course OIC authorized section allocations across courses, semesters and cadet batches.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsAssignModalOpen(true)}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#761C2C] hover:bg-[#8A2134] text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>+ Assign Class to Instructor</span>
        </button>
      </div>

      {/* Filter and Search */}
      <div className="my-5 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#7C6E65]" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search class, faculty or subject..."
            className="w-full pl-8 pr-3 py-2 text-xs rounded-xl bg-white dark:bg-[#251A18] border border-[#D5C6B5] dark:border-[#4B3632]"
          />
        </div>
        <div className="text-xs text-[#7C6E65]">
          Active Class Allocations: <strong>{classAssignments.length} sections</strong>
        </div>
      </div>

      {/* Class Allocation Matrix Table */}
      <div className="overflow-x-auto rounded-xl border border-[#E8DDCE] dark:border-[#3D2C28] bg-white dark:bg-[#251A18]">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#FAF7F2] dark:bg-[#281D1A] border-b border-[#E8DDCE] dark:border-[#3D2C28] text-[11px] font-semibold text-[#7C6E65]">
            <tr>
              <th className="py-3 px-4">Class Code</th>
              <th className="py-3 px-4">Academy Course</th>
              <th className="py-3 px-4">Subject</th>
              <th className="py-3 px-4">Assigned Instructor</th>
              <th className="py-3 px-4 text-center">Weekly Hours</th>
              <th className="py-3 px-4 text-center">Status</th>
              <th className="py-3 px-4 text-center">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFE5D8] dark:divide-[#3D2C28]">
            {filtered.map((item) => (
              <tr key={item.id} className="hover:bg-[#FAF6F0] dark:hover:bg-[#251A18]">
                <td className="py-3 px-4 font-mono font-bold text-[#761C2C] dark:text-[#E5C378]">
                  {item.className}
                </td>
                <td className="py-3 px-4 text-[#55463D] dark:text-[#D9C4A5]">{item.course}</td>
                <td className="py-3 px-4">
                  <span className="font-mono font-semibold">{item.subjectCode}</span>
                  <span className="text-[11px] text-[#7C6E65] block">{item.subjectName}</span>
                </td>
                <td className="py-3 px-4 font-semibold text-[#231A17] dark:text-[#F8F2E8]">
                  {item.facultyName}
                  <span className="text-[10px] font-mono text-[#7C6E65] block">
                    {item.facultyEmpId}
                  </span>
                </td>
                <td className="py-3 px-4 text-center font-mono">{item.workloadHours} hrs/wk</td>
                <td className="py-3 px-4 text-center">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#E6F4EA] text-[#137333]">
                    {item.status}
                  </span>
                </td>
                <td className="py-3 px-4 text-center">
                  <button
                    type="button"
                    onClick={() => window.alert(`Reassigning ${item.className} (${item.subjectCode})`)}
                    className="text-[11px] text-[#761C2C] hover:underline font-semibold"
                  >
                    Reassign
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Modal */}
      {isAssignModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setIsAssignModalOpen(false)}
          />
          <div className="relative w-full max-w-md bg-[#FAF7F2] dark:bg-[#1E1614] rounded-2xl border border-[#E8DDCE] shadow-2xl p-6 z-10">
            <h3 className="text-base font-serif font-bold text-[#231A17] mb-1">
              Assign Class Section
            </h3>
            <p className="text-xs text-[#7C6E65] mb-4">
              Allocate instructor responsibility for cadet classroom
            </p>

            <form onSubmit={handleCreateAssignment} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold mb-1">Class Section</label>
                <select
                  value={newClass}
                  onChange={(e) => setNewClass(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#D5C6B5]"
                >
                  <option value="A-1">Class A-1</option>
                  <option value="A-2">Class A-2</option>
                  <option value="B-1">Class B-1</option>
                  <option value="C-1">Class C-1</option>
                  <option value="D-1">Class D-1</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold mb-1">Subject</label>
                <select
                  value={newSubject}
                  onChange={(e) => setNewSubject(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#D5C6B5]"
                >
                  <option value="MTH101">MTH101 — Mathematics – I</option>
                  <option value="PHY102">PHY102 — Physics – I</option>
                  <option value="CSE101">CSE101 — C Programming</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold mb-1">Instructor</label>
                <select
                  value={newFaculty}
                  onChange={(e) => setNewFaculty(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#D5C6B5]"
                >
                  <option value="Col. Arvind Sharma">Col. Arvind Sharma</option>
                  <option value="Dr. Neha Kulkarni">Dr. Neha Kulkarni</option>
                  <option value="Gp Capt. R. Iyer">Gp Capt. R. Iyer</option>
                  <option value="Lt Col. M. Singh">Lt Col. M. Singh</option>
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
                  Save Assignment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
