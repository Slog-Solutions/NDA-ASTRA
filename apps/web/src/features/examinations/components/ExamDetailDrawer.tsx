import React from "react";
import { X, Calendar, Clock, MapPin, Award, User, CheckCircle2, AlertCircle } from "lucide-react";
import { ExamScheduleItem } from "../types/examination.types";

interface ExamDetailDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  schedule: ExamScheduleItem | null;
  onEdit: (schedule: ExamScheduleItem) => void;
}

export const ExamDetailDrawer: React.FC<ExamDetailDrawerProps> = ({
  isOpen,
  onClose,
  schedule,
  onEdit,
}) => {
  if (!isOpen || !schedule) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-xs transition-opacity duration-300"
        onClick={onClose}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md bg-[#FCF9F5] shadow-2xl border-l border-[#D5C6AF] flex flex-col">
          {/* Header */}
          <div className="bg-gradient-to-r from-[#4A0E17] via-[#5A141F] to-[#3D0C14] text-white p-5 border-b border-[#761C2C]/50 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-[#7A1526] border border-[#C5A059]/40 flex items-center justify-center">
                <Calendar className="w-5 h-5 text-[#E5C378]" />
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold tracking-wider text-[#E5C378]">
                  Examination Schedule Details
                </span>
                <h2 className="text-base font-serif font-bold text-[#F8F2E8]">
                  {schedule.examCode} • {schedule.subjectCode}
                </h2>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1 rounded-lg text-white/80 hover:text-white hover:bg-white/10"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body Content */}
          <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs text-[#2A1810]">
            {/* Status & Category Banner */}
            <div className="bg-[#FAF6F0] p-4 rounded-xl border border-[#E8DEC8] flex items-center justify-between">
              <div>
                <span className="text-[11px] font-semibold text-[#6C533E] uppercase tracking-wider block">
                  Status
                </span>
                <span className="inline-block mt-1 px-3 py-1 rounded-full text-xs font-bold bg-[#DEF7EC] text-[#03543F]">
                  {schedule.status}
                </span>
              </div>
              <div className="text-right">
                <span className="text-[11px] font-semibold text-[#6C533E] uppercase tracking-wider block">
                  Exam Type
                </span>
                <span className="inline-block mt-1 px-2.5 py-1 rounded text-xs font-semibold bg-[#FDE8E8] text-[#9B1C1C]">
                  {schedule.examType}
                </span>
              </div>
            </div>

            {/* Subject Info */}
            <div className="bg-white p-4 rounded-xl border border-[#E8DEC8] space-y-3">
              <h3 className="font-serif font-bold text-sm text-[#7A1526] flex items-center gap-2">
                <Award className="w-4 h-4 text-[#C5A059]" />
                Subject & Academic Mapping
              </h3>
              <div className="space-y-2">
                <div className="flex justify-between border-b border-[#F4EFE6] pb-1.5">
                  <span className="text-[#6C533E]">Subject Name</span>
                  <span className="font-semibold text-right">{schedule.subjectName}</span>
                </div>
                <div className="flex justify-between border-b border-[#F4EFE6] pb-1.5">
                  <span className="text-[#6C533E]">Academic Stream</span>
                  <span className="font-semibold text-right">{schedule.stream}</span>
                </div>
                <div className="flex justify-between border-b border-[#F4EFE6] pb-1.5">
                  <span className="text-[#6C533E]">Course / Batch</span>
                  <span className="font-semibold">{schedule.course}</span>
                </div>
                <div className="flex justify-between border-b border-[#F4EFE6] pb-1.5">
                  <span className="text-[#6C533E]">Semester</span>
                  <span className="font-semibold">Semester {schedule.semester}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#6C533E]">Allocated Class Group</span>
                  <span className="font-semibold">{schedule.classGroup || "Whole Cohort"}</span>
                </div>
              </div>
            </div>

            {/* Timetable & Venue */}
            <div className="bg-white p-4 rounded-xl border border-[#E8DEC8] space-y-3">
              <h3 className="font-serif font-bold text-sm text-[#7A1526] flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#C5A059]" />
                Timetable & Venue Allocation
              </h3>
              <div className="space-y-2">
                <div className="flex justify-between border-b border-[#F4EFE6] pb-1.5">
                  <span className="text-[#6C533E]">Scheduled Date</span>
                  <span className="font-semibold">{schedule.displayDate} ({schedule.day})</span>
                </div>
                <div className="flex justify-between border-b border-[#F4EFE6] pb-1.5">
                  <span className="text-[#6C533E]">Time Slot</span>
                  <span className="font-semibold">{schedule.time}</span>
                </div>
                <div className="flex justify-between border-b border-[#F4EFE6] pb-1.5">
                  <span className="text-[#6C533E]">Duration</span>
                  <span className="font-semibold">{schedule.duration}</span>
                </div>
                <div className="flex justify-between border-b border-[#F4EFE6] pb-1.5">
                  <span className="text-[#6C533E]">Venue</span>
                  <span className="font-semibold flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#8C735D]" />
                    {schedule.venue || "To be announced"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#6C533E]">Invigilator / OIC</span>
                  <span className="font-semibold flex items-center gap-1">
                    <User className="w-3.5 h-3.5 text-[#8C735D]" />
                    {schedule.facultyOic || "Assigned by HoF"}
                  </span>
                </div>
              </div>
            </div>

            {/* Marks & Weightage */}
            <div className="bg-white p-4 rounded-xl border border-[#E8DEC8] space-y-3">
              <h3 className="font-serif font-bold text-sm text-[#7A1526] flex items-center gap-2">
                <Award className="w-4 h-4 text-[#C5A059]" />
                Grading & Assessment Policy
              </h3>
              <div className="grid grid-cols-2 gap-3 text-center">
                <div className="p-3 bg-[#FAF6F0] rounded-lg border border-[#E8DEC8]">
                  <span className="text-[10px] text-[#6C533E] uppercase font-bold">Max Marks</span>
                  <div className="text-xl font-bold font-serif text-[#2A1810] mt-0.5">
                    {schedule.maxMarks}
                  </div>
                </div>
                <div className="p-3 bg-[#FAF6F0] rounded-lg border border-[#E8DEC8]">
                  <span className="text-[10px] text-[#6C533E] uppercase font-bold">Assessment Weight</span>
                  <div className="text-xl font-bold font-serif text-[#7A1526] mt-0.5">
                    {schedule.weightage || 60}%
                  </div>
                </div>
              </div>
            </div>

            {/* Protocol Notice */}
            <div className="p-3 bg-[#FDF6B2]/40 rounded-lg border border-[#FACA15]/50 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-[#854D0E] shrink-0 mt-0.5" />
              <p className="text-[11px] text-[#723B13] leading-relaxed">
                Examination schedule is locked for cadet attendance registers 24 hours prior to scheduled start.
              </p>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="p-4 bg-[#F6EFE5] border-t border-[#E8DEC8] flex items-center justify-end gap-2.5">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-[#D5C6AF] bg-white hover:bg-[#F5EFE6] text-[#4A3222] font-medium"
            >
              Close
            </button>
            <button
              onClick={() => {
                onClose();
                onEdit(schedule);
              }}
              className="px-4 py-2 rounded-lg bg-[#7A1526] hover:bg-[#63101E] text-white font-semibold border border-[#8E1B2D]"
            >
              Edit Schedule
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
