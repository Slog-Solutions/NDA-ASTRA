import React from "react";
import { Compass, ArrowLeft, Home } from "lucide-react";
import { Link } from "react-router-dom";

export const NotFoundPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-[#140D0C] text-[#F5EDE1] flex flex-col justify-between relative overflow-hidden font-sans">
      <div
        className="absolute inset-0 opacity-20 bg-cover bg-center pointer-events-none"
        style={{ backgroundImage: "url('/assets/nda-building-at-sunset.png')" }}
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[#140D0C]/80 via-[#140D0C]/95 to-[#140D0C]" />

      <header className="relative z-10 px-6 py-4 flex items-center justify-between border-b border-[#761C2C]/50">
        <div className="flex items-center gap-3">
          <img src="/assets/nda-crest.png" alt="NDA Crest" className="h-10 w-auto" />
          <div>
            <h1 className="font-serif font-bold text-base text-[#F7EFE4] tracking-wide">
              National Defence Academy
            </h1>
            <p className="font-serif italic text-xs text-[#D4AF37]">
              Examination & Result Management System
            </p>
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="bg-[#241716] border border-[#761C2C]/60 rounded-2xl p-6 sm:p-8 max-w-md w-full shadow-2xl backdrop-blur-md text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#7A1526]/40 border border-[#D4AF37]/40 flex items-center justify-center mx-auto text-[#D4AF37]">
            <Compass className="w-7 h-7" />
          </div>

          <h2 className="text-xl font-serif font-bold text-[#F7EFE4]">
            404 — Module Not Found
          </h2>

          <p className="text-xs text-[#D5C6AF] leading-relaxed">
            The requested URL or operational workspace does not exist in NDA Academic Command.
          </p>

          <div className="flex items-center justify-center gap-3 pt-2">
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-2 px-5 py-2 rounded-lg text-xs font-semibold bg-[#7A1526] hover:bg-[#8C1B2E] text-white border border-[#C5A059]/40 shadow-lg"
            >
              <Home className="w-3.5 h-3.5" />
              <span>Academic Dashboard</span>
            </Link>
          </div>
        </div>
      </main>

      <footer className="relative z-10 py-3 text-center border-t border-[#761C2C]/40 text-xs text-[#8C735D]">
        Developed by SLOG Solutions Pvt. Ltd. • Authorized for NDA Internal LAN Only
      </footer>
    </div>
  );
};
