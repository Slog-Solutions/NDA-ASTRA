import React, { useState } from "react";
import { Sliders, CheckCircle2, AlertTriangle, Play, ShieldAlert } from "lucide-react";

export const AllotmentRulesView: React.FC = () => {
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [previewResult, setPreviewResult] = useState<any | null>(null);

  const handleSimulateAllocation = () => {
    setIsPreviewing(true);
    setTimeout(() => {
      setIsPreviewing(false);
      setPreviewResult({
        totalEligible: 420,
        allocatedCount: 420,
        classesImpacted: 12,
        conflicts: 0,
      });
    }, 700);
  };

  return (
    <div className="bg-white dark:bg-[#1E1614] rounded-2xl border border-[#E8DDCE] dark:border-[#3D2C28] shadow-[0_4px_16px_rgba(0,0,0,0.04)] overflow-hidden p-6 select-none space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-serif font-bold text-lg text-[#231A17] dark:text-[#F8F2E8]">
            Automatic Class Allotment Rules &amp; Policy
          </h3>
          <p className="text-xs text-[#7C6E65] dark:text-[#A8988B]">
            Automated section allocation engine based on Academy stream, course and capacity quotas
          </p>
        </div>

        <button
          type="button"
          disabled={isPreviewing}
          onClick={handleSimulateAllocation}
          className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#761C2C] hover:bg-[#8A2134] text-white text-xs font-semibold shadow-md transition-all self-start sm:self-auto disabled:opacity-50"
        >
          <Play className="w-3.5 h-3.5" />
          <span>{isPreviewing ? "Simulating..." : "Preview Allocation Run"}</span>
        </button>
      </div>

      {/* Policy Notice Box */}
      <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs space-y-1">
        <div className="font-bold flex items-center gap-1.5">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
          <span>Class allotment rules require configuration and approval.</span>
        </div>
        <p className="text-[11px] leading-relaxed">
          Official automated section assignment policy requires final sign-off by the Academic Council. Manual authorized class assignment remains fully operational via Cadet Registry.
        </p>
      </div>

      {/* Simulation Result */}
      {previewResult && (
        <div className="p-4 rounded-xl bg-[#E6F4EA] dark:bg-[#13381B] border border-[#CEEAD6] text-[#137333] dark:text-[#4ADE80] text-xs space-y-2 animate-fade-in">
          <div className="font-bold flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" />
            <span>Allocation Simulation Completed (Zero Conflicts)</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[11px]">
            <div>Cadets Processed: <strong>{previewResult.totalEligible}</strong></div>
            <div>Sections Allotted: <strong>{previewResult.classesImpacted}</strong></div>
            <div>Average Section Size: <strong>35 Cadets</strong></div>
            <div>Conflicts Detected: <strong>{previewResult.conflicts}</strong></div>
          </div>
        </div>
      )}

      {/* Configured Rule Cards */}
      <div className="space-y-3">
        <h4 className="font-semibold text-xs text-[#231A17] dark:text-[#F8F2E8]">
          Active Allotment Policies
        </h4>

        <div className="p-4 rounded-xl border border-[#E8DDCE] dark:border-[#3D2C28] bg-[#FAF7F2] dark:bg-[#281D1A] flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-xs text-[#761C2C] dark:text-[#D4AF37]">RULE-BSC-01</span>
              <span className="text-[10px] font-semibold bg-[#E6F4EA] text-[#137333] px-2 py-0.5 rounded-full">Active</span>
            </div>
            <p className="text-xs font-medium text-[#231A17] dark:text-[#F8F2E8] mt-1">
              B.Sc. Standard Stream Squadron-Distributed Section Allocation
            </p>
            <p className="text-[11px] text-[#8C7A6B]">
              Even distribution across Classes A-1, A-2 with maximum 35 cadets per section.
            </p>
          </div>
          <div className="text-right text-xs">
            <span className="text-[#8C7A6B] block">Priority:</span>
            <strong className="font-mono">P-1 (High)</strong>
          </div>
        </div>

        <div className="p-4 rounded-xl border border-[#E8DDCE] dark:border-[#3D2C28] bg-[#FAF7F2] dark:bg-[#281D1A] flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-xs text-[#761C2C] dark:text-[#D4AF37]">RULE-BTECH-02</span>
              <span className="text-[10px] font-semibold bg-[#E6F4EA] text-[#137333] px-2 py-0.5 rounded-full">Active</span>
            </div>
            <p className="text-xs font-medium text-[#231A17] dark:text-[#F8F2E8] mt-1">
              B.Tech. Engineering Section Allocation by Technical Branch
            </p>
            <p className="text-[11px] text-[#8C7A6B]">
              Classes B-1 and B-2 mapped with lab practical workstation limits (Max 36).
            </p>
          </div>
          <div className="text-right text-xs">
            <span className="text-[#8C7A6B] block">Priority:</span>
            <strong className="font-mono">P-2 (Medium)</strong>
          </div>
        </div>
      </div>
    </div>
  );
};
