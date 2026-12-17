import React, { useState } from "react";
import { User, Lock, Eye, EyeOff, Loader2, AlertCircle, Sparkles } from "lucide-react";
import { useAuth } from "../../../context/AuthContext";
import { useNavigate } from "react-router-dom";
import { ApiException } from "../../../lib/api";
import { AcademyCardMotif } from "./AcademyCardMotif";
import { SecureAccessBadge } from "./SecureAccessBadge";

const DEMO_ACCOUNTS = [
  { label: "Result Admin", username: "admin", password: "Admin@123" },
  { label: "Exam Admin", username: "examadmin", password: "Admin@123" },
  { label: "Instructor 1", username: "instructor1", password: "Admin@123" },
  { label: "Principal", username: "principal", password: "Admin@123" },
  { label: "DCCI", username: "dcci", password: "Admin@123" },
  { label: "Tech Admin", username: "techadmin", password: "Admin@123" },
] as const;

interface LoginFormProps {
  onOpenAssistance: () => void;
}

export const LoginForm: React.FC<LoginFormProps> = ({ onOpenAssistance }) => {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [selectedDemoIdx, setSelectedDemoIdx] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleUseDemoCredentials = () => {
    const account = DEMO_ACCOUNTS[selectedDemoIdx] ?? DEMO_ACCOUNTS[0];
    setUsername(account.username);
    setPassword(account.password);
    setErrorMessage(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setErrorMessage("Please enter both username and password");
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);

    try {
      const { landingRoute } = await login(username.trim(), password);
      // Seamless redirect into authenticated dashboard
      navigate(landingRoute, { replace: true });
    } catch (err: unknown) {
      if (err instanceof ApiException) {
        if (err.code === "ACCOUNT_LOCKED") {
          setErrorMessage(err.message);
        } else if (err.code === "NETWORK_DENIED") {
          setErrorMessage("Sign-in is not permitted from this network location.");
        } else if (err.code === "RATE_LIMITED") {
          setErrorMessage("Too many requests. Please wait a moment before trying again.");
        } else {
          setErrorMessage(err.message || "Invalid username or password");
        }
      } else {
        setErrorMessage("Unable to connect to authentication service. Please verify your connection.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="w-full min-w-0" noValidate>
      {/* Decorative Gold Academy Motif at top of Card */}
      <AcademyCardMotif />

      {/* Main Heading: ~34-36px, compact leading and margin */}
      <h2 className="font-serif font-bold text-2xl sm:text-3xl md:text-[34px] lg:text-[36px] text-[#F5EDE1] text-center tracking-tight leading-tight mb-1 drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">
        Welcome Back
      </h2>

      {/* Subtitle: 12-14px */}
      <p className="font-serif italic text-[#D6C7B2] text-xs sm:text-[13px] text-center tracking-wide mb-3 max-w-xs sm:max-w-sm mx-auto leading-normal drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]">
        Sign in to NDA Examination &amp; Result Management System
      </p>

      {/* Secure Access Badge */}
      <SecureAccessBadge />

      {/* Error Alert Message */}
      {errorMessage && (
        <div
          role="alert"
          className="mb-3 p-2.5 rounded-lg bg-[#550616]/90 border border-[#B32642]/60 text-[#FFD6DC] text-xs flex items-start gap-2 animate-fade-in shadow-inner"
        >
          <AlertCircle className="w-3.5 h-3.5 text-[#FF9EAF] shrink-0 mt-0.5" />
          <span className="leading-snug">{errorMessage}</span>
        </div>
      )}

      {/* Username / Official ID Input: 46-48px height */}
      <div className="mb-3 sm:mb-3.5">
        <label
          htmlFor="nda-username"
          className="block text-[11.5px] sm:text-xs font-medium text-[#EDE4D8] mb-1"
        >
          Username / Official ID
        </label>
        <div className="relative w-full">
          <div className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-[#8E8279] z-10">
            <User className="w-[17px] h-[17px]" strokeWidth={1.8} />
          </div>
          <input
            id="nda-username"
            name="username"
            type="text"
            required
            autoComplete="username"
            spellCheck={false}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            disabled={isLoading}
            placeholder="Enter Username / Official ID"
            className="nda-login-input w-full h-11 sm:h-[48px] rounded-lg bg-[#1E1815] border border-[#554A44] text-[#F5EDE1] placeholder-[#6E635B] text-xs sm:text-sm pl-10 pr-3.5 outline-none transition-all duration-200 focus:border-[#C5A059] focus:ring-2 focus:ring-[#C5A059]/25 disabled:opacity-60"
          />
        </div>
      </div>

      {/* Password Input: 46-48px height */}
      <div className="mb-3.5 sm:mb-4">
        <label
          htmlFor="nda-password"
          className="block text-[11.5px] sm:text-xs font-medium text-[#EDE4D8] mb-1"
        >
          Password
        </label>
        <div className="relative w-full">
          <div className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-[#8E8279] z-10">
            <Lock className="w-[17px] h-[17px]" strokeWidth={1.8} />
          </div>
          <input
            id="nda-password"
            name="password"
            type={showPassword ? "text" : "password"}
            required
            autoComplete="current-password"
            spellCheck={false}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={isLoading}
            placeholder="Enter Password"
            className="nda-login-input w-full h-11 sm:h-[48px] rounded-lg bg-[#1E1815] border border-[#554A44] text-[#F5EDE1] placeholder-[#6E635B] text-xs sm:text-sm pl-10 pr-10 outline-none transition-all duration-200 focus:border-[#C5A059] focus:ring-2 focus:ring-[#C5A059]/25 disabled:opacity-60"
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            disabled={isLoading}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8E8279] hover:text-[#C5A059] transition-colors focus:outline-none focus:text-[#C5A059] p-1.5 z-10"
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? (
              <EyeOff className="w-4 h-4" strokeWidth={1.8} />
            ) : (
              <Eye className="w-4 h-4" strokeWidth={1.8} />
            )}
          </button>
        </div>
      </div>

      {/* Secure Sign In Button: 48-50px height */}
      <button
        type="submit"
        disabled={isLoading}
        className="w-full h-11 sm:h-[50px] rounded-lg bg-gradient-to-b from-[#940723] via-[#85001C] to-[#600014] text-[#FBF6EE] font-serif font-semibold text-sm sm:text-[16px] flex items-center justify-center gap-2 border border-[#B32642]/35 shadow-nda-btn hover:shadow-nda-btn-hover hover:-translate-y-0.5 active:translate-y-0 active:brightness-95 transition-all duration-200 disabled:opacity-65 disabled:pointer-events-none select-none"
      >
        {isLoading ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin text-[#FBF6EE]" />
            <span>Verifying Credentials...</span>
          </>
        ) : (
          <>
            <Lock className="w-4 h-4 text-[#FBF6EE]" strokeWidth={2.4} />
            <span>Secure Sign In</span>
          </>
        )}
      </button>

      {/* Compact Demo Credentials Bar + Assistance Link */}
      <div className="mt-3 rounded-lg border border-[#B38E46]/30 bg-[#1B1412]/80 px-2.5 py-2 flex items-center justify-between gap-2">
        <select
          aria-label="Select demo role"
          value={selectedDemoIdx}
          onChange={(e) => setSelectedDemoIdx(Number(e.target.value))}
          disabled={isLoading}
          className="min-w-0 flex-1 bg-[#261D1A] border border-[#554A44] rounded-md px-2.5 py-1.5 text-[11px] text-[#EDE4D8] outline-none focus:border-[#C5A059] cursor-pointer"
        >
          {DEMO_ACCOUNTS.map((acc, idx) => (
            <option key={acc.username} value={idx}>
              {acc.label} ({acc.username})
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={handleUseDemoCredentials}
          disabled={isLoading}
          className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#C5A059]/50 bg-[#C5A059]/10 hover:bg-[#C5A059]/20 text-[#E5C378] hover:text-[#FFF2CC] text-[11px] font-semibold transition-all cursor-pointer disabled:opacity-50"
        >
          <Sparkles className="w-3 h-3" />
          <span>Use Demo Credentials</span>
        </button>
      </div>

      {/* Need access assistance? Link */}
      <div className="mt-2.5 sm:mt-3 text-center">
        <button
          type="button"
          onClick={onOpenAssistance}
          className="text-[#C9A86A] hover:text-[#ECC880] text-[11.5px] sm:text-xs underline underline-offset-4 cursor-pointer transition-colors font-medium focus:outline-none focus:ring-1 focus:ring-[#C5A059] rounded px-1"
        >
          Need access assistance?
        </button>
      </div>
    </form>
  );
};
