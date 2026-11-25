import React from "react";
import { Network, Server, KeyRound, Cpu, AlertCircle, CheckCircle2, Clock, ShieldAlert } from "lucide-react";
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
              Subsystem Gateways & Institutional Integrations
            </h2>
            <p className="text-xs text-[#7A6451]">
              Controlled interfaces connecting NDA ERMS to JNU Degree Registry, Biometric Terminals, and Hardware HSM.
            </p>
          </div>
        </div>
      </div>

      {/* Integration Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {integrations.map((int) => {
          const isOnline = int.status === "ONLINE";
          const isStandby = int.status === "STANDBY";
          const isReqConfig = int.status === "CONFIGURATION_REQUIRED";

          return (
            <div
              key={int.id}
              className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] p-5 shadow-sm flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="w-9 h-9 rounded-lg bg-[#FAF6EE] border border-[#E8DEC8] flex items-center justify-center text-[#7A1526]">
                    {int.code.includes("HSM") ? (
                      <KeyRound className="w-5 h-5" />
                    ) : int.code.includes("BIO") ? (
                      <Cpu className="w-5 h-5" />
                    ) : (
                      <Server className="w-5 h-5" />
                    )}
                  </div>
                  <div>
                    {isOnline && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                        <CheckCircle2 className="w-3 h-3" /> Online
                      </span>
                    )}
                    {isStandby && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800">
                        <Clock className="w-3 h-3" /> Standby
                      </span>
                    )}
                    {isReqConfig && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                        <AlertCircle className="w-3 h-3" /> Configuration Required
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

                {/* Explicit Non-Simulation Note for HSM */}
                {int.code.includes("HSM") && (
                  <div className="bg-amber-50/80 rounded-lg border border-amber-200 p-2.5 flex items-start gap-2">
                    <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <div className="text-[11px] text-amber-900 leading-tight">
                      <strong>Policy Notice:</strong> PKI certificate signing remains strictly unsimulated until physical HSM appliance installation is commissioned by HQ NDA.
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-[#E8DEC8] space-y-2 text-[11px]">
                <div className="flex items-center justify-between">
                  <span className="text-[#8C735D]">Endpoint:</span>
                  <span className="font-mono text-[#2A1810] font-semibold truncate max-w-[170px]" title={int.endpoint}>
                    {int.endpoint}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#8C735D]">Last Handshake:</span>
                  <span className="text-[#5C4533] font-medium">{int.lastSync}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
