import React, { useState } from "react";
import {
  User,
  X,
  BookOpen,
  Award,
  Layers,
  Calendar,
  FileText,
  ChevronRight,
  ShieldCheck,
  GraduationCap,
} from "lucide-react";
import type { CadetDetail } from "../types/cadet.types";

interface CadetProfilePreviewProps {
  cadet: CadetDetail | null;
  onClose?: () => void;
  onViewFullProfile?: (cadet: CadetDetail) => void;
  onViewAcademicRecord?: (cadet: CadetDetail) => void;
  onClassAllotment?: (cadet: CadetDetail) => void;
  onExamHistory?: (cadet: CadetDetail) => void;
  isLoading?: boolean;
}

export const CadetProfilePreview: React.FC<CadetProfilePreviewProps> = ({
  cadet,
  onClose,
  onViewFullProfile,
  onViewAcademicRecord,
  onClassAllotment,
  onExamHistory,
  isLoading,
}) => {
  const [activeTab, setActiveTab] = useState<"overview" | "academic" | "exams" | "marks" | "records">("overview");

  if (!cadet) {
    return (
      <div className="bg-white dark:bg-[#1E1614] rounded-2xl border border-[#E8DDCE] dark:border-[#3D2C28] shadow-[0_4px_16px_rgba(0,0,0,0.04)] p-8 text-center text-[#8C7A6B]">
        <User className="w-12 h-12 mx-auto mb-3 opacity-30" />
        <p className="text-sm font-medium">Select a cadet to view quick profile preview.</p>
      </div>
    );
  }

  const classNameStr = cadet.allocations?.[0]?.classGroup?.name || "A-1";
  const squadronNameStr = cadet.squadron?.name || "Alpha";
  const courseCodeStr = cadet.course?.code || "B.Sc.";
  const courseFullNameStr = cadet.course?.name || "B.Sc. (3-Year)";

  return (
    <div className="bg-white dark:bg-[#1E1614] rounded-2xl border border-[#E8DDCE] dark:border-[#3D2C28] shadow-[0_4px_16px_rgba(0,0,0,0.04)] overflow-hidden flex flex-col">
      {/* Header Maroon Bar */}
      <div className="bg-[#761C2C] text-white px-4 py-3 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-2">
          <User className="w-4 h-4 text-[#D4AF37]" />
          <h4 className="font-serif font-bold text-sm tracking-wide">Cadet Profile</h4>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-[#8A2134] text-[#E8DDD0] hover:text-white transition-colors"
            title="Close Preview"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Cadet Identity Card Top */}
      <div className="p-4 sm:p-5 border-b border-[#E8DDCE] dark:border-[#3D2C28] bg-gradient-to-b from-[#FAF7F2] to-white dark:from-[#251A18] dark:to-[#1E1614]">
        <div className="flex items-start gap-4">
          {/* Cadet Portrait */}
          <div className="w-20 h-24 sm:w-24 sm:h-28 rounded-xl overflow-hidden bg-[#E8DDCE] border-2 border-[#D4AF37]/50 shadow-md shrink-0">
            <img
              src={cadet.avatarUrl || "/assets/cadet-arjun.jpg"}
              alt={cadet.fullName}
              className="w-full h-full object-cover object-top"
              onError={(e) => {
                (e.target as HTMLImageElement).src = "/assets/cadet-arjun.jpg";
              }}
            />
          </div>

          {/* Identity Meta */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <h3 className="font-serif font-bold text-base sm:text-lg text-[#231A17] dark:text-[#F8F2E8] truncate">
                {cadet.fullName}
              </h3>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#E6F4EA] text-[#137333] border border-[#CEEAD6]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#137333]" />
                Active
              </span>
            </div>

            <p className="text-xs font-mono font-medium text-[#761C2C] dark:text-[#D4AF37] mb-1">
              Academy No.: {cadet.academyNumber}
            </p>

            <div className="text-[11px] text-[#66574D] dark:text-[#A8988B] space-y-0.5">
              <p>
                <strong>Course:</strong> {courseFullNameStr}
              </p>
              <p>
                <strong>Class:</strong> {classNameStr} &nbsp;|&nbsp; <strong>Squadron:</strong> {squadronNameStr}
              </p>
              <p>
                <strong>Batch:</strong> 145th Course &nbsp;|&nbsp; <strong>Term:</strong> IV
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex items-center border-b border-[#E8DDCE] dark:border-[#3D2C28] px-2 bg-[#FAF7F2] dark:bg-[#281D1A] overflow-hidden text-xs font-medium">
        <button
          type="button"
          onClick={() => setActiveTab("overview")}
          className={`px-2.5 py-2.5 border-b-2 flex items-center gap-1 transition-colors whitespace-nowrap ${
            activeTab === "overview"
              ? "border-[#761C2C] text-[#761C2C] dark:text-[#D4AF37] font-semibold"
              : "border-transparent text-[#66574D] dark:text-[#A8988B] hover:text-[#231A17]"
          }`}
        >
          <User className="w-3.5 h-3.5" />
          <span>Overview</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("academic")}
          className={`px-2.5 py-2.5 border-b-2 flex items-center gap-1 transition-colors whitespace-nowrap ${
            activeTab === "academic"
              ? "border-[#761C2C] text-[#761C2C] dark:text-[#D4AF37] font-semibold"
              : "border-transparent text-[#66574D] dark:text-[#A8988B] hover:text-[#231A17]"
          }`}
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span>Academic</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("exams")}
          className={`px-2.5 py-2.5 border-b-2 flex items-center gap-1 transition-colors whitespace-nowrap ${
            activeTab === "exams"
              ? "border-[#761C2C] text-[#761C2C] dark:text-[#D4AF37] font-semibold"
              : "border-transparent text-[#66574D] dark:text-[#A8988B] hover:text-[#231A17]"
          }`}
        >
          <Calendar className="w-3.5 h-3.5" />
          <span>Exams</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("marks")}
          className={`px-2.5 py-2.5 border-b-2 flex items-center gap-1 transition-colors whitespace-nowrap ${
            activeTab === "marks"
              ? "border-[#761C2C] text-[#761C2C] dark:text-[#D4AF37] font-semibold"
              : "border-transparent text-[#66574D] dark:text-[#A8988B] hover:text-[#231A17]"
          }`}
        >
          <Award className="w-3.5 h-3.5" />
          <span>Marks</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("records")}
          className={`px-2.5 py-2.5 border-b-2 flex items-center gap-1 transition-colors whitespace-nowrap ${
            activeTab === "records"
              ? "border-[#761C2C] text-[#761C2C] dark:text-[#D4AF37] font-semibold"
              : "border-transparent text-[#66574D] dark:text-[#A8988B] hover:text-[#231A17]"
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Records</span>
        </button>
      </div>

      {/* Tab Content Canvas */}
      <div className="p-4 sm:p-5 flex-1 space-y-5">
        {activeTab === "overview" && (
          <>
            {/* Cadet Information 2-Column Grid */}
            <div>
              <div className="flex items-center gap-1.5 mb-3 text-xs font-bold text-[#761C2C] dark:text-[#D4AF37] uppercase tracking-wider">
                <span className="w-3.5 h-3.5 rounded-full bg-[#761C2C] text-white flex items-center justify-center text-[9px] font-serif">
                  i
                </span>
                <span>Cadet Information</span>
              </div>

              <div className="grid grid-cols-2 gap-x-4 gap-y-3 bg-[#FAF7F2] dark:bg-[#281D1A] p-3.5 rounded-xl border border-[#E8DDCE] dark:border-[#3D2C28] text-xs">
                <div>
                  <span className="block text-[10px] text-[#8C7A6B] uppercase tracking-wider font-semibold">
                    Date of Birth
                  </span>
                  <span className="font-medium text-[#231A17] dark:text-[#F8F2E8]">
                    {cadet.dateOfBirth
                      ? new Date(cadet.dateOfBirth).toLocaleDateString("en-GB", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })
                      : "12 Aug 2004"}
                  </span>
                </div>

                <div>
                  <span className="block text-[10px] text-[#8C7A6B] uppercase tracking-wider font-semibold">
                    Blood Group
                  </span>
                  <span className="font-medium text-[#231A17] dark:text-[#F8F2E8]">
                    {cadet.personal?.bloodGroup || "O+"}
                  </span>
                </div>

                <div>
                  <span className="block text-[10px] text-[#8C7A6B] uppercase tracking-wider font-semibold">
                    State
                  </span>
                  <span className="font-medium text-[#231A17] dark:text-[#F8F2E8]">
                    {cadet.personal?.state || "Maharashtra"}
                  </span>
                </div>

                <div>
                  <span className="block text-[10px] text-[#8C7A6B] uppercase tracking-wider font-semibold">
                    Father's Name
                  </span>
                  <span className="font-medium text-[#231A17] dark:text-[#F8F2E8]">
                    {cadet.fatherName || "Col. Rajesh Singh"}
                  </span>
                </div>

                <div>
                  <span className="block text-[10px] text-[#8C7A6B] uppercase tracking-wider font-semibold">
                    Contact (Official)
                  </span>
                  <span className="font-medium text-[#8C7A6B]">–</span>
                </div>

                <div>
                  <span className="block text-[10px] text-[#8C7A6B] uppercase tracking-wider font-semibold">
                    Email (Official)
                  </span>
                  <span className="font-medium text-[#8C7A6B]">–</span>
                </div>
              </div>
            </div>

            {/* Quick Actions 2x2 Grid */}
            <div>
              <div className="flex items-center gap-1.5 mb-2.5 text-xs font-bold text-[#761C2C] dark:text-[#D4AF37] uppercase tracking-wider">
                <span>⚡</span>
                <span>Quick Actions</span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onViewFullProfile?.(cadet)}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-white dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] hover:bg-[#F6F1EA] dark:hover:bg-[#342421] text-xs font-medium text-[#231A17] dark:text-[#F8F2E8] shadow-sm transition-all text-left group"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <User className="w-3.5 h-3.5 text-[#761C2C] dark:text-[#D4AF37] shrink-0" />
                    <span className="truncate">View Full Profile</span>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-[#8C7A6B] group-hover:text-[#761C2C] shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => onViewAcademicRecord?.(cadet)}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-white dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] hover:bg-[#F6F1EA] dark:hover:bg-[#342421] text-xs font-medium text-[#231A17] dark:text-[#F8F2E8] shadow-sm transition-all text-left group"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <BookOpen className="w-3.5 h-3.5 text-[#761C2C] dark:text-[#D4AF37] shrink-0" />
                    <span className="truncate">Academic Record</span>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-[#8C7A6B] group-hover:text-[#761C2C] shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => onClassAllotment?.(cadet)}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-white dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] hover:bg-[#F6F1EA] dark:hover:bg-[#342421] text-xs font-medium text-[#231A17] dark:text-[#F8F2E8] shadow-sm transition-all text-left group"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Layers className="w-3.5 h-3.5 text-[#761C2C] dark:text-[#D4AF37] shrink-0" />
                    <span className="truncate">Class Allotment</span>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-[#8C7A6B] group-hover:text-[#761C2C] shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => onExamHistory?.(cadet)}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-white dark:bg-[#281D1A] border border-[#D5C6B5] dark:border-[#4B3632] hover:bg-[#F6F1EA] dark:hover:bg-[#342421] text-xs font-medium text-[#231A17] dark:text-[#F8F2E8] shadow-sm transition-all text-left group"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Calendar className="w-3.5 h-3.5 text-[#761C2C] dark:text-[#D4AF37] shrink-0" />
                    <span className="truncate">Exam History</span>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-[#8C7A6B] group-hover:text-[#761C2C] shrink-0" />
                </button>
              </div>
            </div>
          </>
        )}

        {activeTab === "academic" && (
          <div className="space-y-3 text-xs">
            <h5 className="font-semibold text-[#761C2C] dark:text-[#D4AF37]">
              Current Academic Allocation
            </h5>
            <div className="p-3 bg-[#FAF7F2] dark:bg-[#281D1A] rounded-xl border border-[#E8DDCE] dark:border-[#3D2C28] space-y-1.5">
              <div className="flex justify-between">
                <span className="text-[#8C7A6B]">Stream:</span>
                <span className="font-medium text-[#231A17] dark:text-[#F8F2E8]">
                  {cadet.course?.stream?.name || "Science Stream"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#8C7A6B]">Degree / Programme:</span>
                <span className="font-medium text-[#231A17] dark:text-[#F8F2E8]">
                  {courseFullNameStr}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#8C7A6B]">Section / Class:</span>
                <span className="font-medium text-[#231A17] dark:text-[#F8F2E8]">
                  {classNameStr}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#8C7A6B]">Current CGPA:</span>
                <span className="font-bold text-[#1E7E34] dark:text-[#4ADE80]">
                  8.42 / 10.0
                </span>
              </div>
            </div>
          </div>
        )}

        {activeTab === "exams" && (
          <div className="space-y-3 text-xs">
            <h5 className="font-semibold text-[#761C2C] dark:text-[#D4AF37]">
              Upcoming &amp; Past Examinations
            </h5>
            <div className="space-y-2">
              <div className="p-2.5 bg-[#FAF7F2] dark:bg-[#281D1A] rounded-lg border border-[#E8DDCE] dark:border-[#3D2C28]">
                <div className="flex justify-between font-medium">
                  <span>Semester IV Final Examination</span>
                  <span className="text-[#761C2C] dark:text-[#D4AF37]">Feb 2025</span>
                </div>
                <p className="text-[11px] text-[#8C7A6B] mt-0.5">Admit Card: Verified &amp; Issued</p>
              </div>
              <div className="p-2.5 bg-[#FAF7F2] dark:bg-[#281D1A] rounded-lg border border-[#E8DDCE] dark:border-[#3D2C28]">
                <div className="flex justify-between font-medium">
                  <span>Semester III Final Examination</span>
                  <span className="text-[#1E7E34] dark:text-[#4ADE80]">Cleared (SGPA: 8.35)</span>
                </div>
                <p className="text-[11px] text-[#8C7A6B] mt-0.5">Published: Nov 2024</p>
              </div>
            </div>
          </div>
        )}

        {activeTab === "marks" && (
          <div className="space-y-3 text-xs">
            <h5 className="font-semibold text-[#761C2C] dark:text-[#D4AF37]">
              Term IV Mid-Term Assessment Marks
            </h5>
            <div className="p-3 bg-[#FAF7F2] dark:bg-[#281D1A] rounded-xl border border-[#E8DDCE] dark:border-[#3D2C28] space-y-2">
              <div className="flex justify-between items-center py-1 border-b border-[#E8DDCE]/50">
                <span>Physics – II</span>
                <span className="font-semibold text-[#231A17] dark:text-[#F8F2E8]">42 / 50</span>
              </div>
              <div className="flex justify-between items-center py-1 border-b border-[#E8DDCE]/50">
                <span>Chemistry – II</span>
                <span className="font-semibold text-[#231A17] dark:text-[#F8F2E8]">39 / 50</span>
              </div>
              <div className="flex justify-between items-center py-1 border-b border-[#E8DDCE]/50">
                <span>Military Science</span>
                <span className="font-semibold text-[#231A17] dark:text-[#F8F2E8]">46 / 50</span>
              </div>
              <div className="flex justify-between items-center py-1">
                <span>English &amp; Communication</span>
                <span className="font-semibold text-[#231A17] dark:text-[#F8F2E8]">44 / 50</span>
              </div>
            </div>
          </div>
        )}

        {activeTab === "records" && (
          <div className="space-y-3 text-xs">
            <h5 className="font-semibold text-[#761C2C] dark:text-[#D4AF37]">
              Cadet Dossier &amp; Status Logs
            </h5>
            <div className="space-y-2">
              <div className="p-2.5 bg-[#FAF7F2] dark:bg-[#281D1A] rounded-lg border border-[#E8DDCE] dark:border-[#3D2C28]">
                <p className="font-medium text-[#231A17] dark:text-[#F8F2E8]">Enrolled into 145th Course</p>
                <p className="text-[10px] text-[#8C7A6B]">01 Jul 2023 • Reporting order verified</p>
              </div>
              <div className="p-2.5 bg-[#FAF7F2] dark:bg-[#281D1A] rounded-lg border border-[#E8DDCE] dark:border-[#3D2C28]">
                <p className="font-medium text-[#231A17] dark:text-[#F8F2E8]">Allotted to Alpha Squadron</p>
                <p className="text-[10px] text-[#8C7A6B]">02 Jul 2023 • Squadron commander confirmed</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
