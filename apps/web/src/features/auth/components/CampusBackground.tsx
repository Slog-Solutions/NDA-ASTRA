import React from "react";

export const CampusBackground: React.FC = () => {
  return (
    <div
      className="fixed inset-0 -z-10 overflow-hidden pointer-events-none select-none"
      aria-hidden="true"
    >
      {/* Authentic High-Resolution NDA Campus Image */}
      <div
        className="absolute inset-0 bg-cover bg-center transition-opacity duration-1000 ease-out"
        style={{
          backgroundImage: "url('/assets/nda-campus-bg.jpg')",
          backgroundPosition: "center 42%",
        }}
      />

      {/* Deep Maroon Atmospheric Overlay */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#2E0710]/40 via-[#180408]/50 to-[#100305]/75 mix-blend-multiply" />

      {/* Warm Golden Highlight Gradient */}
      <div className="absolute inset-0 bg-radial-[at_50%_15%] from-[#FFD770]/10 via-transparent to-transparent opacity-60" />

      {/* Cinematic Vignette */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_35%,rgba(10,4,6,0.85)_100%)]" />
    </div>
  );
};
