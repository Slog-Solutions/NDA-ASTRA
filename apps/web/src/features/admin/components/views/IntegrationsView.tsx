import React from "react";
import { Network, Server, AlertCircle, CheckCircle2 } from "lucide-react";
import { SystemIntegration } from "../../types/admin.types";

interface IntegrationsViewProps {
  integrations: SystemIntegration[];
}

export const IntegrationsView: React.FC<IntegrationsViewProps> = ({ integrations }) => {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#7A1526]/10 border border-[#7A1526]/20 flex items-center justify-center">
            <Network className="w-5 h-5 text-[#7A1526]" />
          </div>
          <div>
            <h2 className="text-base font-serif font-bold text-[#2A1810]">
              Integration Adapters
            </h2>
            <p className="text-xs text-[#7A6451]">
              Status of external integration adapters reported by /api/v1/admin/integrations.
            </p>
          </div>
        </div>
      </div>

      {/* Integration Cards */}
      {integrations.length === 0 ? (
        <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] p-8 text-center text-xs text-[#7A6451]">
          No integration adapters configured or visible to your current role.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {integrations.map((int) => {
            const isOnline = int.status === "ONLINE";

            return (
              <div
                key={int.id}
                className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] p-5 shadow-sm flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="w-9 h-9 rounded-lg bg-[#FAF6EE] border border-[#E8DEC8] flex items-center justify-center text-[#7A1526]">
                      <Server className="w-5 h-5" />
                    </div>
                    <div>
                      {isOnline ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                          <CheckCircle2 className="w-3 h-3" /> Production Ready
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                          <AlertCircle className="w-3 h-3" /> Non-Production / Pending
                        </span>
                      )}
                    </div>
                  </div>

                  <div>
                    <h3 className="font-serif font-bold text-sm text-[#2A1810] leading-snug">
                      {int.name}
                    </h3>
                    <div className="font-mono text-[10px] text-[#7A1526] font-bold mt-0.5">
                      {int.code}
                    </div>
                  </div>

                  <p className="text-xs text-[#5C4533] leading-relaxed">
                    {int.description}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#E8DEC8] space-y-2 text-[11px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#8C735D]">Status:</span>
                    <span className="font-mono text-[#2A1810] font-semibold truncate" title={int.endpoint}>
                      {int.endpoint}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
