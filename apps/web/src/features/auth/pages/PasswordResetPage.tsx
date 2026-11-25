import React from "react";
import { KeyRound, ShieldAlert, ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";

export const PasswordResetPage: React.FC = () => {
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
              Examination &amp; Result Management System
            </p>
          </div>
        </div>
        <Link
          to="/login"
          className="text-xs text-[#D5C6AF] hover:text-white px-3 py-1.5 rounded-lg border border-[#761C2C]/60 hover:bg-[#761C2C]/30 transition-all"
        >
          Back to Login
        </Link>
      </header>

      <main className="relative z-10 flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="bg-[#241716] border border-[#761C2C]/60 rounded-2xl p-6 sm:p-8 max-w-lg w-full shadow-2xl backdrop-blur-md space-y-5">
          <div className="flex items-center gap-3 border-b border-[#761C2C]/40 pb-4">
            <div className="w-12 h-12 rounded-xl bg-[#7A1526]/40 border border-[#D4AF37]/40 flex items-center justify-center shrink-0">
              <KeyRound className="w-6 h-6 text-[#D4AF37]" />
            </div>
            <div>
              <h2 className="text-lg font-serif font-bold text-[#F7EFE4]">
                Administrative Credential Reset
              </h2>
              <p className="text-xs text-[#D5C6AF]">
                Offline LAN security protocol — self-service email reset is disabled
              </p>
            </div>
          </div>

          <div className="bg-[#180E0D] border border-[#421C22] rounded-xl p-4 text-xs text-[#D5C6AF] space-y-2.5 leading-relaxed">
            <div className="flex items-center gap-2 text-[#D4AF37] font-semibold">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>How to Reset Forgotten Credentials</span>
            </div>
            <p>
              NDA ASTRA operates strictly on the authorized internal LAN without external email or SMS dispatch. Self-service password reset links are not supported.
            </p>
            <p>
              Please contact your <strong>Technical Administrator</strong> or <strong>Result Admin</strong> in person to issue a one-time temporary password. Upon signing in with the temporary password, you will be required to set a new 12-character password immediately.
            </p>
          </div>

          <Link
            to="/login"
            className="w-full inline-flex items-center justify-center gap-2 bg-[#7A1526] hover:bg-[#8C1B2E] text-white py-2.5 rounded-lg text-xs font-semibold tracking-wide border border-[#C5A059]/40 transition-all shadow-lg"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Return to Sign In</span>
          </Link>
        </div>
      </main>

      <footer className="relative z-10 py-3 text-center border-t border-[#761C2C]/40 text-xs text-[#8C735D]">
        Developed by SLOG Solutions Pvt. Ltd. • Authorized for NDA Internal LAN Only
      </footer>
    </div>
  );
};
