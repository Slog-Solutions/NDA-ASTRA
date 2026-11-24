import React, { useState } from "react";
import { User, Lock, Eye, EyeOff, Loader2, AlertCircle } from "lucide-react";
import { useAuth } from "../../../context/AuthContext";
import { useNavigate } from "react-router-dom";
import { ApiException } from "../../../lib/api";
import { AcademyCardMotif } from "./AcademyCardMotif";
import { SecureAccessBadge } from "./SecureAccessBadge";

interface LoginFormProps {
  onOpenAssistance: () => void;
}

export const LoginForm: React.FC<LoginFormProps> = ({ onOpenAssistance }) => {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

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
    <form onSubmit={handleSubmit} className="w-full" noValidate>
      {/* Decorative Gold Academy Motif at top of Card */}
      <AcademyCardMotif />

      {/* Main Heading */}
      <h2 className="font-serif font-bold text-3xl sm:text-4xl lg:text-[42px] text-[#F5EDE1] text-center tracking-tight leading-none mb-1.5 drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">
        Welcome Back
      </h2>

      {/* Subtitle */}
      <p className="font-serif italic text-[#D6C7B2] text-xs sm:text-sm lg:text-[14.5px] text-center tracking-wide mb-3 drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]">
        Sign in to NDA Examination & Result Management System
      </p>

      {/* Secure Access Badge */}
      <SecureAccessBadge />

      {/* Error Alert Message */}
      {errorMessage && (
        <div
          role="alert"
          className="mb-4 p-3 rounded-lg bg-[#550616]/90 border border-[#B32642]/60 text-[#FFD6DC] text-xs sm:text-sm flex items-start gap-2.5 animate-fade-in shadow-inner"
        >
          <AlertCircle className="w-4 h-4 text-[#FF9EAF] shrink-0 mt-0.5" />
          <span className="leading-snug">{errorMessage}</span>
        </div>
      )}

      {/* Username / Official ID Input */}
      <div className="mb-4">
        <label
          htmlFor="nda-username"
          className="block text-xs sm:text-sm font-medium text-[#EDE4D8] mb-1.5"
        >
          Username / Official ID
        </label>
        <div className="relative flex items-center h-13 sm:h-[54px] w-full rounded-[9px] bg-[#1A1513]/85 border border-[#554A44] transition-all duration-200 focus-within:border-[#C5A059] focus-within:ring-2 focus-within:ring-[#C5A059]/25">
          <div className="pl-4 pointer-events-none text-[#8E8279]">
            <User className="w-[18px] h-[18px]" strokeWidth={1.8} />
          </div>
          <input
            id="nda-username"
            name="username"
            type="text"
            required
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            disabled={isLoading}
            placeholder="Enter Username / Official ID"
            className="w-full h-full bg-transparent text-[#F5EDE1] placeholder-[#6B6058] text-sm sm:text-[15px] pl-3.5 pr-4 outline-none disabled:opacity-60"
          />
        </div>
      </div>

      {/* Password Input */}
      <div className="mb-6">
        <label
          htmlFor="nda-password"
          className="block text-xs sm:text-sm font-medium text-[#EDE4D8] mb-1.5"
        >
          Password
        </label>
        <div className="relative flex items-center h-13 sm:h-[54px] w-full rounded-[9px] bg-[#1A1513]/85 border border-[#554A44] transition-all duration-200 focus-within:border-[#C5A059] focus-within:ring-2 focus-within:ring-[#C5A059]/25">
          <div className="pl-4 pointer-events-none text-[#8E8279]">
            <Lock className="w-[18px] h-[18px]" strokeWidth={1.8} />
          </div>
          <input
            id="nda-password"
            name="password"
            type={showPassword ? "text" : "password"}
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={isLoading}
            placeholder="Enter Password"
            className="w-full h-full bg-transparent text-[#F5EDE1] placeholder-[#6B6058] text-sm sm:text-[15px] pl-3.5 pr-11 outline-none disabled:opacity-60"
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            disabled={isLoading}
            className="absolute right-3.5 text-[#8E8279] hover:text-[#C5A059] transition-colors focus:outline-none focus:text-[#C5A059] p-1"
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? (
              <EyeOff className="w-[18px] h-[18px]" strokeWidth={1.8} />
            ) : (
              <Eye className="w-[18px] h-[18px]" strokeWidth={1.8} />
            )}
          </button>
        </div>
      </div>

      {/* Secure Sign In Button */}
      <button
        type="submit"
        disabled={isLoading}
        className="w-full h-14 sm:h-[56px] rounded-[9px] bg-gradient-to-b from-[#990B2A] via-[#89001D] to-[#680016] text-[#FBF6EE] font-serif font-semibold text-base sm:text-lg flex items-center justify-center gap-2.5 border border-[#B32642]/35 shadow-nda-btn hover:shadow-nda-btn-hover hover:-translate-y-0.5 active:translate-y-0 active:brightness-95 transition-all duration-200 disabled:opacity-65 disabled:pointer-events-none select-none"
      >
        {isLoading ? (
          <>
            <Loader2 className="w-5 h-5 animate-spin text-[#FBF6EE]" />
            <span>Verifying Credentials...</span>
          </>
        ) : (
          <>
            <Lock className="w-[18px] h-[18px] text-[#FBF6EE]" strokeWidth={2.2} />
            <span>Secure Sign In</span>
          </>
        )}
      </button>

      {/* Need access assistance? Link */}
      <div className="mt-5 text-center">
        <button
          type="button"
          onClick={onOpenAssistance}
          className="text-[#C9A86A] hover:text-[#ECC880] text-xs sm:text-sm underline underline-offset-4 cursor-pointer transition-colors font-medium focus:outline-none focus:ring-1 focus:ring-[#C5A059] rounded px-1"
        >
          Need access assistance?
        </button>
      </div>
    </form>
  );
};
