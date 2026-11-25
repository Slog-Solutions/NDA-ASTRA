import React, { useState } from "react";
import { ShieldAlert, KeyRound, CheckCircle2, AlertTriangle, ArrowRight } from "lucide-react";
import { useAuth } from "../../../context/AuthContext";
import { apiRequest } from "../../../lib/api";
import { useNavigate } from "react-router-dom";

export const ChangePasswordPage: React.FC = () => {
  const { user, logout, refreshMe } = useAuth();
  const navigate = useNavigate();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  // NDA Institutional Password Policy validation (12+ chars required by backend)
  const meetsLength = newPassword.length >= 12;
  const meetsUpper = /[A-Z]/.test(newPassword);
  const meetsLower = /[a-z]/.test(newPassword);
  const meetsNumber = /[0-9]/.test(newPassword);
  const meetsSpecial = /[^A-Za-z0-9]/.test(newPassword);
  const passwordsMatch = newPassword.length > 0 && newPassword === confirmPassword;
  const isFormValid =
    currentPassword.length > 0 &&
    meetsLength &&
    meetsUpper &&
    meetsLower &&
    meetsNumber &&
    meetsSpecial &&
    passwordsMatch;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFormValid) return;
    setError(null);
    setIsSubmitting(true);

    try {
      await apiRequest<{ ok: boolean }>("/api/auth/change-password", {
        method: "POST",
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setIsSuccess(true);
      await refreshMe();
      setTimeout(() => {
        navigate("/dashboard");
      }, 1500);
    } catch (err: any) {
      setError(
        err?.message ||
          "Failed to update password. Ensure current password is correct and complies with NDA security policy."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#140D0C] text-[#F5EDE1] flex flex-col justify-between relative overflow-hidden font-sans">
      {/* Background Accent */}
      <div
        className="absolute inset-0 opacity-20 bg-cover bg-center pointer-events-none"
        style={{ backgroundImage: "url('/assets/nda-building-at-sunset.png')" }}
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[#140D0C]/80 via-[#140D0C]/95 to-[#140D0C]" />

      {/* Header Bar */}
      <header className="relative z-10 px-6 py-4 flex items-center justify-between border-b border-[#761C2C]/50">
        <div className="flex items-center gap-3">
          <img src="/assets/nda-crest.png" alt="NDA Crest" className="h-10 w-auto" />
          <div>
            <h1 className="font-serif font-bold text-base text-[#F7EFE4] tracking-wide">
              National Defence Academy
            </h1>
            <p className="font-serif italic text-xs text-[#D4AF37]">
              Examination & Result Management System
            </p>
          </div>
        </div>
        <button
          onClick={logout}
          className="text-xs text-[#D5C6AF] hover:text-white px-3 py-1.5 rounded-lg border border-[#761C2C]/60 hover:bg-[#761C2C]/30 transition-all"
        >
          Sign Out
        </button>
      </header>

      {/* Main Container */}
      <main className="relative z-10 flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="bg-[#241716] border border-[#761C2C]/60 rounded-2xl p-6 sm:p-8 max-w-lg w-full shadow-2xl backdrop-blur-md">
          {/* Card Header */}
          <div className="flex items-center gap-3 mb-5 border-b border-[#761C2C]/40 pb-4">
            <div className="w-12 h-12 rounded-xl bg-[#7A1526]/40 border border-[#D4AF37]/40 flex items-center justify-center shrink-0">
              <KeyRound className="w-6 h-6 text-[#D4AF37]" />
            </div>
            <div>
              <h2 className="text-lg font-serif font-bold text-[#F7EFE4]">
                Mandatory Security Requirement
              </h2>
              <p className="text-xs text-[#D5C6AF]">
                First-time or administrative credential update for{" "}
                <span className="font-semibold text-[#D4AF37]">{user?.fullName || user?.username}</span>
              </p>
            </div>
          </div>

          {/* Institutional Advisory */}
          <div className="mb-5 bg-[#3B151C]/60 border border-[#761C2C] rounded-xl p-3.5 flex items-start gap-3">
            <ShieldAlert className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
            <p className="text-xs text-[#E8DDD0] leading-relaxed">
              In compliance with NDA cybersecurity bylaws, temporary and expired credentials must be updated before accessing academic databases or entering evaluation records.
            </p>
          </div>

          {error && (
            <div className="mb-4 bg-red-950/80 border border-red-500/50 rounded-lg p-3 text-xs text-red-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {isSuccess ? (
            <div className="py-8 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-emerald-900/60 border border-emerald-500/60 flex items-center justify-center mx-auto text-emerald-400">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h3 className="text-base font-semibold text-emerald-300">
                Credentials Successfully Secured
              </h3>
              <p className="text-xs text-[#D5C6AF]">
                Redirecting to your authorized Academic Command workspace...
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#D5C6AF] mb-1.5">
                  Current / Temporary Password
                </label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter temporary password"
                  className="w-full bg-[#180E0D] border border-[#52252A] rounded-lg px-3 py-2 text-xs text-[#F5EDE1] focus:ring-1 focus:ring-[#D4AF37] focus:border-[#D4AF37] outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#D5C6AF] mb-1.5">
                  New Secure Password
                </label>
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 12 characters with upper, lower, number & symbol"
                  className="w-full bg-[#180E0D] border border-[#52252A] rounded-lg px-3 py-2 text-xs text-[#F5EDE1] focus:ring-1 focus:ring-[#D4AF37] focus:border-[#D4AF37] outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#D5C6AF] mb-1.5">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new secure password"
                  className="w-full bg-[#180E0D] border border-[#52252A] rounded-lg px-3 py-2 text-xs text-[#F5EDE1] focus:ring-1 focus:ring-[#D4AF37] focus:border-[#D4AF37] outline-none"
                />
              </div>

              {/* Password Policy Checklist */}
              <div className="bg-[#180E0D] rounded-lg p-3 border border-[#421C22] text-[11px] space-y-1">
                <p className="font-semibold text-[#D4AF37] mb-1">NDA Password Standard:</p>
                <div className="grid grid-cols-2 gap-1 text-[#BDB0A4]">
                  <span className={meetsLength ? "text-emerald-400 font-semibold" : ""}>
                    • 12+ characters
                  </span>
                  <span className={meetsUpper ? "text-emerald-400 font-semibold" : ""}>
                    • Uppercase letter (A-Z)
                  </span>
                  <span className={meetsLower ? "text-emerald-400 font-semibold" : ""}>
                    • Lowercase letter (a-z)
                  </span>
                  <span className={meetsNumber ? "text-emerald-400 font-semibold" : ""}>
                    • Numeric digit (0-9)
                  </span>
                  <span className={meetsSpecial ? "text-emerald-400 font-semibold" : ""}>
                    • Special character (!@#$)
                  </span>
                  <span className={passwordsMatch ? "text-emerald-400 font-semibold" : ""}>
                    • Passwords match
                  </span>
                </div>
              </div>

              <button
                type="submit"
                disabled={!isFormValid || isSubmitting}
                className="w-full mt-2 bg-gradient-to-r from-[#7A1526] via-[#8C1B2E] to-[#681020] hover:from-[#8C1B2E] hover:to-[#7A1526] text-white py-2.5 rounded-lg text-xs font-semibold tracking-wide border border-[#C5A059]/40 shadow-lg disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition-all"
              >
                {isSubmitting ? (
                  <span>Securing Credentials...</span>
                ) : (
                  <>
                    <span>Confirm & Activate Account</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </main>

      {/* Developer Footer */}
      <footer className="relative z-10 py-3 text-center border-t border-[#761C2C]/40 text-xs text-[#8C735D]">
        Developed by SLOG Solutions Pvt. Ltd. • Authorized for NDA Internal LAN Only
      </footer>
    </div>
  );
};

