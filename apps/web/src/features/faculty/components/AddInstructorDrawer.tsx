import React, { useState } from "react";
import { X, UserPlus, CheckCircle2, AlertCircle } from "lucide-react";
import { DEFAULT_DEPARTMENTS, DEFAULT_DESIGNATIONS, createFacultyMember } from "../services/faculty.service";

interface AddInstructorDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const AddInstructorDrawer: React.FC<AddInstructorDrawerProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [section, setSection] = useState<"A" | "B" | "C" | "D">("A");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Form states
  const [employeeId, setEmployeeId] = useState("");
  const [fullName, setFullName] = useState("");
  const [rank, setRank] = useState("");
  const [department, setDepartment] = useState(DEFAULT_DEPARTMENTS[0]!);
  const [designation, setDesignation] = useState(DEFAULT_DESIGNATIONS[0]!);
  const [role, setRole] = useState<"Instructor" | "HoF" | "Course OIC">("Instructor");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [specialization, setSpecialization] = useState("");
  const [qualifications, setQualifications] = useState("");
  const [createAccount, setCreateAccount] = useState(true);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!employeeId.trim() || !fullName.trim()) {
      setErrorMsg("Employee ID and Full Name are mandatory fields.");
      setSection("A");
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);

    try {
      await createFacultyMember({
        fullName,
        employeeNo: employeeId.trim(),
        rank: rank.trim() || undefined,
        department,
        designation,
        role,
        email: email.trim() || undefined,
        phone: phone.trim() || undefined,
        qualifications: qualifications.trim() || undefined,
        specialization: specialization.trim() || undefined,
      });

      onSuccess();
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to register faculty member.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-2xl bg-[#FAF7F2] dark:bg-[#1E1614] border-l border-[#E8DDCE] dark:border-[#3D2C28] shadow-2xl flex flex-col">
          {/* Header */}
          <div className="p-6 bg-gradient-to-r from-[#50131E] to-[#761C2C] text-white flex items-center justify-between shadow-md">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center">
                <UserPlus className="w-5 h-5 text-[#E5C378]" />
              </div>
              <div>
                <h2 className="text-lg font-serif font-bold tracking-wide">
                  Add Faculty & Instructor
                </h2>
                <p className="text-xs text-[#E0D3C1]">
                  Official institutional registration & academic role assignment
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[#E0D3C1] hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Stepper Navigation */}
          <div className="grid grid-cols-4 border-b border-[#E8DDCE] dark:border-[#3D2C28] bg-white dark:bg-[#251A18] text-xs font-semibold select-none">
            {[
              { id: "A", label: "A. Identity" },
              { id: "B", label: "B. Academic Mappings" },
              { id: "C", label: "C. User Account" },
              { id: "D", label: "D. Review & Save" },
            ].map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setSection(st.id as any)}
                className={`py-3 px-2 text-center transition-colors border-b-2 cursor-pointer ${
                  section === st.id
                    ? "border-[#761C2C] text-[#761C2C] dark:text-[#E5C378] bg-[#FAF7F2] dark:bg-[#1E1614]"
                    : "border-transparent text-[#7C6E65] hover:text-[#231A17]"
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>

          {/* Scrollable Form Content */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {errorMsg && (
              <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* SECTION A: Identity */}
            {section === "A" && (
              <div className="space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#761C2C] dark:text-[#E5C378]">
                  Faculty Identity & Service Details
                </h3>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                      Official Faculty ID *
                    </label>
                    <input
                      type="text"
                      value={employeeId}
                      onChange={(e) => setEmployeeId(e.target.value.toUpperCase())}
                      placeholder="e.g. FAC0111"
                      className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-[#251A18] border border-[#D5C6B5] dark:border-[#4B3632] focus:ring-1 focus:ring-[#761C2C] font-mono"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                      Military Rank (if applicable)
                    </label>
                    <input
                      type="text"
                      value={rank}
                      onChange={(e) => setRank(e.target.value)}
                      placeholder="e.g. Colonel / Group Captain / None"
                      className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-[#251A18] border border-[#D5C6B5] dark:border-[#4B3632] focus:ring-1 focus:ring-[#761C2C]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Col. Arvind Sharma / Dr. Neha Kulkarni"
                    className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-[#251A18] border border-[#D5C6B5] dark:border-[#4B3632] focus:ring-1 focus:ring-[#761C2C]"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                      Department *
                    </label>
                    <select
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-[#251A18] border border-[#D5C6B5] dark:border-[#4B3632] focus:ring-1 focus:ring-[#761C2C]"
                    >
                      {DEFAULT_DEPARTMENTS.map((dept) => (
                        <option key={dept} value={dept}>
                          {dept}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                      Designation *
                    </label>
                    <select
                      value={designation}
                      onChange={(e) => setDesignation(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-[#251A18] border border-[#D5C6B5] dark:border-[#4B3632] focus:ring-1 focus:ring-[#761C2C]"
                    >
                      {DEFAULT_DESIGNATIONS.map((desig) => (
                        <option key={desig} value={desig}>
                          {desig}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                      Academic Role *
                    </label>
                    <select
                      value={role}
                      onChange={(e) => setRole(e.target.value as any)}
                      className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-[#251A18] border border-[#D5C6B5] dark:border-[#4B3632] focus:ring-1 focus:ring-[#761C2C]"
                    >
                      <option value="Instructor">Instructor</option>
                      <option value="HoF">Head of Faculty (HoF)</option>
                      <option value="Course OIC">Course Officer-in-Charge (OIC)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                      Official Email
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="username@nda.nic.in"
                      className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-[#251A18] border border-[#D5C6B5] dark:border-[#4B3632] focus:ring-1 focus:ring-[#761C2C]"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* SECTION B: Academic Association */}
            {section === "B" && (
              <div className="space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#761C2C] dark:text-[#E5C378]">
                  Academic Association & Specialization
                </h3>

                <div>
                  <label className="block text-xs font-semibold text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                    Academic Qualifications & Accreditations
                  </label>
                  <input
                    type="text"
                    value={qualifications}
                    onChange={(e) => setQualifications(e.target.value)}
                    placeholder="e.g. M.Sc. (Applied Mathematics), Ph.D., Psc"
                    className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-[#251A18] border border-[#D5C6B5] dark:border-[#4B3632] focus:ring-1 focus:ring-[#761C2C]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                    Specialization & Research Areas
                  </label>
                  <textarea
                    rows={3}
                    value={specialization}
                    onChange={(e) => setSpecialization(e.target.value)}
                    placeholder="Outline key academic research, domain expertise, military applications..."
                    className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-[#251A18] border border-[#D5C6B5] dark:border-[#4B3632] focus:ring-1 focus:ring-[#761C2C]"
                  />
                </div>

                <div className="p-3.5 rounded-xl bg-[#EFE8DC] dark:bg-[#2A1D1A] border border-[#D5C6B5] dark:border-[#4B3632] text-xs text-[#55463D] dark:text-[#D9C4A5]">
                  <p className="font-semibold text-[#761C2C] dark:text-[#E5C378] mb-1">
                    Subject & Class Allocation Policy
                  </p>
                  <p>
                    Registering an instructor creates the eligible faculty master. Specific subject
                    and class groups can be allotted through the <strong>Subject Assignments</strong> and{" "}
                    <strong>Class Assignments</strong> tabs by authorized HoF or Course OIC.
                  </p>
                </div>
              </div>
            )}

            {/* SECTION C: Account Association */}
            {section === "C" && (
              <div className="space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#761C2C] dark:text-[#E5C378]">
                  Institutional Account Association
                </h3>

                <div className="p-4 rounded-xl bg-white dark:bg-[#251A18] border border-[#D5C6B5] dark:border-[#4B3632] space-y-3">
                  <label className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={createAccount}
                      onChange={(e) => setCreateAccount(e.target.checked)}
                      className="rounded border-[#C8B8A6] text-[#761C2C] focus:ring-[#761C2C] w-4 h-4"
                    />
                    <div>
                      <span className="text-xs font-bold text-[#231A17] dark:text-[#F8F2E8] block">
                        Provision Institutional Login Account
                      </span>
                      <span className="text-[11px] text-[#7C6E65]">
                        Generates secure credentials with Result Admin authorization.
                      </span>
                    </div>
                  </label>

                  {createAccount && (
                    <div className="pt-3 border-t border-[#EFE5D8] dark:border-[#3D2C28] space-y-2 text-xs">
                      <p className="text-[#55463D] dark:text-[#D9C4A5]">
                        • Assigned System Role: <strong>Faculty & Instructor</strong>
                      </p>
                      <p className="text-[#55463D] dark:text-[#D9C4A5]">
                        • Password Policy: Temporary password issued; mandatory change on first sign-in.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* SECTION D: Review & Save */}
            {section === "D" && (
              <div className="space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#761C2C] dark:text-[#E5C378]">
                  Verification & Registration Summary
                </h3>

                <div className="bg-white dark:bg-[#251A18] rounded-xl border border-[#D5C6B5] dark:border-[#4B3632] p-4 divide-y divide-[#EFE5D8] dark:divide-[#3D2C28] text-xs">
                  <div className="py-2 flex justify-between">
                    <span className="text-[#7C6E65]">Faculty ID:</span>
                    <strong className="font-mono text-[#231A17] dark:text-[#F8F2E8]">{employeeId || "–"}</strong>
                  </div>
                  <div className="py-2 flex justify-between">
                    <span className="text-[#7C6E65]">Full Name:</span>
                    <strong className="text-[#231A17] dark:text-[#F8F2E8]">{fullName || "–"}</strong>
                  </div>
                  <div className="py-2 flex justify-between">
                    <span className="text-[#7C6E65]">Department:</span>
                    <strong className="text-[#231A17] dark:text-[#F8F2E8]">{department}</strong>
                  </div>
                  <div className="py-2 flex justify-between">
                    <span className="text-[#7C6E65]">Designation:</span>
                    <strong className="text-[#231A17] dark:text-[#F8F2E8]">{designation}</strong>
                  </div>
                  <div className="py-2 flex justify-between">
                    <span className="text-[#7C6E65]">Academic Role:</span>
                    <strong className="text-[#761C2C] dark:text-[#E5C378]">{role}</strong>
                  </div>
                  <div className="py-2 flex justify-between">
                    <span className="text-[#7C6E65]">Account Provisioning:</span>
                    <strong className="text-[#137333]">{createAccount ? "Yes (Active)" : "No"}</strong>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Footer Controls */}
          <div className="p-4 sm:p-5 bg-white dark:bg-[#251A18] border-t border-[#E8DDCE] dark:border-[#3D2C28] flex items-center justify-between">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-[#D5C6B5] dark:border-[#4B3632] text-xs font-semibold text-[#55463D] dark:text-[#D9C4A5] hover:bg-[#F0E6D8] transition-colors cursor-pointer"
            >
              Cancel
            </button>

            <div className="flex items-center gap-2">
              {section !== "D" ? (
                <button
                  type="button"
                  onClick={() => {
                    const nextMap: Record<string, "A" | "B" | "C" | "D"> = {
                      A: "B",
                      B: "C",
                      C: "D",
                      D: "D",
                    };
                    setSection(nextMap[section] || "D");
                  }}
                  className="px-4 py-2 rounded-xl bg-[#761C2C] hover:bg-[#8A2134] text-white text-xs font-semibold shadow-md transition-colors cursor-pointer"
                >
                  Continue →
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleSubmit}
                  className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#761C2C] hover:bg-[#8A2134] text-white text-xs font-semibold shadow-md transition-colors cursor-pointer disabled:opacity-50"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isSubmitting ? "Registering..." : "Confirm & Save Faculty"}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
