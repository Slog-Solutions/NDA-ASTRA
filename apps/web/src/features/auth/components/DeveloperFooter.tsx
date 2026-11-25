import React from "react";

export const DeveloperFooter: React.FC = () => {
  return (
    <footer
      className="login-footer w-full flex items-center justify-center select-none"
      aria-label="Application Credits"
    >
      <div className="login-footer-content flex items-center justify-center gap-3 sm:gap-4 w-max max-w-full mx-auto">
        {/* Left Symmetrical Tapered Gold Horizontal Line */}
        <div
          className="login-footer-line w-12 sm:w-20 md:w-24 h-px bg-gradient-to-r from-transparent via-[#C5A059]/50 to-[#C5A059] shrink-0"
          aria-hidden="true"
        />

        {/* Mandatory Developer Attribution */}
        <span className="login-footer-text font-serif italic text-[#F5EDE1] text-xs sm:text-[13px] md:text-[14px] px-1 tracking-wider whitespace-nowrap drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)] shrink-0">
          Developed by SLOG Solutions Pvt. Ltd.
        </span>

        {/* Right Symmetrical Tapered Gold Horizontal Line */}
        <div
          className="login-footer-line w-12 sm:w-20 md:w-24 h-px bg-gradient-to-l from-transparent via-[#C5A059]/50 to-[#C5A059] shrink-0"
          aria-hidden="true"
        />
      </div>
    </footer>
  );
};
