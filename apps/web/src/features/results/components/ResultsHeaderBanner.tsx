import React from "react";
import { Award } from "lucide-react";

export const ResultsHeaderBanner: React.FC = () => {
  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#4A0E17] via-[#5A141F] to-[#3D0C14] text-white p-5 sm:p-6 mb-6 shadow-xl border border-[#761C2C]/60">
      {/* Subtle Sudan Block Silhouette Watermark */}
      <div
        className="absolute right-0 top-0 bottom-0 w-1/2 opacity-10 bg-no-repeat bg-right bg-contain pointer-events-none"
        style={{ backgroundImage: `url('/assets/nda-building-at-sunset.png')` }}
      />

      <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-[#7A1526] border border-[#C5A059]/40 flex items-center justify-center shrink-0 shadow-inner">
            <Award className="w-6 h-6 text-[#E5C378]" />
          </div>
          <div>
            <h1 className="font-serif font-bold text-xl sm:text-2xl text-[#F7EFE4] tracking-wide">
              Results Compilation & Grading System
            </h1>
            <p className="text-xs sm:text-sm text-[#E8DDD0] mt-0.5">
              Statutory GPA/CGPA computation, relative grading policy enforcement, moderation audits, and publication.
            </p>
          </div>
        </div>

        {/* Institutional Motto */}
        <div className="flex items-center gap-2 self-start md:self-auto bg-black/25 backdrop-blur-sm px-3.5 py-2 rounded-xl border border-[#C5A059]/30">
          <div className="text-right">
            <div className="font-serif font-semibold text-xs text-[#E5C378] tracking-widest uppercase">
              सेवा परमो धर्मः
            </div>
            <div className="font-serif italic text-[10px] text-[#D5C6AF]">
              Service Before Self
            </div>
          </div>
          <div className="w-6 h-6 rounded-full border border-[#E5C378]/50 flex items-center justify-center text-[10px] text-[#E5C378] font-serif">
            ॐ
          </div>
        </div>
      </div>
    </div>
  );
};
