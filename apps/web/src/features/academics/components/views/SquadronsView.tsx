import React from "react";
import { Shield } from "lucide-react";
import type { SquadronItem } from "../../types/academic.types";

interface SquadronsViewProps {
  squadrons: SquadronItem[];
}

export const SquadronsView: React.FC<SquadronsViewProps> = ({ squadrons }) => {
  return (
    <div className="bg-white dark:bg-[#1E1614] rounded-2xl border border-[#E8DDCE] dark:border-[#3D2C28] shadow-[0_4px_16px_rgba(0,0,0,0.04)] overflow-hidden p-6 select-none">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h3 className="font-serif font-bold text-lg text-[#231A17] dark:text-[#F8F2E8]">
            Squadron Master Management
          </h3>
          <p className="text-xs text-[#7C6E65] dark:text-[#A8988B]">
            All 18 official NDA Squadrons across 5 Battalions (Alpha through Romeo)
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {squadrons.map((sq) => (
          <div
            key={sq.id}
            className="p-3.5 rounded-xl border border-[#E8DDCE] dark:border-[#3D2C28] bg-[#FAF7F2] dark:bg-[#281D1A] text-center space-y-2 hover:border-[#761C2C] transition-colors"
          >
            <div className="w-9 h-9 mx-auto rounded-full bg-[#761C2C]/10 text-[#761C2C] dark:text-[#D4AF37] flex items-center justify-center">
              <Shield className="w-4 h-4" />
            </div>
            <div>
              <h4 className="font-bold text-xs text-[#231A17] dark:text-[#F8F2E8]">{sq.name}</h4>
              <p className="text-[10px] text-[#8C7A6B] font-mono">({sq.code})</p>
            </div>
            <div className="text-[11px] font-semibold text-[#1E7E34]">
              {sq.cadetCount} Cadets
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
