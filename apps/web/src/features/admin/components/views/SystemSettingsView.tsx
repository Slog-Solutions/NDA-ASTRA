import React from "react";
import { Sliders, Building2, BookOpen, Cpu } from "lucide-react";

interface SystemSettingsViewProps {
  systemInfo?: {
    settings: Record<string, unknown>;
    status: any;
  };
}

export const SystemSettingsView: React.FC<SystemSettingsViewProps> = ({ systemInfo }) => {
  const settingsEntries = Object.entries(systemInfo?.settings ?? {});
  const status = systemInfo?.status;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#7A1526]/10 border border-[#7A1526]/20 flex items-center justify-center">
            <Sliders className="w-5 h-5 text-[#7A1526]" />
          </div>
          <div>
            <h2 className="text-base font-serif font-bold text-[#2A1810]">
              System Parameters &amp; Runtime Status
            </h2>
            <p className="text-xs text-[#7A6451]">
              Live configuration settings and system diagnostics from /api/v1/admin/settings and /system/status.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Academy Identity Card */}
        <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2 border-b border-[#E8DEC8] pb-3">
            <Building2 className="w-5 h-5 text-[#7A1526]" />
            <h3 className="font-serif font-bold text-sm text-[#2A1810]">
              Institution Metadata
            </h3>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <span className="text-[#8C735D] block text-[10px] uppercase font-bold">Institution Name</span>
              <span className="font-bold text-[#2A1810] text-sm">National Defence Academy</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="text-[#8C735D] block text-[10px] uppercase font-bold">Location</span>
                <span className="text-[#2A1810] font-semibold">Khadakwasla, Pune</span>
              </div>
              <div>
                <span className="text-[#8C735D] block text-[10px] uppercase font-bold">Academy Motto</span>
                <span className="text-[#7A1526] font-bold">सेवा परमो धर्मः (Service Before Self)</span>
              </div>
            </div>
            <div>
              <span className="text-[#8C735D] block text-[10px] uppercase font-bold">Developed By</span>
              <span className="text-[#2A1810] font-bold">Developed by SLOG Solutions Pvt. Ltd.</span>
            </div>
          </div>
        </div>

        {/* Live System Settings */}
        <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2 border-b border-[#E8DEC8] pb-3">
            <BookOpen className="w-5 h-5 text-[#7A1526]" />
            <h3 className="font-serif font-bold text-sm text-[#2A1810]">
              Configured System Settings
            </h3>
          </div>

          {settingsEntries.length === 0 ? (
            <p className="text-xs text-[#7A6451]">No system settings loaded.</p>
          ) : (
            <div className="space-y-2 max-h-48 overflow-y-auto text-xs">
              {settingsEntries.map(([key, val]) => (
                <div key={key} className="flex items-center justify-between gap-2 border-b border-[#EFE5D4] pb-1.5">
                  <span className="font-mono text-[#5C4533]">{key}</span>
                  <span className="font-mono font-bold text-[#2A1810]">{String(val)}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Runtime Status */}
        <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] p-5 shadow-sm space-y-4 md:col-span-2">
          <div className="flex items-center gap-2 border-b border-[#E8DEC8] pb-3">
            <Cpu className="w-5 h-5 text-[#7A1526]" />
            <h3 className="font-serif font-bold text-sm text-[#2A1810]">
              Runtime Diagnostics
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div className="p-3 bg-white rounded-lg border border-[#E8DEC8]">
              <span className="text-[10px] font-bold text-[#8C735D] uppercase block">Database Status</span>
              <span className="font-bold text-[#2A1810]">
                {status?.database ?? status?.ok ? "Connected" : "Unknown"}
              </span>
            </div>
            <div className="p-3 bg-white rounded-lg border border-[#E8DEC8]">
              <span className="text-[10px] font-bold text-[#8C735D] uppercase block">Network Boundary</span>
              <span className="font-bold text-emerald-800">Internal LAN Only</span>
            </div>
            <div className="p-3 bg-white rounded-lg border border-[#E8DEC8]">
              <span className="text-[10px] font-bold text-[#8C735D] uppercase block">Public Internet Access</span>
              <span className="font-bold text-red-700">Disabled</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
