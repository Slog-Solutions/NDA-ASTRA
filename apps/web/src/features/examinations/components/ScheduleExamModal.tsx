import React, { useState, useEffect } from "react";
import { X, Calendar, Clock, BookOpen, MapPin, User, CheckCircle2 } from "lucide-react";
import { ExamScheduleItem, ExamAssessmentCategory } from "../types/examination.types";

interface ScheduleExamModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: Partial<ExamScheduleItem>) => void;
  initialData?: ExamScheduleItem | null;
}

export const ScheduleExamModal: React.FC<ScheduleExamModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initialData,
}) => {
  const isEditing = Boolean(initialData);

  const [formData, setFormData] = useState<Partial<ExamScheduleItem>>({
    examCode: "",
    subjectCode: "CSE201",
    subjectName: "Data Structures",
    examType: "Theory",
    date: "2026-02-18",
    displayDate: "18 Feb 2026",
    day: "Wed",
    time: "09:00 – 12:00",
    duration: "3 Hours",
    maxMarks: 100,
    status: "Scheduled",
    academicYear: "2025 – 2026",
    stream: "B.Sc. (Computer Science)",
    course: "Course 154",
    semester: "II",
    classGroup: "Class B-1",
    venue: "Habibullah Block – Hall 3",
    facultyOic: "Dr. Neha Kulkarni",
    weightage: 60,
  });

  useEffect(() => {
    if (initialData) {
      setFormData(initialData);
    } else {
      setFormData({
        examCode: `SEM2-00${Math.floor(Math.random() * 90) + 10}`,
        subjectCode: "CSE201",
        subjectName: "Data Structures",
        examType: "Theory",
        date: "2026-02-18",
        displayDate: "18 Feb 2026",
        day: "Wed",
        time: "09:00 – 12:00",
        duration: "3 Hours",
        maxMarks: 100,
        status: "Scheduled",
        academicYear: "2025 – 2026",
        stream: "B.Sc. (Computer Science)",
        course: "Course 154",
        semester: "II",
        classGroup: "Class B-1",
        venue: "Habibullah Block – Hall 3",
        facultyOic: "Dr. Neha Kulkarni",
        weightage: 60,
      });
    }
  }, [initialData, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(formData);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
      <div className="bg-[#FCF9F5] rounded-2xl border border-[#D5C6AF] shadow-2xl w-full max-w-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 my-8">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#4A0E17] via-[#5A141F] to-[#3D0C14] text-white px-6 py-4 flex items-center justify-between border-b border-[#761C2C]/60">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#7A1526] border border-[#C5A059]/40 flex items-center justify-center">
              <Calendar className="w-5 h-5 text-[#E5C378]" />
            </div>
            <div>
              <h2 className="text-lg font-serif font-bold text-[#F8F2E8]">
                {isEditing ? "Edit Examination Schedule" : "Schedule New Examination"}
              </h2>
              <p className="text-xs text-[#E0D3C1] font-sans">
                National Defence Academy • Examination Operations
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5 text-xs text-[#2A1810]">
          {/* Section 1: Academic Scope */}
          <div>
            <h3 className="font-serif font-bold text-sm text-[#7A1526] mb-3 pb-1 border-b border-[#E8DEC8] flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#C5A059]" />
              Academic Stream & Course Context
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#6C533E] uppercase tracking-wider mb-1">
                  Academic Year
                </label>
                <select
                  value={formData.academicYear}
                  onChange={(e) => setFormData({ ...formData, academicYear: e.target.value })}
                  className="w-full bg-white border border-[#D5C6AF] rounded-lg px-2.5 py-1.5 focus:ring-1 focus:ring-[#7A1526]"
                >
                  <option value="2025 – 2026">2025 – 2026</option>
                  <option value="2024 – 2025">2024 – 2025</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#6C533E] uppercase tracking-wider mb-1">
                  Academic Stream
                </label>
                <select
                  value={formData.stream}
                  onChange={(e) => setFormData({ ...formData, stream: e.target.value })}
                  className="w-full bg-white border border-[#D5C6AF] rounded-lg px-2.5 py-1.5 focus:ring-1 focus:ring-[#7A1526]"
                >
                  <option value="B.Sc. (Computer Science)">B.Sc. (Computer Science)</option>
                  <option value="B.Tech.">B.Tech.</option>
                  <option value="B.Sc.">B.Sc.</option>
                  <option value="B.A.">B.A.</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#6C533E] uppercase tracking-wider mb-1">
                  Course / Batch & Semester
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={formData.course}
                    onChange={(e) => setFormData({ ...formData, course: e.target.value })}
                    className="w-2/3 bg-white border border-[#D5C6AF] rounded-lg px-2.5 py-1.5 focus:ring-1 focus:ring-[#7A1526]"
                  />
                  <select
                    value={formData.semester}
                    onChange={(e) => setFormData({ ...formData, semester: e.target.value })}
                    className="w-1/3 bg-white border border-[#D5C6AF] rounded-lg px-2 py-1.5 focus:ring-1 focus:ring-[#7A1526]"
                  >
                    <option value="I">I</option>
                    <option value="II">II</option>
                    <option value="III">III</option>
                    <option value="IV">IV</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Subject & Exam Details */}
          <div>
            <h3 className="font-serif font-bold text-sm text-[#7A1526] mb-3 pb-1 border-b border-[#E8DEC8] flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#C5A059]" />
              Subject & Examination Specifics
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#6C533E] uppercase tracking-wider mb-1">
                  Exam Code
                </label>
                <input
                  type="text"
                  value={formData.examCode}
                  onChange={(e) => setFormData({ ...formData, examCode: e.target.value })}
                  placeholder="e.g. SEM2-005"
                  className="w-full bg-white border border-[#D5C6AF] rounded-lg px-2.5 py-1.5 focus:ring-1 focus:ring-[#7A1526] font-semibold"
                  required
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#6C533E] uppercase tracking-wider mb-1">
                  Subject Code
                </label>
                <input
                  type="text"
                  value={formData.subjectCode}
                  onChange={(e) => setFormData({ ...formData, subjectCode: e.target.value })}
                  placeholder="e.g. CSE205"
                  className="w-full bg-white border border-[#D5C6AF] rounded-lg px-2.5 py-1.5 focus:ring-1 focus:ring-[#7A1526]"
                  required
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#6C533E] uppercase tracking-wider mb-1">
                  Subject Name
                </label>
                <input
                  type="text"
                  value={formData.subjectName}
                  onChange={(e) => setFormData({ ...formData, subjectName: e.target.value })}
                  placeholder="e.g. Database Systems"
                  className="w-full bg-white border border-[#D5C6AF] rounded-lg px-2.5 py-1.5 focus:ring-1 focus:ring-[#7A1526]"
                  required
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#6C533E] uppercase tracking-wider mb-1">
                  Exam Type
                </label>
                <select
                  value={formData.examType}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      examType: e.target.value as ExamAssessmentCategory,
                    })
                  }
                  className="w-full bg-white border border-[#D5C6AF] rounded-lg px-2.5 py-1.5 focus:ring-1 focus:ring-[#7A1526]"
                >
                  <option value="Theory">Theory</option>
                  <option value="Practical">Practical</option>
                  <option value="Cont. Assessment">Cont. Assessment</option>
                  <option value="Viva Voce">Viva Voce</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#6C533E] uppercase tracking-wider mb-1">
                  Max Marks
                </label>
                <input
                  type="number"
                  value={formData.maxMarks}
                  onChange={(e) => setFormData({ ...formData, maxMarks: Number(e.target.value) })}
                  className="w-full bg-white border border-[#D5C6AF] rounded-lg px-2.5 py-1.5 focus:ring-1 focus:ring-[#7A1526]"
                  required
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#6C533E] uppercase tracking-wider mb-1">
                  Weightage (%)
                </label>
                <input
                  type="number"
                  value={formData.weightage}
                  onChange={(e) => setFormData({ ...formData, weightage: Number(e.target.value) })}
                  className="w-full bg-white border border-[#D5C6AF] rounded-lg px-2.5 py-1.5 focus:ring-1 focus:ring-[#7A1526]"
                />
              </div>
            </div>
          </div>

          {/* Section 3: Timetable & Venue */}
          <div>
            <h3 className="font-serif font-bold text-sm text-[#7A1526] mb-3 pb-1 border-b border-[#E8DEC8] flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#C5A059]" />
              Schedule & Logistics
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#6C533E] uppercase tracking-wider mb-1">
                  Examination Date
                </label>
                <input
                  type="date"
                  value={formData.date}
                  onChange={(e) => {
                    const d = new Date(e.target.value);
                    const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
                    const months = [
                      "Jan",
                      "Feb",
                      "Mar",
                      "Apr",
                      "May",
                      "Jun",
                      "Jul",
                      "Aug",
                      "Sep",
                      "Oct",
                      "Nov",
                      "Dec",
                    ];
                    const dayName = days[d.getDay()] || "Mon";
                    const display = `${d.getDate().toString().padStart(2, "0")} ${
                      months[d.getMonth()]
                    } ${d.getFullYear()}`;
                    setFormData({
                      ...formData,
                      date: e.target.value,
                      day: dayName,
                      displayDate: display,
                    });
                  }}
                  className="w-full bg-white border border-[#D5C6AF] rounded-lg px-2.5 py-1.5 focus:ring-1 focus:ring-[#7A1526]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#6C533E] uppercase tracking-wider mb-1">
                  Time Slot
                </label>
                <input
                  type="text"
                  value={formData.time}
                  onChange={(e) => setFormData({ ...formData, time: e.target.value })}
                  placeholder="09:00 – 12:00"
                  className="w-full bg-white border border-[#D5C6AF] rounded-lg px-2.5 py-1.5 focus:ring-1 focus:ring-[#7A1526]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#6C533E] uppercase tracking-wider mb-1">
                  Duration
                </label>
                <input
                  type="text"
                  value={formData.duration}
                  onChange={(e) => setFormData({ ...formData, duration: e.target.value })}
                  placeholder="3 Hours"
                  className="w-full bg-white border border-[#D5C6AF] rounded-lg px-2.5 py-1.5 focus:ring-1 focus:ring-[#7A1526]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#6C533E] uppercase tracking-wider mb-1">
                  Venue / Hall
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={formData.venue}
                    onChange={(e) => setFormData({ ...formData, venue: e.target.value })}
                    placeholder="Habibullah Block – Hall 3"
                    className="w-full bg-white border border-[#D5C6AF] rounded-lg pl-7 pr-2.5 py-1.5 focus:ring-1 focus:ring-[#7A1526]"
                  />
                  <MapPin className="w-3.5 h-3.5 text-[#8C735D] absolute left-2.5 top-1/2 -translate-y-1/2" />
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-[#6C533E] uppercase tracking-wider mb-1">
                  Faculty OIC / Invigilator
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={formData.facultyOic}
                    onChange={(e) => setFormData({ ...formData, facultyOic: e.target.value })}
                    placeholder="Dr. Neha Kulkarni / Col. A. Sharma"
                    className="w-full bg-white border border-[#D5C6AF] rounded-lg pl-7 pr-2.5 py-1.5 focus:ring-1 focus:ring-[#7A1526]"
                  />
                  <User className="w-3.5 h-3.5 text-[#8C735D] absolute left-2.5 top-1/2 -translate-y-1/2" />
                </div>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E8DEC8]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-[#D5C6AF] bg-white hover:bg-[#F5EFE6] text-[#4A3222] font-medium transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex items-center gap-2 px-5 py-2 rounded-lg bg-[#7A1526] hover:bg-[#63101E] text-white font-semibold shadow-sm transition-all border border-[#8E1B2D] cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isEditing ? "Save Schedule Changes" : "Confirm & Publish Schedule"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
