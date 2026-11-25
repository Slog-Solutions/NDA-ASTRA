import React, { useState, useEffect } from "react";
import { ShieldCheck, KeyRound, CheckCircle2, AlertCircle, RefreshCw } from "lucide-react";
import { FacultyAccountItem } from "../../types/faculty.types";
import { fetchFacultyAccounts, resetTemporaryPassword } from "../../services/faculty.service";

export const FacultyAccountsView: React.FC = () => {
  const [accounts, setAccounts] = useState<FacultyAccountItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    loadAccounts();
  }, []);

  const loadAccounts = async () => {
    setIsLoading(true);
    try {
      const data = await fetchFacultyAccounts();
      setAccounts(data);
    } catch {
      // fallback
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetPassword = async (user: FacultyAccountItem) => {
    if (
      window.confirm(
        `Generate a one-time temporary password for ${user.displayName} (${user.username})?\nThe temporary password will be displayed once on screen for you to hand over securely.`
      )
    ) {
      try {
        const res = await resetTemporaryPassword(user.userId);
        setFeedback(res.message);
      } catch (err: any) {
        setFeedback(err?.message || "Failed to reset temporary password.");
      }
    }
  };

  return (
    <div className="bg-[#FAF7F2] dark:bg-[#1E1614] rounded-2xl border border-[#E8DDCE] dark:border-[#3D2C28] p-5 shadow-[0_4px_16px_rgba(0,0,0,0.03)]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-[#E8DDCE] dark:border-[#3D2C28] mb-6">
        <div>
          <h2 className="text-base sm:text-lg font-serif font-bold text-[#231A17] dark:text-[#F8F2E8]">
            User Accounts & Security Roles
          </h2>
          <p className="text-xs text-[#7C6E65] dark:text-[#A8988B] mt-0.5">
            Result Admin management for faculty credentials, RBAC security roles and access provisioning.
          </p>
        </div>

        <button
          type="button"
          onClick={loadAccounts}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#D5C6B5] dark:border-[#4B3632] text-xs font-semibold hover:bg-white transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh Accounts</span>
        </button>
      </div>

      {feedback && (
        <div className="mb-4 p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Accounts Table */}
      <div className="overflow-x-auto rounded-xl border border-[#E8DDCE] dark:border-[#3D2C28] bg-white dark:bg-[#251A18]">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#FAF7F2] dark:bg-[#281D1A] border-b border-[#E8DDCE] dark:border-[#3D2C28] text-[11px] font-semibold text-[#7C6E65]">
            <tr>
              <th className="py-3 px-4">Faculty User</th>
              <th className="py-3 px-4">Official Username</th>
              <th className="py-3 px-4">Employee ID</th>
              <th className="py-3 px-4">Assigned Roles</th>
              <th className="py-3 px-4">Last Login</th>
              <th className="py-3 px-4 text-center">Status</th>
              <th className="py-3 px-4 text-center">Security Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFE5D8] dark:divide-[#3D2C28]">
            {accounts.map((acc) => (
              <tr key={acc.id} className="hover:bg-[#FAF6F0] dark:hover:bg-[#251A18]">
                <td className="py-3 px-4 font-semibold text-[#231A17] dark:text-[#F8F2E8]">
                  {acc.displayName}
                </td>
                <td className="py-3 px-4 font-mono text-[#761C2C] dark:text-[#E5C378]">
                  {acc.username}
                </td>
                <td className="py-3 px-4 font-mono text-[#7C6E65]">
                  {acc.employeeId || "–"}
                </td>
                <td className="py-3 px-4">
                  <div className="flex flex-wrap gap-1">
                    {acc.roles.map((r) => (
                      <span
                        key={r}
                        className="px-2 py-0.5 rounded bg-[#FAF7F2] dark:bg-[#1E1614] border border-[#D5C6B5] dark:border-[#4B3632] text-[10px] font-medium"
                      >
                        {r}
                      </span>
                    ))}
                  </div>
                </td>
                <td className="py-3 px-4 text-[11px] text-[#7C6E65]">
                  {acc.lastLoginAt || "Never logged in"}
                </td>
                <td className="py-3 px-4 text-center">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                      acc.status === "ACTIVE"
                        ? "bg-[#E6F4EA] text-[#137333]"
                        : "bg-red-50 text-red-700"
                    }`}
                  >
                    {acc.status}
                  </span>
                </td>
                <td className="py-3 px-4 text-center">
                  <button
                    type="button"
                    onClick={() => handleResetPassword(acc)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FAF7F2] hover:bg-[#F2ECE1] border border-[#D5C6B5] text-[11px] font-semibold text-[#761C2C] cursor-pointer"
                  >
                    <KeyRound className="w-3 h-3" />
                    <span>Reset Password</span>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-4 p-3 rounded-xl bg-[#EFE8DC] dark:bg-[#251A18] border border-[#D5C6B5] dark:border-[#4B3632] text-[11px] text-[#55463D] dark:text-[#D9C4A5] flex items-center justify-between">
        <span>
          • User account creation and security administration is restricted to <strong>Result Admin</strong> under NDA Information Security Policy.
        </span>
        <span className="font-semibold text-[#761C2C] dark:text-[#E5C378]">RBAC Enforced</span>
      </div>
    </div>
  );
};
