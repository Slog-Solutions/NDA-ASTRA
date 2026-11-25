import React, { useState } from "react";
import { ServerCrash, RefreshCw, WifiOff } from "lucide-react";

export const ServiceUnavailablePage: React.FC = () => {
  const [isRetrying, setIsRetrying] = useState(false);

  const handleRetry = () => {
    setIsRetrying(true);
    setTimeout(() => {
      window.location.reload();
    }, 1200);
  };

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
            <ServerCrash className="w-7 h-7" />
          </div>

          <h2 className="text-xl font-serif font-bold text-[#F7EFE4]">
            Backend Service Unavailable
          </h2>

          <p className="text-xs text-[#D5C6AF] leading-relaxed">
            The NDA Academic Command server or internal database service is temporarily unreachable over the secure LAN.
          </p>

          <div className="bg-[#180E0D] border border-[#421C22] rounded-xl p-3.5 text-[11px] text-[#A89688] text-left space-y-1">
            <p className="font-semibold text-[#D4AF37]">Diagnostic Status:</p>
            <p>• API Service: Offline or reconnecting</p>
            <p>• PostgreSQL Core: Standby</p>
            <p>• Offline Mode: Client interface is active with cached assets</p>
          </div>

          <button
            onClick={handleRetry}
            disabled={isRetrying}
            className="w-full inline-flex items-center justify-center gap-2 bg-[#7A1526] hover:bg-[#8C1B2E] text-white py-2.5 rounded-lg text-xs font-semibold tracking-wide border border-[#C5A059]/40 transition-all shadow-lg disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRetrying ? "animate-spin" : ""}`} />
            <span>{isRetrying ? "Retrying Connection..." : "Retry Connection"}</span>
          </button>
        </div>
      </main>

      <footer className="relative z-10 py-3 text-center border-t border-[#761C2C]/40 text-xs text-[#8C735D]">
        Developed by SLOG Solutions Pvt. Ltd. • Authorized for NDA Internal LAN Only
      </footer>
    </div>
  );
};
