import React, { useState } from "react";
import { Shield, Check, X, AlertTriangle, Info, Lock } from "lucide-react";
import { ROLE_CODES, ROLE_LABELS, DEFAULT_ROLE_PERMISSIONS, PERMISSIONS, Permission } from "@nda/permissions";

export const RolesPermissionsView: React.FC = () => {
  const [selectedRole, setSelectedRole] = useState<(typeof ROLE_CODES)[number]>("RESULT_ADMIN");

  // Group permissions by category
  const categories = [
    { name: "Cadet Registry", prefix: "cadet." },
    { name: "Academic Master & Subjects", prefix: ["academic.", "subject.", "class."] },
    { name: "Faculty Management", prefix: "faculty." },
    { name: "Examinations", prefix: "examination." },
    { name: "Marks & Assessments", prefix: "marks." },
    { name: "Grading & Results", prefix: ["grading.", "results."] },
    { name: "Reports & Documents", prefix: ["reports.", "documents."] },
    { name: "Administration & Security", prefix: ["users.", "roles.", "sessions.", "audit.", "backups.", "settings.", "integrations.", "network.", "system."] },
  ];

  const rolePermissions = new Set(DEFAULT_ROLE_PERMISSIONS[selectedRole] || []);

  const hasPermission = (perm: string) => rolePermissions.has(perm as Permission);

  return (
    <div className="space-y-6">
      {/* Header Info */}
      <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#7A1526]/10 border border-[#7A1526]/20 flex items-center justify-center">
            <Shield className="w-5 h-5 text-[#7A1526]" />
          </div>
          <div>
            <h2 className="text-base font-serif font-bold text-[#2A1810]">
              Role-Based Access Control & Permission Matrix
            </h2>
            <p className="text-xs text-[#7A6451]">
              Strict Separation of Duties enforced under NDA Academic Regulations & Cyber Security Directives.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-[#5C4533]">Inspect Role:</span>
          <select
            value={selectedRole}
            onChange={(e) => setSelectedRole(e.target.value as any)}
            className="bg-white border border-[#D5C6AF] rounded-lg px-3 py-1.5 text-xs text-[#2A1810] font-semibold focus:ring-1 focus:ring-[#7A1526]"
          >
            {ROLE_CODES.map((code) => (
              <option key={code} value={code}>
                {ROLE_LABELS[code]} ({code})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Separation of Duties Banner */}
      <div className="bg-[#FFFDF7] rounded-xl border-l-4 border-l-[#C5A059] border-[#E8DEC8] p-4 flex items-start gap-3 shadow-sm">
        <Info className="w-5 h-5 text-[#C5A059] shrink-0 mt-0.5" />
        <div className="text-xs text-[#5C4533] space-y-1">
          <div className="font-bold text-[#2A1810]">
            Institutional Principle: Complete Separation of Administrative & Academic Powers
          </div>
          <p>
            Technical Administrators (<span className="font-mono font-bold text-[#7A1526]">TECH_ADMIN</span>) possess zero authority to enter, modify, review, or publish cadet marks and grade tabulation records. Academic compilation is restricted strictly to designated Examination and Result Authorities under authenticated military authorization.
          </p>
        </div>
      </div>

      {/* Role Summary Card */}
      <div className="bg-[#FCF9F5] rounded-xl border border-[#E8DEC8] p-4">
        <div className="flex items-center justify-between pb-3 mb-3 border-b border-[#E8DEC8]">
          <div>
            <span className="text-[10px] font-bold text-[#8C735D] uppercase tracking-wider">Active Role Profile</span>
            <h3 className="text-sm font-serif font-bold text-[#7A1526]">
              {ROLE_LABELS[selectedRole]} ({selectedRole})
            </h3>
          </div>
          <div className="text-right">
            <span className="text-xs font-bold text-[#2A1810]">
              {rolePermissions.size} of {Object.keys(PERMISSIONS).length}
            </span>
            <span className="text-[11px] text-[#7A6451] ml-1">permissions granted</span>
          </div>
        </div>

        {/* Matrix Categories */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {categories.map((cat) => {
            const catPerms = Object.entries(PERMISSIONS).filter(([k]) => {
              if (Array.isArray(cat.prefix)) {
                return cat.prefix.some((pfx) => k.startsWith(pfx));
              }
              return k.startsWith(cat.prefix);
            });

            return (
              <div key={cat.name} className="bg-white rounded-lg border border-[#E8DEC8] p-3 space-y-2">
                <div className="font-bold text-xs text-[#2A1810] border-b border-[#F0E6D8] pb-1 flex items-center justify-between">
                  <span>{cat.name}</span>
                  <span className="text-[10px] text-[#8C735D]">
                    {catPerms.filter(([k]) => hasPermission(k)).length} / {catPerms.length}
                  </span>
                </div>
                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                  {catPerms.map(([permKey, permDesc]) => {
                    const granted = hasPermission(permKey);
                    return (
                      <div
                        key={permKey}
                        className={`flex items-start justify-between gap-2 p-1.5 rounded text-[11px] transition-colors ${
                          granted ? "bg-emerald-50/60 border border-emerald-200" : "bg-neutral-50 border border-neutral-200 opacity-60"
                        }`}
                      >
                        <div className="space-y-0.5">
                          <div className="font-mono text-[10px] font-bold text-[#2A1810]">
                            {permKey}
                          </div>
                          <div className="text-[10px] text-[#7A6451] leading-tight">
                            {permDesc}
                          </div>
                        </div>
                        <div className="shrink-0 mt-0.5">
                          {granted ? (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-100 text-emerald-800">
                              <Check className="w-2.5 h-2.5" /> Granted
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold bg-neutral-100 text-neutral-500">
                              <X className="w-2.5 h-2.5" /> Denied
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
