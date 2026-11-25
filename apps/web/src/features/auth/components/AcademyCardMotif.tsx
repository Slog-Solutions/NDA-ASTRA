import React from "react";

export const AcademyCardMotif: React.FC = () => {
  return (
    <div className="flex items-center justify-center w-full mb-2 sm:mb-2.5 select-none" aria-hidden="true">
      {/* Left Horizontal Gold Tapered Line */}
      <div className="flex-1 h-px bg-gradient-to-r from-transparent via-[#C5A059]/35 to-[#C5A059]/90 max-w-[30px] sm:max-w-[70px] md:max-w-[100px]" />

      {/* Central Academy Building & Laurel Motif: Compact ~40-44px height */}
      <div className="px-2 sm:px-2.5 flex items-center justify-center text-[#D4AF37] shrink-0">
        <svg
          className="w-12 h-8 sm:w-13 sm:h-9 md:w-14 md:h-10 text-[#D4AF37]"
          viewBox="0 0 90 60"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Left Laurel Wreath Branch */}
          <g stroke="#D4AF37" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M22 42C17 38 15 31 16 23C16.5 19 18 16 21 13" />
            <path d="M19 39C16 38 13 36 13 33C14 31 17 32 19 35" fill="#D4AF37" fillOpacity="0.35" />
            <path d="M16 31C13 30 11 27 12 24C13.5 23 16 25 17 28" fill="#D4AF37" fillOpacity="0.35" />
            <path d="M16 22C14 20 13 17 15 14C17 14 18.5 16 18 19" fill="#D4AF37" fillOpacity="0.35" />
            <path d="M19 15C18 12 18 9 20 7C22 8 22 11 21 13" fill="#D4AF37" fillOpacity="0.35" />
          </g>

          {/* Right Laurel Wreath Branch */}
          <g stroke="#D4AF37" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M68 42C73 38 75 31 74 23C73.5 19 72 16 69 13" />
            <path d="M71 39C74 38 77 36 77 33C76 31 73 32 71 35" fill="#D4AF37" fillOpacity="0.35" />
            <path d="M74 31C77 30 79 27 78 24C76.5 23 74 25 73 28" fill="#D4AF37" fillOpacity="0.35" />
            <path d="M74 22C76 20 77 17 75 14C73 14 71.5 16 72 19" fill="#D4AF37" fillOpacity="0.35" />
            <path d="M71 15C72 12 72 9 70 7C68 8 68 11 69 13" fill="#D4AF37" fillOpacity="0.35" />
          </g>

          {/* Central Architectural Motif (Sudan Block Colonnade & Dome) */}
          <g stroke="#D4AF37" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
            {/* Dome Apex and Spire */}
            <line x1="45" y1="9" x2="45" y2="15" />
            <circle cx="45" cy="8" r="1.3" fill="#D4AF37" />

            {/* Central Dome */}
            <path d="M38 23C38 17 41 15 45 15C49 15 52 17 52 23" />
            <path d="M41 18C42.5 16.5 43.5 16 45 16C46.5 16 47.5 16.5 49 18" strokeWidth="1" />

            {/* Dome Drum & Cornice */}
            <rect x="36" y="23" width="18" height="3" rx="0.5" />
            <line x1="39" y1="23" x2="39" y2="26" strokeWidth="0.9" />
            <line x1="42" y1="23" x2="42" y2="26" strokeWidth="0.9" />
            <line x1="45" y1="23" x2="45" y2="26" strokeWidth="0.9" />
            <line x1="48" y1="23" x2="48" y2="26" strokeWidth="0.9" />
            <line x1="51" y1="23" x2="51" y2="26" strokeWidth="0.9" />

            {/* Building Pediment & Main Portico */}
            <path d="M31 29L45 26L59 29" strokeWidth="1.3" />
            <line x1="30" y1="30" x2="60" y2="30" strokeWidth="1.5" />

            {/* Colonnade Pillars */}
            <line x1="33" y1="31" x2="33" y2="43" strokeWidth="1.2" />
            <line x1="38" y1="31" x2="38" y2="43" strokeWidth="1.2" />
            <line x1="43" y1="31" x2="43" y2="43" strokeWidth="1.2" />
            <line x1="47" y1="31" x2="47" y2="43" strokeWidth="1.2" />
            <line x1="52" y1="31" x2="52" y2="43" strokeWidth="1.2" />
            <line x1="57" y1="31" x2="57" y2="43" strokeWidth="1.2" />

            {/* Central Security Arch / Emblem */}
            <path d="M42 41V37C42 35.5 43.3 34.5 45 34.5C46.7 34.5 48 35.5 48 37V41" strokeWidth="1.2" fill="#D4AF37" fillOpacity="0.25" />

            {/* Building Base Plinth */}
            <line x1="28" y1="43" x2="62" y2="43" strokeWidth="1.6" />
            <line x1="26" y1="45" x2="64" y2="45" strokeWidth="1.3" />
          </g>
        </svg>
      </div>

      {/* Right Horizontal Gold Tapered Line */}
      <div className="flex-1 h-px bg-gradient-to-l from-transparent via-[#C5A059]/35 to-[#C5A059]/90 max-w-[30px] sm:max-w-[70px] md:max-w-[100px]" />
    </div>
  );
};
