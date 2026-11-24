import React from "react";

export const NDABranding: React.FC = () => {
  return (
    <div className="flex items-center gap-4 md:gap-5 select-none">
      {/* Official NDA Crest */}
      <img
        src="/assets/nda-crest.png"
        alt="National Defence Academy Crest"
        className="h-16 md:h-20 lg:h-22 w-auto object-contain filter drop-shadow-[0_4px_12px_rgba(0,0,0,0.6)]"
      />

      {/* Thin Vertical Gold Separator */}
      <div
        className="h-12 md:h-16 w-px bg-gradient-to-b from-[#C5A059]/10 via-[#C5A059]/70 to-[#C5A059]/10"
        aria-hidden="true"
      />

      {/* Academy Title and Location */}
      <div className="flex flex-col justify-center">
        <h1 className="font-serif text-[#F6EEE3] text-lg sm:text-xl md:text-2xl lg:text-[25px] font-medium tracking-wide leading-tight drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">
          National Defence Academy
        </h1>
        <p className="font-serif italic text-[#C9A86A] text-xs sm:text-sm md:text-[15px] tracking-wider mt-0.5 drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">
          Khadakwasla, Pune
        </p>
      </div>
    </div>
  );
};
