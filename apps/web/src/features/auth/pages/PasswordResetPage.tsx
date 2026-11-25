import React, { useState } from "react";
import { KeyRound, ShieldAlert, CheckCircle2, ArrowRight } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { apiRequest } from "../../../lib/api";

export const PasswordResetPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }
    setIsSubmitting(true);
    setError(null);

    try {
      await apiRequest<{ ok: boolean }>("/api/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ token, newPassword }),
      });
      setIsSuccess(true);
    } catch (err: any) {
      setError(
        err?.message ||
          "Password reset link has expired or token is invalid. Please request an administrative reset from your Technical Administrator."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#140D0C] text-[#F5EDE1] flex flex-col justify-between relative overflow-hidden font-sans">
      <div
        className="absolute inset-0 opacity-20 bg-cover bg-center pointer-events-none"
        style={{ backgroundImage: "url('/assets/nda-building-at-sunset.png')" }}
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[#140D0C]/80 via-[#140D0C]/95 to-[#140D0C]" />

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
        <Link
          to="/login"
          className="text-xs text-[#D5C6AF] hover:text-white px-3 py-1.5 rounded-lg border border-[#761C2C]/60 hover:bg-[#761C2C]/30 transition-all"
        >
          Back to Login
        </Link>
      </header>

      <main className="relative z-10 flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="bg-[#241716] border border-[#761C2C]/60 rounded-2xl p-6 sm:p-8 max-w-lg w-full shadow-2xl backdrop-blur-md">
          <div className="flex items-center gap-3 mb-5 border-b border-[#761C2C]/40 pb-4">
            <div className="w-12 h-12 rounded-xl bg-[#7A1526]/40 border border-[#D4AF37]/40 flex items-center justify-center shrink-0">
              <KeyRound className="w-6 h-6 text-[#D4AF37]" />
            </div>
            <div>
              <h2 className="text-lg font-serif font-bold text-[#F7EFE4]">
                Password Reset Verification
              </h2>
              <p className="text-xs text-[#D5C6AF]">
                Complete authorized token-based credential recovery
              </p>
            </div>
          </div>

          {error && (
            <div className="mb-4 bg-red-950/80 border border-red-500/50 rounded-lg p-3 text-xs text-red-200">
              {error}
            </div>
          )}

          {isSuccess ? (
            <div className="py-6 text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-emerald-900/60 border border-emerald-500/60 flex items-center justify-center mx-auto text-emerald-400">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h3 className="text-base font-semibold text-emerald-300">
                Password Successfully Reset
              </h3>
              <p className="text-xs text-[#D5C6AF]">
                Your new security credentials have been registered in the NDA authentication registry.
              </p>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 bg-[#7A1526] hover:bg-[#8C1B2E] text-white px-5 py-2 rounded-lg text-xs font-semibold"
              >
                <span>Proceed to Sign In</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#D5C6AF] mb-1.5">
                  New Secure Password
                </label>
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter 10+ character password"
                  className="w-full bg-[#180E0D] border border-[#52252A] rounded-lg px-3 py-2 text-xs text-[#F5EDE1] focus:ring-1 focus:ring-[#D4AF37] outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#D5C6AF] mb-1.5">
                  Confirm Password
                </label>
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full bg-[#180E0D] border border-[#52252A] rounded-lg px-3 py-2 text-xs text-[#F5EDE1] focus:ring-1 focus:ring-[#D4AF37] outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting || !newPassword}
                className="w-full bg-[#7A1526] hover:bg-[#8C1B2E] text-white py-2.5 rounded-lg text-xs font-semibold tracking-wide border border-[#C5A059]/40 transition-all flex items-center justify-center gap-2"
              >
                {isSubmitting ? "Resetting Credentials..." : "Complete Password Reset"}
              </button>
            </form>
          )}
        </div>
      </main>

      <footer className="relative z-10 py-3 text-center border-t border-[#761C2C]/40 text-xs text-[#8C735D]">
        Developed by SLOG Solutions Pvt. Ltd. • Authorized for NDA Internal LAN Only
      </footer>
    </div>
  );
};
