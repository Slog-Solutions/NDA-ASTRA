import React from "react";
import { ShieldAlert, ArrowLeft, Lock } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../../context/AuthContext";

export const AccessDeniedPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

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
        <div className="bg-[#241716] border border-[#761C2C]/60 rounded-2xl p-6 sm:p-8 max-w-lg w-full shadow-2xl backdrop-blur-md text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-red-950/60 border border-red-500/50 flex items-center justify-center mx-auto text-red-400">
            <Lock className="w-7 h-7" />
          </div>

          <h2 className="text-xl font-serif font-bold text-[#F7EFE4]">
            403 — Restricted Institutional Access
          </h2>

          <p className="text-xs text-[#D5C6AF] leading-relaxed">
            Your current assigned roles <span className="text-[#D4AF37] font-semibold">({user?.roles?.join(", ") || "Unassigned"})</span> do not possess the required statutory permissions for this academic command module.
          </p>

          <div className="bg-[#180E0D] border border-[#421C22] rounded-xl p-3 text-[11px] text-[#A89688] text-left space-y-1.5">
            <p className="font-semibold text-[#D4AF37]">Role-Based Separation of Duties:</p>
            <p>• Academic marks moderation and approval are restricted to HoF, DCCI, and Principal authorities.</p>
            <p>• If your official instructional or examination responsibilities require access, contact the Technical Administrator or Result Admin for role provisioning.</p>
          </div>

          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              onClick={() => navigate(-1)}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#1F1212] border border-[#761C2C]/60 text-[#D5C6AF] hover:text-white flex items-center gap-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Previous Page</span>
            </button>
            <Link
              to="/dashboard"
              className="px-5 py-2 rounded-lg text-xs font-semibold bg-[#7A1526] hover:bg-[#8C1B2E] text-white border border-[#C5A059]/40 shadow-lg"
            >
              Return to Authorized Workspace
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
