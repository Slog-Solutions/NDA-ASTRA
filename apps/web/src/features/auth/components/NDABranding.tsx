import React from "react";

export const NDABranding: React.FC = () => {
  return (
    <div className="flex items-center gap-3.5 sm:gap-4 md:gap-5 select-none">
      {/* Official NDA Crest: Scaled to 75-80px on desktop */}
      <img
        src="/assets/nda-crest.png"
        alt="National Defence Academy Crest"
        className="h-12 sm:h-16 md:h-18 lg:h-[80px] w-auto object-contain filter drop-shadow-[0_4px_16px_rgba(0,0,0,0.7)] shrink-0"
      />

      {/* Thin Vertical Gold Separator */}
      <div
        className="h-8 sm:h-11 md:h-13 lg:h-[56px] w-[1.5px] bg-gradient-to-b from-[#C5A059]/10 via-[#C5A059]/75 to-[#C5A059]/10 shrink-0"
        aria-hidden="true"
      />

      {/* Academy Title and Location */}
      <div className="flex flex-col justify-center">
        <h1 className="font-serif text-[#F6EEE3] text-base sm:text-xl md:text-2xl lg:text-[27px] font-normal tracking-normal leading-tight drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
          National Defence Academy
        </h1>
        <p className="font-serif italic text-[#D4AF37] text-xs sm:text-sm md:text-[15px] lg:text-[16px] tracking-wide mt-0.5 drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
          Khadakwasla, Pune
        </p>
      </div>
    </div>
  );
};
