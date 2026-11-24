import React from "react";

export const CornerAccents: React.FC = () => {
  return (
    <>
      {/* Top-Left Corner Accent */}
      <div
        className="fixed top-0 left-0 pointer-events-none z-0 select-none overflow-hidden w-24 h-24 sm:w-28 sm:h-28 md:w-36 md:h-36"
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 100 100"
          className="w-full h-full"
          preserveAspectRatio="none"
        >
          {/* Deep Maroon Triangle */}
          <polygon points="0,0 100,0 0,100" fill="#6A0016" fillOpacity="0.95" />
          {/* Thin Antique Gold Diagonal Line */}
          <line
            x1="0"
            y1="100"
            x2="100"
            y2="0"
            stroke="#D4AF37"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </svg>
      </div>

      {/* Bottom-Right Corner Accent */}
      <div
        className="fixed bottom-0 right-0 pointer-events-none z-0 select-none overflow-hidden w-24 h-24 sm:w-28 sm:h-28 md:w-36 md:h-36"
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 100 100"
          className="w-full h-full"
          preserveAspectRatio="none"
        >
          {/* Deep Maroon Triangle */}
          <polygon points="100,100 0,100 100,0" fill="#6A0016" fillOpacity="0.95" />
          {/* Thin Antique Gold Diagonal Line */}
          <line
            x1="0"
            y1="100"
            x2="100"
            y2="0"
            stroke="#D4AF37"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </svg>
      </div>
    </>
  );
};
