import React from "react";
import { ShieldCheck, Monitor } from "lucide-react";
import { SecuritySession } from "../../types/admin.types";
import { NetworkRuleItem } from "../../services/admin.service";

interface SecuritySessionsViewProps {
  sessions: SecuritySession[];
  networkRules?: NetworkRuleItem[];
  onRevokeSession: (sessionId: string) => void;
}

export const SecuritySessionsView: React.FC<SecuritySessionsViewProps> = ({
  sessions,
  networkRules = [],
  onRevokeSession,
}) => {
  return (
    <div className="space-y-6">
      {/* Network & Session Overview */}
      <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#7A1526]/10 border border-[#7A1526]/20 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5 text-[#7A1526]" />
          </div>
          <div>
            <h2 className="text-base font-serif font-bold text-[#2A1810]">
              Active Sessions &amp; Trusted Network Rules
            </h2>
            <p className="text-xs text-[#7A6451]">
              Live terminal sessions and configured IPv4 CIDR network rules.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
            <span className="w-2 h-2 rounded-full bg-emerald-600" />
            Internal LAN Deployment
          </span>
        </div>
      </div>

      {/* Network Rule Status */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-[#FCF9F5] p-4 rounded-xl border border-[#E8DEC8] space-y-1">
          <div className="text-[10px] font-bold text-[#8C735D] uppercase tracking-wider">Trusted Network Rules</div>
          <div className="text-sm font-mono font-bold text-[#2A1810]">
            {networkRules.length > 0
              ? networkRules.map((r) => r.cidr).join(", ")
              : "No CIDR restrictions configured"}
          </div>
          <div className="text-xs text-[#7A6451]">Managed via /api/v1/admin/network-rules</div>
        </div>
        <div className="bg-[#FCF9F5] p-4 rounded-xl border border-[#E8DEC8] space-y-1">
          <div className="text-[10px] font-bold text-[#8C735D] uppercase tracking-wider">Session Idle Timeout</div>
          <div className="text-sm font-mono font-bold text-[#2A1810]">Configurable (Default 30 min)</div>
          <div className="text-xs text-[#7A6451]">Enforced server-side on session activity</div>
        </div>
        <div className="bg-[#FCF9F5] p-4 rounded-xl border border-[#E8DEC8] space-y-1">
          <div className="text-[10px] font-bold text-[#8C735D] uppercase tracking-wider">Hardware Key / Certificate Key</div>
          <div className="text-sm font-bold text-amber-800">Pending NDA Specification</div>
          <div className="text-xs text-[#7A6451]">Certificate Key mechanism not yet defined by NDA</div>
        </div>
      </div>

      {/* Sessions Table */}
      <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] shadow-sm overflow-hidden">
        <div className="p-4 border-b border-[#E8DEC8] flex items-center justify-between">
          <h3 className="text-xs font-bold text-[#2A1810] uppercase tracking-wider">
            Active Authenticated Sessions ({sessions.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#FAF6EE] text-[#5C4533] font-bold border-b border-[#E8DEC8]">
                <th className="py-2.5 px-4">User Account</th>
                <th className="py-2.5 px-4">Workstation IP</th>
                <th className="py-2.5 px-4">User Agent</th>
                <th className="py-2.5 px-4">Created</th>
                <th className="py-2.5 px-4">Last Seen</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE5D4] text-[#2A1810]">
              {sessions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-[#7A6451]">
                    No active sessions returned by server.
                  </td>
                </tr>
              ) : (
                sessions.map((sess) => (
                  <tr key={sess.id} className="hover:bg-[#F6EFE5] transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-bold text-[#2A1810]">{sess.username}</div>
                      <div className="text-[10px] font-mono text-[#7A6451]">ID: {sess.userId}</div>
                    </td>
                    <td className="py-3 px-4 font-mono font-semibold text-[#7A1526]">
                      {sess.ipAddress}
                    </td>
                    <td className="py-3 px-4 text-[#5C4533]">
                      <div className="flex items-center gap-1.5">
                        <Monitor className="w-3.5 h-3.5 text-[#8C735D]" />
                        <span className="truncate max-w-xs">{sess.userAgent}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-[#7A6451]">{sess.loginTime}</td>
                    <td className="py-3 px-4 text-[#7A6451]">{sess.lastActivity}</td>
                    <td className="py-3 px-4 text-right">
                      {sess.isCurrentSession ? (
                        <span className="text-[11px] text-[#8C735D] italic">Current</span>
                      ) : (
                        <button
                          onClick={() => onRevokeSession(sess.id)}
                          className="px-2.5 py-1 rounded text-[11px] font-bold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 transition-colors"
                        >
                          Revoke Session
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
