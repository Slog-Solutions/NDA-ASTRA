import React from "react";
import { GraduationCap } from "lucide-react";

export const AcademicHeaderBanner: React.FC = () => {
  return (
    <section className="relative w-full rounded-2xl overflow-hidden bg-gradient-to-r from-[#440F19] via-[#5C1523] to-[#360B13] border border-[#7A1D2F]/70 shadow-[0_12px_32px_rgba(40,10,15,0.4)] text-white select-none mb-6">
      {/* Background Architectural Overlay: Sudan Block Dome with Smooth Blend */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden flex justify-center md:justify-end items-center opacity-30 md:opacity-40">
        <img
          src="/assets/nda-campus-bg.jpg"
          alt="NDA Sudan Block"
          className="h-[180%] w-auto max-w-none object-cover transform translate-x-12 -translate-y-4 filter contrast-125 brightness-90 mix-blend-luminosity"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#440F19] via-[#440F19]/80 to-transparent w-full md:w-3/5" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#360B13]/90 via-transparent to-[#440F19]/50" />
      </div>

      {/* Foreground Content */}
      <div className="relative z-10 px-6 sm:px-8 md:px-10 py-6 md:py-7 flex flex-col md:flex-row md:items-center justify-between gap-6">
        {/* Left Side: Academic Setup Title & Icon */}
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/50 flex items-center justify-center text-[#D4AF37] shadow-inner shrink-0">
            <GraduationCap className="w-6 h-6" strokeWidth={2} />
          </div>
          <div>
            <h2 className="font-serif font-bold text-2xl sm:text-3xl text-[#F8F2E8] tracking-tight leading-tight drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">
              Academic Setup &amp; Master Management
            </h2>
            <p className="font-serif italic text-xs sm:text-sm text-[#E0D0BE] mt-1 tracking-wide drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]">
              Configure academic structure, curriculum, subjects, classes and examination masters.
            </p>
          </div>
        </div>

        {/* Right Side: Ceremonial Laurel Wreath & Approved Motto */}
        <div className="flex items-center gap-3 shrink-0 self-start md:self-auto">
          {/* Left Laurel Branch */}
          <div className="text-[#D4AF37] opacity-80" aria-hidden="true">
            <svg className="w-7 h-10 md:w-8 md:h-12" viewBox="0 0 30 50" fill="none">
              <path d="M25 45C18 38 15 28 16 18C16.5 13 18 9 22 5" stroke="#D4AF37" strokeWidth="1.5" strokeLinecap="round" />
              <path d="M21 40C17 38 13 36 13 31C14 28 18 30 21 34" fill="#D4AF37" fillOpacity="0.4" />
              <path d="M17 30C13 28 10 24 11 20C13 18 17 21 18 25" fill="#D4AF37" fillOpacity="0.4" />
              <path d="M17 19C14 16 13 12 15 8C17 8 19 11 18 15" fill="#D4AF37" fillOpacity="0.4" />
            </svg>
          </div>

          <div className="text-center">
            <h3 className="font-sans font-bold text-base sm:text-lg md:text-xl text-[#FAF2E6] tracking-wide leading-tight drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
              सेवा परमो धर्मः
            </h3>
            <p className="font-serif italic text-xs text-[#D4AF37] tracking-wider mt-0.5 drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]">
              Service Before Self
            </p>
          </div>

          {/* Right Laurel Branch */}
          <div className="text-[#D4AF37] opacity-80" aria-hidden="true">
            <svg className="w-7 h-10 md:w-8 md:h-12 transform scale-x-[-1]" viewBox="0 0 30 50" fill="none">
              <path d="M25 45C18 38 15 28 16 18C16.5 13 18 9 22 5" stroke="#D4AF37" strokeWidth="1.5" strokeLinecap="round" />
              <path d="M21 40C17 38 13 36 13 31C14 28 18 30 21 34" fill="#D4AF37" fillOpacity="0.4" />
              <path d="M17 30C13 28 10 24 11 20C13 18 17 21 18 25" fill="#D4AF37" fillOpacity="0.4" />
              <path d="M17 19C14 16 13 12 15 8C17 8 19 11 18 15" fill="#D4AF37" fillOpacity="0.4" />
            </svg>
          </div>
        </div>
      </div>
    </section>
  );
};
