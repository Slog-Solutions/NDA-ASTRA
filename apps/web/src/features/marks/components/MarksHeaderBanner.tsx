import React from "react";
import { ClipboardEdit } from "lucide-react";

export const MarksHeaderBanner: React.FC = () => {
  return (
    <div className="relative rounded-2xl bg-gradient-to-r from-[#4A0E17] via-[#5A141F] to-[#3D0C14] text-white p-5 sm:p-6 lg:p-7 shadow-[0_8px_24px_rgba(40,10,15,0.28)] border border-[#761C2C]/50 overflow-hidden mb-6">
      {/* Background Architectural Dome Silhouette */}
      <div
        className="absolute inset-0 bg-cover bg-center opacity-15 mix-blend-luminosity pointer-events-none"
        style={{ backgroundImage: `url('/assets/nda-building-at-sunset.png')` }}
      />
      <div className="absolute inset-0 bg-gradient-to-r from-[#4A0E17]/90 via-[#5A141F]/80 to-[#3D0C14]/90 pointer-events-none" />

      {/* Decorative Gold Accent Lines */}
      <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-[#C5A059]/60 to-transparent" />
      <div className="absolute -bottom-10 -right-10 w-44 h-44 rounded-full bg-[#C5A059]/5 blur-2xl pointer-events-none" />

      <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        {/* Left Side: Icon & Title */}
        <div className="flex items-center gap-4 sm:gap-5">
          <div className="w-13 h-13 sm:w-14 sm:h-14 rounded-xl bg-gradient-to-br from-[#761C2C] to-[#3A0A11] border border-[#C5A059]/40 flex items-center justify-center shadow-lg shrink-0">
            <ClipboardEdit className="w-7 h-7 sm:w-8 sm:h-8 text-[#E5C378]" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl lg:text-3xl font-serif font-bold text-[#F8F2E8] tracking-wide drop-shadow-sm">
              Marks Management & Entry System
            </h1>
            <p className="text-xs sm:text-sm text-[#E0D3C1] mt-1 font-serif italic tracking-wide max-w-2xl">
              Enter, validate, submit and manage cadet marks for all assessments and examinations.
            </p>
          </div>
        </div>

        {/* Right Side: NDA Motto Emblem with Laurel Wreath */}
        <div className="hidden lg:flex items-center gap-3 bg-black/20 border border-[#C5A059]/25 rounded-xl px-4 py-2.5 backdrop-blur-sm self-start md:self-auto shrink-0 shadow-sm">
          <div className="text-right">
            <div className="text-[#F3D389] font-serif font-bold text-base tracking-wider drop-shadow">
              सेवा परमो धर्मः
            </div>
            <div className="text-[#D8C7B0] italic text-xs tracking-wide">
              Service Before Self
            </div>
          </div>
          <div className="w-9 h-9 rounded-full bg-[#C5A059]/20 border border-[#C5A059]/50 flex items-center justify-center shrink-0">
            <svg
              className="w-5 h-5 text-[#E5C378]"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="12" r="10" />
              <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
};

