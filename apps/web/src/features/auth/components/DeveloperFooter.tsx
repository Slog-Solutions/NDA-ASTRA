import React from "react";

export const DeveloperFooter: React.FC = () => {
  return (
    <footer className="w-full flex items-center justify-center py-4 select-none" aria-label="Application Credits">
      <div className="flex items-center justify-center w-full max-w-xl px-4">
        {/* Left Tapered Gold Horizontal Line */}
        <div
          className="flex-1 h-px bg-gradient-to-r from-transparent via-[#C5A059]/45 to-[#C5A059]/90 max-w-[130px] sm:max-w-[180px]"
          aria-hidden="true"
        />

        {/* Mandatory Developer Attribution */}
        <span className="font-serif italic text-[#F5EDE1] text-xs sm:text-[13.5px] px-3.5 tracking-wider whitespace-nowrap drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">
          Developed by SLOG Solutions Pvt. Ltd.
        </span>

        {/* Right Tapered Gold Horizontal Line */}
        <div
          className="flex-1 h-px bg-gradient-to-l from-transparent via-[#C5A059]/45 to-[#C5A059]/90 max-w-[130px] sm:max-w-[180px]"
          aria-hidden="true"
        />
      </div>
    </footer>
  );
};
