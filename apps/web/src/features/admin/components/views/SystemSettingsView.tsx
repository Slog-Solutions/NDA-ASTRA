import React from "react";
import { Sliders, Building2, BookOpen, ShieldCheck, Cpu } from "lucide-react";

export const SystemSettingsView: React.FC = () => {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#7A1526]/10 border border-[#7A1526]/20 flex items-center justify-center">
            <Sliders className="w-5 h-5 text-[#7A1526]" />
          </div>
          <div>
            <h2 className="text-base font-serif font-bold text-[#2A1810]">
              Institutional System Parameters & Deployment Settings
            </h2>
            <p className="text-xs text-[#7A6451]">
              National Defence Academy examination parameters, grading regulations, and offline deployment configurations.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Academy Identity Card */}
        <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2 border-b border-[#E8DEC8] pb-3">
            <Building2 className="w-5 h-5 text-[#7A1526]" />
            <h3 className="font-serif font-bold text-sm text-[#2A1810]">
              Academy Metadata & Accreditation
            </h3>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <span className="text-[#8C735D] block text-[10px] uppercase font-bold">Institution Name</span>
              <span className="font-bold text-[#2A1810] text-sm">National Defence Academy</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="text-[#8C735D] block text-[10px] uppercase font-bold">Location</span>
                <span className="text-[#2A1810] font-semibold">Khadakwasla, Pune - 411023</span>
              </div>
              <div>
                <span className="text-[#8C735D] block text-[10px] uppercase font-bold">Academy Motto</span>
                <span className="text-[#7A1526] font-bold">सेवा परमो धर्मः (Service Before Self)</span>
              </div>
            </div>
            <div>
              <span className="text-[#8C735D] block text-[10px] uppercase font-bold">Affiliated University</span>
              <span className="text-[#2A1810] font-semibold">Jawaharlal Nehru University (JNU), New Delhi</span>
            </div>
            <div>
              <span className="text-[#8C735D] block text-[10px] uppercase font-bold">Software Architecture & Development</span>
              <span className="text-[#2A1810] font-bold">Developed by SLOG Solutions Pvt. Ltd.</span>
            </div>
          </div>
        </div>

        {/* Academic Regulations Card */}
        <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2 border-b border-[#E8DEC8] pb-3">
            <BookOpen className="w-5 h-5 text-[#7A1526]" />
            <h3 className="font-serif font-bold text-sm text-[#2A1810]">
              Academic Examination Rules
            </h3>
          </div>

          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="text-[#8C735D] block text-[10px] uppercase font-bold">Active Academic Year</span>
                <span className="font-mono font-bold text-[#2A1810]">2025 – 2026</span>
              </div>
              <div>
                <span className="text-[#8C735D] block text-[10px] uppercase font-bold">Grading System</span>
                <span className="text-[#2A1810] font-semibold">10-Point Relative Scale (O to F)</span>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="text-[#8C735D] block text-[10px] uppercase font-bold">Minimum SGPA for Relegation</span>
                <span className="font-mono font-bold text-red-700">4.00</span>
              </div>
              <div>
                <span className="text-[#8C735D] block text-[10px] uppercase font-bold">Torch List Criteria</span>
                <span className="font-bold text-amber-700">Policy Review in Progress</span>
              </div>
            </div>
            <div>
              <span className="text-[#8C735D] block text-[10px] uppercase font-bold">Marks Precision Rounding</span>
              <span className="text-[#2A1810] font-semibold">Round Half Up to 2 decimal places</span>
            </div>
          </div>
        </div>

        {/* Deployment & Environment */}
        <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] p-5 shadow-sm space-y-4 md:col-span-2">
          <div className="flex items-center gap-2 border-b border-[#E8DEC8] pb-3">
            <Cpu className="w-5 h-5 text-[#7A1526]" />
            <h3 className="font-serif font-bold text-sm text-[#2A1810]">
              Deployment Environment & Security Enclosure
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs">
            <div className="p-3 bg-white rounded-lg border border-[#E8DEC8]">
              <span className="text-[10px] font-bold text-[#8C735D] uppercase block">Platform</span>
              <span className="font-bold text-[#2A1810]">NDA ASTRA v2.4</span>
            </div>
            <div className="p-3 bg-white rounded-lg border border-[#E8DEC8]">
              <span className="text-[10px] font-bold text-[#8C735D] uppercase block">Network Boundary</span>
              <span className="font-bold text-emerald-800">100% Air-Gapped LAN</span>
            </div>
            <div className="p-3 bg-white rounded-lg border border-[#E8DEC8]">
              <span className="text-[10px] font-bold text-[#8C735D] uppercase block">Database Engine</span>
              <span className="font-bold text-[#2A1810]">PostgreSQL 16.3 High-Perf</span>
            </div>
            <div className="p-3 bg-white rounded-lg border border-[#E8DEC8]">
              <span className="text-[10px] font-bold text-[#8C735D] uppercase block">Public Internet Access</span>
              <span className="font-bold text-red-700">Completely Prohibited</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
