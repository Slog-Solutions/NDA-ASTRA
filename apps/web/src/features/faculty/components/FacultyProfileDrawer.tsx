import React, { useState } from "react";
import { X, Mail, Phone, BookOpen, Monitor, Award, Shield, History } from "lucide-react";
import { FacultyMember } from "../types/faculty.types";

interface FacultyProfileDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  faculty: FacultyMember | null;
  onEdit?: (faculty: FacultyMember) => void;
}

export const FacultyProfileDrawer: React.FC<FacultyProfileDrawerProps> = ({
  isOpen,
  onClose,
  faculty,
  onEdit,
}) => {
  const [profileTab, setProfileTab] = useState<
    "overview" | "subjects" | "classes" | "responsibilities" | "account" | "history"
  >("overview");

  if (!isOpen || !faculty) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-xs" onClick={onClose} />
      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-2xl bg-[#FAF7F2] dark:bg-[#1E1614] border-l border-[#E8DDCE] dark:border-[#3D2C28] shadow-2xl flex flex-col">
          {/* Header */}
          <div className="p-6 bg-gradient-to-r from-[#50131E] to-[#761C2C] text-white flex items-center justify-between shadow-md">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-full bg-white/10 border-2 border-[#E5C378]/60 flex items-center justify-center text-lg font-bold text-[#E5C378] shadow-inner">
                {faculty.fullName
                  .split(" ")
                  .map((p) => p[0])
                  .slice(0, 2)
                  .join("")}
              </div>
              <div>
                <h2 className="text-lg font-serif font-bold tracking-wide">
                  {faculty.fullName}
                </h2>
                <div className="flex items-center gap-2 text-xs text-[#E0D3C1] mt-0.5">
                  <span className="font-mono bg-black/25 px-2 py-0.5 rounded">
                    {faculty.employeeId}
                  </span>
                  <span>•</span>
                  <span>{faculty.department}</span>
                  <span>•</span>
                  <span className="text-[#E5C378] font-semibold">{faculty.role}</span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[#E0D3C1] hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Profile Navigation Strip */}
          <div className="flex border-b border-[#E8DDCE] dark:border-[#3D2C28] bg-white dark:bg-[#251A18] text-xs font-semibold overflow-x-auto select-none">
            {[
              { id: "overview", label: "Overview" },
              { id: "subjects", label: "Subjects" },
              { id: "classes", label: "Classes" },
              { id: "responsibilities", label: "Roles" },
              { id: "account", label: "Account" },
              { id: "history", label: "History" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setProfileTab(tab.id as any)}
                className={`py-3 px-4 transition-colors border-b-2 whitespace-nowrap cursor-pointer ${
                  profileTab === tab.id
                    ? "border-[#761C2C] text-[#761C2C] dark:text-[#E5C378] bg-[#FAF7F2] dark:bg-[#1E1614]"
                    : "border-transparent text-[#7C6E65] hover:text-[#231A17]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Content Area */}
          <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs text-[#231A17] dark:text-[#F8F2E8]">
            {profileTab === "overview" && (
              <div className="space-y-4">
                <div className="bg-white dark:bg-[#251A18] rounded-xl border border-[#D5C6B5] dark:border-[#4B3632] p-4 divide-y divide-[#EFE5D8] dark:divide-[#3D2C28]">
                  <div className="py-2.5 flex justify-between">
                    <span className="text-[#7C6E65]">Military Rank:</span>
                    <strong>{faculty.rank || "Civilian Faculty"}</strong>
                  </div>
                  <div className="py-2.5 flex justify-between">
                    <span className="text-[#7C6E65]">Designation:</span>
                    <strong>{faculty.designation}</strong>
                  </div>
                  <div className="py-2.5 flex justify-between">
                    <span className="text-[#7C6E65]">Department:</span>
                    <strong>{faculty.department}</strong>
                  </div>
                  <div className="py-2.5 flex justify-between">
                    <span className="text-[#7C6E65]">Official Status:</span>
                    <span className="text-[#137333] font-semibold">{faculty.status}</span>
                  </div>
                  <div className="py-2.5 flex justify-between">
                    <span className="text-[#7C6E65]">Joining Date:</span>
                    <span>{faculty.joiningDate || "15 Jul 2018"}</span>
                  </div>
                </div>

                <div className="bg-white dark:bg-[#251A18] rounded-xl border border-[#D5C6B5] dark:border-[#4B3632] p-4 space-y-2">
                  <h4 className="font-bold text-[#761C2C] dark:text-[#E5C378]">
                    Specialization & Research
                  </h4>
                  <p className="text-[#55463D] dark:text-[#D9C4A5] leading-relaxed">
                    {faculty.specialization || "Instructional methodologies, tactical analysis and applied military sciences."}
                  </p>
                  <div className="pt-2 text-[11px] text-[#7C6E65]">
                    Qualifications: <strong>{faculty.qualifications || "M.Sc., Ph.D."}</strong>
                  </div>
                </div>

                <div className="bg-white dark:bg-[#251A18] rounded-xl border border-[#D5C6B5] dark:border-[#4B3632] p-4 space-y-2">
                  <h4 className="font-bold text-[#761C2C] dark:text-[#E5C378]">
                    Communication & Official Channels
                  </h4>
                  <div className="flex items-center gap-2 text-[#55463D] dark:text-[#D9C4A5]">
                    <Mail className="w-3.5 h-3.5 text-[#761C2C]" />
                    <span>{faculty.email || `${faculty.employeeId.toLowerCase()}@nda.nic.in`}</span>
                  </div>
                  <div className="flex items-center gap-2 text-[#55463D] dark:text-[#D9C4A5]">
                    <Phone className="w-3.5 h-3.5 text-[#761C2C]" />
                    <span>{faculty.phone || "+91 20 2529 1100"}</span>
                  </div>
                </div>
              </div>
            )}

            {profileTab === "subjects" && (
              <div className="space-y-3">
                <h4 className="font-bold text-[#761C2C] dark:text-[#E5C378]">
                  Assigned Teaching Subjects
                </h4>
                {faculty.assignedSubjects.length === 0 ? (
                  <p className="text-[#7C6E65]">No active subject assignments.</p>
                ) : (
                  <div className="divide-y divide-[#EFE5D8] dark:divide-[#3D2C28] bg-white dark:bg-[#251A18] rounded-xl border border-[#D5C6B5] dark:border-[#4B3632]">
                    {faculty.assignedSubjects.map((subCode) => (
                      <div key={subCode} className="p-3.5 flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          <BookOpen className="w-4 h-4 text-[#761C2C]" />
                          <div>
                            <span className="font-mono font-bold">{subCode}</span>
                            <span className="text-xs text-[#7C6E65] block">
                              Active syllabus assignment • Term 2024-25
                            </span>
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#E6F4EA] text-[#137333]">
                          Active
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {profileTab === "classes" && (
              <div className="space-y-3">
                <h4 className="font-bold text-[#761C2C] dark:text-[#E5C378]">
                  Assigned Cadet Class Sections
                </h4>
                {faculty.assignedClasses.length === 0 ? (
                  <p className="text-[#7C6E65]">No active class assignments.</p>
                ) : (
                  <div className="grid grid-cols-2 gap-3">
                    {faculty.assignedClasses.map((cls) => (
                      <div
                        key={cls}
                        className="p-3.5 rounded-xl bg-white dark:bg-[#251A18] border border-[#D5C6B5] dark:border-[#4B3632] flex items-center gap-3"
                      >
                        <Monitor className="w-5 h-5 text-[#2563EB]" />
                        <div>
                          <span className="font-bold block">Class {cls}</span>
                          <span className="text-[11px] text-[#7C6E65]">
                            32 Cadets • Room L-204
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {profileTab === "responsibilities" && (
              <div className="space-y-3">
                <h4 className="font-bold text-[#761C2C] dark:text-[#E5C378]">
                  Academic Supervision & Responsibilities
                </h4>
                <div className="p-4 bg-white dark:bg-[#251A18] rounded-xl border border-[#D5C6B5] dark:border-[#4B3632] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold">{faculty.role}</span>
                    <span className="px-2 py-0.5 rounded-full bg-[#50131E] text-[#F3D389] text-[10px] font-bold">
                      Designated
                    </span>
                  </div>
                  <p className="text-[#55463D] dark:text-[#D9C4A5]">
                    Authorized for class assignment oversight, marks entry moderation and course level instructional delivery.
                  </p>
                </div>
              </div>
            )}

            {profileTab === "account" && (
              <div className="space-y-3">
                <h4 className="font-bold text-[#761C2C] dark:text-[#E5C378]">
                  User Account & Security Linkage
                </h4>
                <div className="bg-white dark:bg-[#251A18] rounded-xl border border-[#D5C6B5] dark:border-[#4B3632] p-4 space-y-2">
                  <div className="flex justify-between">
                    <span className="text-[#7C6E65]">Account State:</span>
                    <strong className="text-[#137333]">ACTIVE</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#7C6E65]">Username:</span>
                    <strong className="font-mono">{faculty.fullName.toLowerCase().replace(/[^a-z]/g, "")}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#7C6E65]">RBAC Role:</span>
                    <strong>Faculty & Instructor</strong>
                  </div>
                </div>
              </div>
            )}

            {profileTab === "history" && (
              <div className="space-y-3">
                <h4 className="font-bold text-[#761C2C] dark:text-[#E5C378]">
                  Institutional Service History
                </h4>
                <div className="space-y-2 border-l-2 border-[#761C2C] pl-4 ml-2">
                  <div className="text-[11px]">
                    <span className="text-[#7C6E65] block">24 Nov 2026, 09:30 AM</span>
                    <strong className="block">Marks entry verified for Class A-1 (MTH101)</strong>
                  </div>
                  <div className="text-[11px] pt-2">
                    <span className="text-[#7C6E65] block">15 Jul 2024</span>
                    <strong className="block">Assigned to 145th Course (Term I & II)</strong>
                  </div>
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
              Close
            </button>
            {onEdit && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEdit(faculty);
                }}
                className="px-4 py-2 rounded-xl bg-[#761C2C] hover:bg-[#8A2134] text-white font-semibold shadow-sm"
              >
                Edit Faculty Details
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
