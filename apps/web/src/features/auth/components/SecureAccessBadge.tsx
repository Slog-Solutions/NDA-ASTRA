import React from "react";
import { Lock } from "lucide-react";

export const SecureAccessBadge: React.FC = () => {
  return (
    <div className="flex justify-center mb-3.5 sm:mb-4">
      <div className="inline-flex items-center gap-1.5 px-3 py-0.5 sm:py-1 rounded-full border border-[#B38E46]/60 bg-[#251B17]/85 shadow-[0_2px_8px_rgba(0,0,0,0.4)] select-none">
        <Lock className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#D4AF37]" strokeWidth={2.2} />
        <span className="text-[#E5C07B] text-[11px] sm:text-xs font-medium tracking-wide">
          Secure Access
        </span>
      </div>
    </div>
  );
};
