import React, { useState, useEffect } from "react";
import { X, Check, AlertCircle } from "lucide-react";
import { FacultyMember } from "../types/faculty.types";
import { DEFAULT_DEPARTMENTS, DEFAULT_DESIGNATIONS, updateFacultyMember } from "../services/faculty.service";
import { errorMessage } from "../../../lib/api";

interface EditInstructorDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  faculty: FacultyMember | null;
  onSuccess: () => void;
}

export const EditInstructorDrawer: React.FC<EditInstructorDrawerProps> = ({
  isOpen,
  onClose,
  faculty,
  onSuccess,
}) => {
  const [designation, setDesignation] = useState("");
  const [department, setDepartment] = useState("");
  const [status, setStatus] = useState<"Active" | "Inactive" | "On Leave">("Active");
  const [role, setRole] = useState<"Instructor" | "HoF" | "Course OIC">("Instructor");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (faculty) {
      setDesignation(faculty.designation);
      setDepartment(faculty.department);
      setStatus(faculty.status);
      setRole(faculty.role);
      setEmail(faculty.email || "");
      setPhone(faculty.phone || "");
    }
  }, [faculty]);

  if (!isOpen || !faculty) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      await updateFacultyMember(faculty.id, {
        designation: designation || undefined,
        department: department || undefined,
        email: email || undefined,
        phone: phone || undefined,
        active: status === "Active",
      });
      onSuccess();
      onClose();
    } catch (err) {
      setErrorMsg(errorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-xs" onClick={onClose} />
      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-lg bg-[#FAF7F2] dark:bg-[#1E1614] border-l border-[#E8DDCE] dark:border-[#3D2C28] shadow-2xl flex flex-col">
          {/* Header */}
          <div className="p-5 bg-gradient-to-r from-[#50131E] to-[#761C2C] text-white flex items-center justify-between shadow-md">
            <div>
              <h2 className="text-base font-serif font-bold tracking-wide">
                Edit Faculty Details
              </h2>
              <p className="text-xs text-[#E0D3C1] mt-0.5">
                {faculty.fullName} ({faculty.employeeId})
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[#E0D3C1] hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Form */}
          <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
            {errorMsg && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}
            <div>
              <label className="block font-semibold text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                Department
              </label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#251A18] border border-[#D5C6B5] dark:border-[#4B3632]"
              >
                {DEFAULT_DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                Designation
              </label>
              <select
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#251A18] border border-[#D5C6B5] dark:border-[#4B3632]"
              >
                {DEFAULT_DESIGNATIONS.map((desig) => (
                  <option key={desig} value={desig}>
                    {desig}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                Academic Role
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as any)}
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#251A18] border border-[#D5C6B5] dark:border-[#4B3632]"
              >
                <option value="Instructor">Instructor</option>
                <option value="HoF">Head of Faculty (HoF)</option>
                <option value="Course OIC">Course Officer-in-Charge (OIC)</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as any)}
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#251A18] border border-[#D5C6B5] dark:border-[#4B3632]"
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
                <option value="On Leave">On Leave</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#251A18] border border-[#D5C6B5] dark:border-[#4B3632]"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#4A3B32] dark:text-[#D9C4A5] mb-1">
                Phone
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#251A18] border border-[#D5C6B5] dark:border-[#4B3632]"
              />
            </div>

            <div className="pt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-[#D5C6B5] dark:border-[#4B3632] hover:bg-[#F0E6D8]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#761C2C] hover:bg-[#8A2134] text-white font-semibold"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{isSubmitting ? "Saving..." : "Update Details"}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
