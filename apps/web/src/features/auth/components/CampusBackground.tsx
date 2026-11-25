import React from "react";

export const CampusBackground: React.FC = () => {
  return (
    <div
      className="fixed inset-0 -z-10 overflow-hidden pointer-events-none select-none"
      aria-hidden="true"
    >
      {/* Exact Clean Background Image from root 'NDA Main Building at Sunset.png' */}
      <div
        className="login-background-image absolute inset-0 bg-cover bg-center pointer-events-none select-none"
        style={{
          backgroundImage: "url('/assets/nda-building-at-sunset.png')",
          backgroundPosition: "center 48%",
          filter: "blur(5px)",
          transform: "scale(1.03)",
        }}
        aria-hidden="true"
      />

      {/* Uniform Full-Page Cinematic Dark-Maroon Overlay */}
      <div
        className="login-background-overlay absolute inset-0 pointer-events-none select-none"
        style={{
          background:
            "linear-gradient(180deg, rgba(24,10,12,0.35) 0%, rgba(20,8,10,0.52) 100%)",
        }}
        aria-hidden="true"
      />

      {/* Subtle Uniform Radial Vignette for Depth */}
      <div
        className="absolute inset-0 pointer-events-none select-none bg-[radial-gradient(circle_at_center,transparent_45%,rgba(10,3,6,0.55)_100%)]"
        aria-hidden="true"
      />
    </div>
  );
};

export default CampusBackground;
