import React from "react";
import { ShieldCheck, Monitor, Clock, Globe, AlertOctagon, RefreshCw } from "lucide-react";
import { SecuritySession } from "../../types/admin.types";

interface SecuritySessionsViewProps {
  sessions: SecuritySession[];
  onRevokeSession: (sessionId: string) => void;
}

export const SecuritySessionsView: React.FC<SecuritySessionsViewProps> = ({
  sessions,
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
              Active Sessions & Trusted Network Security
            </h2>
            <p className="text-xs text-[#7A6451]">
              Live terminal sessions, authenticated workstation endpoints, and LAN boundary access enforcement.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
            <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse" />
            Air-Gapped LAN Enforced
          </span>
        </div>
      </div>

      {/* Network Rule Status */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-[#FCF9F5] p-4 rounded-xl border border-[#E8DEC8] space-y-1">
          <div className="text-[10px] font-bold text-[#8C735D] uppercase tracking-wider">Authorized Subnet</div>
          <div className="text-sm font-mono font-bold text-[#2A1810]">192.168.10.0/24 (Academic Wing)</div>
          <div className="text-xs text-[#7A6451]">Hardware MAC binding active for Result Admin terminals</div>
        </div>
        <div className="bg-[#FCF9F5] p-4 rounded-xl border border-[#E8DEC8] space-y-1">
          <div className="text-[10px] font-bold text-[#8C735D] uppercase tracking-wider">Session Idle Timeout</div>
          <div className="text-sm font-mono font-bold text-[#2A1810]">15 Minutes Inactivity</div>
          <div className="text-xs text-[#7A6451]">Compliant with NDA Cyber Directive 14-B</div>
        </div>
        <div className="bg-[#FCF9F5] p-4 rounded-xl border border-[#E8DEC8] space-y-1">
          <div className="text-[10px] font-bold text-[#8C735D] uppercase tracking-wider">MFA / Smart Card Protocol</div>
          <div className="text-sm font-bold text-amber-800">PKI Token Required for Approvals</div>
          <div className="text-xs text-[#7A6451]">Hardware key prompt on moderation & publication</div>
        </div>
      </div>

      {/* Sessions Table */}
      <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] shadow-sm overflow-hidden">
        <div className="p-4 border-b border-[#E8DEC8] flex items-center justify-between">
          <h3 className="text-xs font-bold text-[#2A1810] uppercase tracking-wider">
            Active Authenticated Sessions ({sessions.length})
          </h3>
          <span className="text-[11px] text-[#7A6451]">
            Real-time terminal tracking via WebSocket heartbeat
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#FAF6EE] text-[#5C4533] font-bold border-b border-[#E8DEC8]">
                <th className="py-2.5 px-4">User Account</th>
                <th className="py-2.5 px-4">Workstation IP</th>
                <th className="py-2.5 px-4">Browser & Operating System</th>
                <th className="py-2.5 px-4">Login Time</th>
                <th className="py-2.5 px-4">Last Activity</th>
                <th className="py-2.5 px-4 text-center">Status</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE5D4] text-[#2A1810]">
              {sessions.map((sess) => (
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
                      <span>{sess.userAgent}</span>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-[#7A6451]">{sess.loginTime}</td>
                  <td className="py-3 px-4 text-[#7A6451]">{sess.lastActivity}</td>
                  <td className="py-3 px-4 text-center">
                    {sess.isCurrentSession ? (
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                        Current Session
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800">
                        Remote Active
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right">
                    {sess.isCurrentSession ? (
                      <span className="text-[11px] text-[#8C735D] italic">Current</span>
                    ) : (
                      <button
                        onClick={() => onRevokeSession(sess.id)}
                        className="px-2.5 py-1 rounded text-[11px] font-bold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 transition-colors"
                      >
                        Terminate Session
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
