import React, { useState } from "react";
import { Users, Search, Plus, Shield, CheckCircle2, Lock, KeyRound } from "lucide-react";
import { AdminUser } from "../../types/admin.types";

interface UserManagementViewProps {
  users: AdminUser[];
}

export const UserManagementView: React.FC<UserManagementViewProps> = ({ users }) => {
  const [searchTerm, setSearchTerm] = useState("");

  const filtered = users.filter(
    (u) =>
      u.fullName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.username.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.roles.some((r) => r.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  return (
    <div className="space-y-6">
      <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#7A1526]/10 border border-[#7A1526]/20 flex items-center justify-center">
            <Users className="w-5 h-5 text-[#7A1526]" />
          </div>
          <div>
            <h2 className="text-base font-serif font-bold text-[#2A1810]">
              User Account Provisioning & Identity Directory
            </h2>
            <p className="text-xs text-[#7A6451]">
              Manage authenticated officer accounts, faculty logins, service credentials, and role assignments.
            </p>
          </div>
        </div>

        <div className="relative w-full sm:w-64">
          <input
            type="text"
            placeholder="Search accounts..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-white border border-[#D5C6AF] rounded-lg pl-3 pr-8 py-1.5 text-xs text-[#2A1810] focus:ring-1 focus:ring-[#7A1526]"
          />
          <Search className="w-3.5 h-3.5 text-[#8C735D] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>
      </div>

      <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#FAF6EE] text-[#5C4533] font-bold border-b border-[#E8DEC8]">
                <th className="py-2.5 px-4">Official Name & User ID</th>
                <th className="py-2.5 px-4">Service Details</th>
                <th className="py-2.5 px-4">Assigned Roles</th>
                <th className="py-2.5 px-4">Official Email</th>
                <th className="py-2.5 px-4 text-center">Status</th>
                <th className="py-2.5 px-4 text-center">Last Active</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE5D4] text-[#2A1810]">
              {filtered.map((u) => (
                <tr key={u.id} className="hover:bg-[#F6EFE5] transition-colors">
                  <td className="py-3 px-4">
                    <div className="font-semibold text-[#2A1810]">{u.fullName}</div>
                    <div className="text-[11px] font-mono text-[#7A1526]">{u.username}</div>
                  </td>
                  <td className="py-3 px-4 text-[#5C4533]">
                    {u.isServiceOfficer ? (
                      <span>{u.serviceRank} • {u.serviceBranch}</span>
                    ) : (
                      <span className="text-[#8C735D]">Civilian Academic Staff</span>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-1 flex-wrap">
                      {u.roles.map((r) => (
                        <span key={r} className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#FAF6EE] border border-[#D5C6AF] text-[#7A1526]">
                          {r}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono text-[#5C4533]">{u.email}</td>
                  <td className="py-3 px-4 text-center">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800">
                      {u.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-center text-[#7A6451] text-[11px]">
                    {u.lastLogin || "Never"}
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
