import React, { useState } from "react";
import { useAuth } from "../../../context/AuthContext";
import { Download, Award, ShieldAlert, CheckCircle2, User, BookOpen, LogOut } from "lucide-react";

export const CadetPortalPage: React.FC = () => {
  const { user, logout } = useAuth();
  const [selectedSemester, setSelectedSemester] = useState<string>("Sem II");

  // Sample Cadet Personal Record (Only self-data, privacy-first)
  const cadetProfile = {
    academyNo: "NDA/154/001",
    cadetName: user?.fullName || "Cdt. Arjun Singh",
    course: "Course 154",
    stream: "B.Sc. (Computer Science)",
    squadron: "Alpha Squadron",
    cgpa: 9.56,
    totalCreditsEarned: 48,
  };

  const semesterResults = [
    {
      semester: "Sem II",
      term: "Spring Term 2026",
      status: "PUBLISHED",
      publishedDate: "25 Feb 2026",
      sgpa: 9.68,
      credits: 24,
      subjects: [
        { code: "CSE201", name: "Data Structures", credits: 4, grade: "O", gradePoints: 10, marks: 92 },
        { code: "CSE202", name: "Computer Organization", credits: 4, grade: "A+", gradePoints: 9, marks: 88 },
        { code: "CSE203", name: "Discrete Mathematics", credits: 4, grade: "O", gradePoints: 10, marks: 95 },
        { code: "CSE211", name: "Data Structures Lab", credits: 2, grade: "O", gradePoints: 10, marks: 48 },
        { code: "PHY201", name: "Applied Physics II", credits: 4, grade: "A+", gradePoints: 9, marks: 85 },
        { code: "MIL201", name: "Military History & Strategy", credits: 3, grade: "A", gradePoints: 8, marks: 78 },
        { code: "ENG201", name: "Communication Skills", credits: 3, grade: "O", gradePoints: 10, marks: 90 },
      ],
    },
    {
      semester: "Sem I",
      term: "Autumn Term 2025",
      status: "PUBLISHED",
      publishedDate: "20 Jul 2025",
      sgpa: 9.44,
      credits: 24,
      subjects: [
        { code: "CSE101", name: "Programming Fundamentals", credits: 4, grade: "O", gradePoints: 10, marks: 94 },
        { code: "MAT101", name: "Calculus & Linear Algebra", credits: 4, grade: "A+", gradePoints: 9, marks: 89 },
        { code: "PHY101", name: "Physics I", credits: 4, grade: "A+", gradePoints: 9, marks: 86 },
        { code: "CHM101", name: "Chemistry", credits: 4, grade: "A", gradePoints: 8, marks: 79 },
        { code: "ENG101", name: "English", credits: 4, grade: "O", gradePoints: 10, marks: 91 },
        { code: "MIL101", name: "Military Studies I", credits: 4, grade: "A+", gradePoints: 9, marks: 87 },
      ],
    },
  ];

  const currentResult = (semesterResults.find((s) => s.semester === selectedSemester) || semesterResults[0]) as NonNullable<(typeof semesterResults)[0]>;

  const handleDownloadTranscript = () => {
    const text = `NATIONAL DEFENCE ACADEMY, KHADAKWASLA\nOFFICIAL CADET GRADE TRANSCRIPT\nCADET: ${cadetProfile.cadetName} (${cadetProfile.academyNo})\nCOURSE: ${cadetProfile.course} • ${cadetProfile.stream}\nSEMESTER: ${currentResult.semester} (${currentResult.term})\nSGPA: ${currentResult.sgpa}\nCGPA: ${cadetProfile.cgpa}\nRESULT: PASS\n`;
    const blob = new Blob([text], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `Transcript_${cadetProfile.academyNo.replace(/\//g, "_")}_${selectedSemester}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="min-h-screen bg-[#F5EDE1] dark:bg-[#140D0C] flex flex-col font-sans transition-colors duration-200">
      {/* Cadet Top Header (Clean, Institutional, Zero Administrative Menus) */}
      <header className="bg-gradient-to-r from-[#4A0E17] via-[#5A141F] to-[#3D0C14] text-white px-6 py-4 shadow-lg border-b border-[#761C2C]/60 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <img src="/assets/nda-crest.png" alt="NDA Crest" className="h-10 w-auto" />
          <div>
            <h1 className="font-serif font-bold text-base text-[#F7EFE4] tracking-wide">
              Cadet Academic Result Portal
            </h1>
            <p className="font-serif italic text-xs text-[#D4AF37]">
              National Defence Academy, Khadakwasla, Pune
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right hidden sm:block">
            <span className="block text-xs font-semibold text-[#F7EFE4]">{cadetProfile.cadetName}</span>
            <span className="block text-[11px] text-[#D4AF37] font-mono">{cadetProfile.academyNo}</span>
          </div>
          <button
            onClick={logout}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-[#C5A059]/40 bg-black/20 hover:bg-[#7A1526] text-white flex items-center gap-1.5 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        </div>
      </header>

      {/* Main Cadet View Canvas */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-5xl w-full mx-auto space-y-6">
        {/* Profile Card Summary */}
        <div className="bg-[#FCF9F5] dark:bg-[#1E1614] rounded-2xl border border-[#E8DEC8] dark:border-[#3D2C28] p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-[#7A1526]/10 border border-[#7A1526]/30 flex items-center justify-center text-[#7A1526] shrink-0 font-serif font-bold text-xl">
              <User className="w-8 h-8" />
            </div>
            <div>
              <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 uppercase tracking-wider mb-1">
                Active Service Cadet
              </span>
              <h2 className="text-lg font-serif font-bold text-[#2A1810] dark:text-[#F8F2E8]">
                {cadetProfile.cadetName}
              </h2>
              <p className="text-xs text-[#7A6451] dark:text-[#A8988B]">
                {cadetProfile.course} • {cadetProfile.stream} • {cadetProfile.squadron}
              </p>
            </div>
          </div>

          {/* Cumulative CGPA Badge */}
          <div className="flex items-center gap-4 self-stretch sm:self-auto justify-around sm:justify-end border-t sm:border-t-0 sm:border-l border-[#E8DEC8] pt-3 sm:pt-0 sm:pl-6">
            <div className="text-center">
              <span className="block text-[11px] text-[#7A6451] uppercase font-semibold">Cumulative CGPA</span>
              <span className="text-2xl font-serif font-bold text-[#7A1526] dark:text-[#E5C378]">
                {cadetProfile.cgpa.toFixed(2)}
              </span>
            </div>
            <div className="text-center border-l border-[#E8DEC8] pl-4">
              <span className="block text-[11px] text-[#7A6451] uppercase font-semibold">Credits Earned</span>
              <span className="text-2xl font-serif font-bold text-[#2A1810] dark:text-[#F8F2E8]">
                {cadetProfile.totalCreditsEarned}
              </span>
            </div>
          </div>
        </div>

        {/* Semester Selection & Term Results */}
        <div className="bg-[#FCF9F5] dark:bg-[#1E1614] rounded-2xl border border-[#E8DEC8] dark:border-[#3D2C28] shadow-sm overflow-hidden">
          {/* Tabs */}
          <div className="border-b border-[#E8DEC8] dark:border-[#3D2C28] bg-[#FAF6EE] px-4 pt-3 flex items-center justify-between gap-3 overflow-x-auto">
            <div className="flex items-center gap-1">
              {semesterResults.map((s) => (
                <button
                  key={s.semester}
                  onClick={() => setSelectedSemester(s.semester)}
                  className={`px-4 py-2 rounded-t-lg text-xs font-semibold border-b-2 transition-all whitespace-nowrap ${
                    selectedSemester === s.semester
                      ? "bg-white text-[#7A1526] border-[#7A1526] shadow-xs"
                      : "text-[#7A6451] hover:text-[#2A1810] border-transparent"
                  }`}
                >
                  {s.semester} ({s.term})
                </button>
              ))}
            </div>

            <button
              onClick={handleDownloadTranscript}
              className="mb-2 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#7A1526] hover:bg-[#8C1B2E] text-white flex items-center gap-1.5 shadow transition-colors shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Transcript</span>
            </button>
          </div>

          {/* Results Summary Strip */}
          <div className="p-4 sm:p-5 border-b border-[#E8DEC8] flex items-center justify-between text-xs bg-white/50">
            <div>
              <span className="font-semibold text-[#2A1810]">{currentResult.term} Examination Result</span>
              <span className="text-[#7A6451] ml-2">• Published: {currentResult.publishedDate}</span>
            </div>
            <div className="flex items-center gap-4">
              <div>
                <span className="text-[#7A6451]">Term SGPA: </span>
                <span className="font-bold text-base text-[#7A1526]">{currentResult.sgpa.toFixed(2)}</span>
              </div>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                PASSED
              </span>
            </div>
          </div>

          {/* Subject Grade Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#FAF6EE] text-[#5C4533] font-bold border-b border-[#E8DEC8]">
                  <th className="py-2.5 px-4 w-28">Subject Code</th>
                  <th className="py-2.5 px-4">Subject Title</th>
                  <th className="py-2.5 px-4 text-center w-20">Credits</th>
                  <th className="py-2.5 px-4 text-center w-20">Grade</th>
                  <th className="py-2.5 px-4 text-center w-24">Grade Points</th>
                  <th className="py-2.5 px-4 text-center w-24">Total Marks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE5D4] text-[#2A1810]">
                {currentResult.subjects.map((sub) => (
                  <tr key={sub.code} className="hover:bg-[#F6EFE5] transition-colors">
                    <td className="py-3 px-4 font-mono font-bold text-[#7A1526]">{sub.code}</td>
                    <td className="py-3 px-4 font-medium">{sub.name}</td>
                    <td className="py-3 px-4 text-center font-mono">{sub.credits}</td>
                    <td className="py-3 px-4 text-center font-mono font-bold text-[#7A1526] text-sm">
                      {sub.grade}
                    </td>
                    <td className="py-3 px-4 text-center font-mono font-semibold">{sub.gradePoints}</td>
                    <td className="py-3 px-4 text-center font-mono">{sub.marks}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Security & Confidentiality Notice */}
        <div className="bg-[#FAF6EE] rounded-xl border border-[#E8DEC8] p-4 text-xs text-[#7A6451] flex items-start gap-3">
          <Award className="w-4 h-4 text-[#7A1526] shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            This digital record is issued by the National Defence Academy Examination Section for individual academic verification. Official signed transcripts for university endorsement or commissioning purposes must be collected from the Academic Branch.
          </p>
        </div>
      </main>

      {/* Developer Footer */}
      <footer className="py-4 text-center border-t border-[#E8DEC8] text-xs text-[#8C735D]">
        Developed by SLOG Solutions Pvt. Ltd. • NDA Academic Command
      </footer>
    </div>
  );
};

export default CadetPortalPage;

