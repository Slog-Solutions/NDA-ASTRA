import React from "react";
import { GraduationCap } from "lucide-react";

/** Compact institutional hero (~116px), same construction as the Cadet Registry hero. Local campus asset only. */
export const AcademicHeaderBanner: React.FC = () => (
  <section
    aria-label="Academic Setup"
    className="relative w-full min-h-[104px] md:h-[116px] rounded-xl overflow-hidden bg-gradient-to-r from-[#3D0D19] via-[#50131E] to-[#3D0D19] border border-[#7A1526]/60 shadow-[0_6px_18px_rgba(61,13,25,0.28)] text-white select-none"
  >
    <div aria-hidden="true" className="absolute inset-y-0 right-0 w-full md:w-[62%] pointer-events-none">
      <img src="/assets/nda-campus-bg.jpg" alt="" className="h-full w-full object-cover object-[50%_35%] opacity-70 md:opacity-100" />
      <div className="absolute inset-0 bg-gradient-to-r from-[#3D0D19] via-[#3D0D19]/45 to-transparent" />
    </div>

    <div className="relative z-10 h-full px-5 sm:px-6 py-4 flex items-center justify-between gap-6">
      <div className="flex items-center gap-4 min-w-0">
        <div className="w-14 h-14 rounded-xl bg-[#C5A059]/15 border border-[#C5A059]/60 flex items-center justify-center text-[#D4AF37] shrink-0">
          <GraduationCap className="w-7 h-7" strokeWidth={1.7} />
        </div>
        <div className="min-w-0">
          <h1 className="font-serif font-bold text-xl sm:text-2xl lg:text-[28px] text-[#FAF6EE] leading-tight tracking-tight">
            Academic Setup &amp; Master Management
          </h1>
          <p className="font-serif italic text-[12px] sm:text-[13px] text-[#E8D9C2] mt-1 leading-snug">
            Configure academic structure, curriculum, subjects, classes and examination masters.
          </p>
        </div>
      </div>

      <div className="hidden md:flex items-center gap-2 shrink-0 pr-2" aria-label="Academy motto">
        <div className="text-center">
          <p lang="hi" className="font-sans font-bold text-lg lg:text-xl text-[#FAF6EE] leading-tight drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">
            सेवा परमो धर्मः
          </p>
          <p className="font-serif italic text-xs text-[#D4AF37] mt-0.5 drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]">Service Before Self</p>
        </div>
      </div>
    </div>
  </section>
);
