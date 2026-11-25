import React from "react";
import { Users } from "lucide-react";

/** Compact institutional hero (~112px). Local, authorised campus asset only. */
export const CadetHeaderBanner: React.FC = () => (
  <section
    aria-label="Cadet Registry"
    className="relative w-full min-h-[104px] md:h-[116px] rounded-xl overflow-hidden bg-gradient-to-r from-[#3D0D19] via-[#50131E] to-[#3D0D19] border border-[#7A1526]/60 shadow-[0_6px_18px_rgba(61,13,25,0.28)] text-white select-none"
  >
    <div aria-hidden="true" className="absolute inset-y-0 right-0 w-full md:w-[62%] pointer-events-none">
      <img
        src="/assets/nda-campus-bg.jpg"
        alt=""
        className="h-full w-full object-cover object-[50%_35%] opacity-70 md:opacity-100"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-[#3D0D19] via-[#3D0D19]/45 to-transparent" />
    </div>

    <div className="relative z-10 h-full px-5 sm:px-6 py-4 flex items-center justify-between gap-6">
      <div className="flex items-center gap-4 min-w-0">
        <div className="w-14 h-14 rounded-xl bg-[#C5A059]/15 border border-[#C5A059]/60 flex items-center justify-center text-[#D4AF37] shrink-0">
          <Users className="w-7 h-7" strokeWidth={1.7} />
        </div>
        <div className="min-w-0">
          <h1 className="font-serif font-bold text-xl sm:text-2xl lg:text-[28px] text-[#FAF6EE] leading-tight tracking-tight">
            Cadet Registry &amp; Management
          </h1>
          <p className="font-serif italic text-[12px] sm:text-[13px] text-[#E8D9C2] mt-1 leading-snug">
            Manage cadet profiles, academy details, academic records and class allotments.
          </p>
        </div>
      </div>

      <div className="hidden md:flex items-center gap-2 shrink-0 pr-2" aria-label="Academy motto">
        <svg className="w-6 h-11 text-[#D4AF37]/80" viewBox="0 0 30 50" fill="none" aria-hidden="true">
          <path d="M25 45C18 38 15 28 16 18C16.5 13 18 9 22 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M21 40C17 38 13 36 13 31C14 28 18 30 21 34M17 30C13 28 10 24 11 20C13 18 17 21 18 25M17 19C14 16 13 12 15 8C17 8 19 11 18 15" fill="currentColor" fillOpacity="0.4" />
        </svg>
        <div className="text-center">
          <p lang="hi" className="font-sans font-bold text-lg lg:text-xl text-[#FAF6EE] leading-tight drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">
            सेवा परमो धर्मः
          </p>
          <p className="font-serif italic text-xs text-[#D4AF37] mt-0.5 drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]">
            Service Before Self
          </p>
        </div>
        <svg className="w-6 h-11 text-[#D4AF37]/80 -scale-x-100" viewBox="0 0 30 50" fill="none" aria-hidden="true">
          <path d="M25 45C18 38 15 28 16 18C16.5 13 18 9 22 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M21 40C17 38 13 36 13 31C14 28 18 30 21 34M17 30C13 28 10 24 11 20C13 18 17 21 18 25M17 19C14 16 13 12 15 8C17 8 19 11 18 15" fill="currentColor" fillOpacity="0.4" />
        </svg>
      </div>
    </div>
  </section>
);
