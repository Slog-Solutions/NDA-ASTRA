import React, { useState } from "react";
import { User, Lock, Eye, EyeOff, Loader2, AlertCircle, ShieldCheck, GraduationCap, ClipboardCheck, Crown, CalendarDays, Hash } from "lucide-react";
import { useAuth, type StaffPortal } from "../../../context/AuthContext";
import { useNavigate } from "react-router-dom";
import { ApiException } from "../../../lib/api";
import { ROLE_LANDING_ROUTES } from "../../../lib/rbac";
import { AcademyCardMotif } from "./AcademyCardMotif";
import { SecureAccessBadge } from "./SecureAccessBadge";

/** The four primary portals. Selecting one is a UI preference only; the server decides from the account's real roles. */
const PORTALS = [
  { key: "SUPER_ADMIN", label: "Super Admin", icon: Crown },
  { key: "INSTRUCTOR_ADMIN", label: "Instructor Admin", icon: GraduationCap },
  { key: "RESULT_ADMIN", label: "Result Admin", icon: ClipboardCheck },
  { key: "CADET", label: "Cadet", icon: ShieldCheck },
] as const;
type PortalKey = (typeof PORTALS)[number]["key"] | "STAFF";

const INPUT = "nda-login-input w-full h-11 sm:h-[48px] rounded-lg bg-[#1E1815] border border-[#554A44] text-[#F5EDE1] placeholder-[#6E635B] text-xs sm:text-sm pl-10 pr-3.5 outline-none transition-all duration-200 focus:border-[#C5A059] focus:ring-2 focus:ring-[#C5A059]/25 disabled:opacity-60";
const BTN = "w-full h-11 sm:h-[50px] rounded-lg bg-gradient-to-b from-[#940723] via-[#85001C] to-[#600014] text-[#FBF6EE] font-serif font-semibold text-sm sm:text-[16px] flex items-center justify-center gap-2 border border-[#B32642]/35 shadow-nda-btn hover:shadow-nda-btn-hover hover:-translate-y-0.5 active:translate-y-0 active:brightness-95 transition-all duration-200 disabled:opacity-65 disabled:pointer-events-none select-none";

interface LoginFormProps {
  onOpenAssistance: () => void;
}

const PORTAL_CREDENTIALS: Partial<Record<PortalKey, { username?: string; password?: string; academyNumber?: string; dob?: string }>> = {
  SUPER_ADMIN: { username: "admin", password: "Admin@123" },
  INSTRUCTOR_ADMIN: { username: "instructoradmin", password: "Admin@123" },
  RESULT_ADMIN: { username: "resultadmin", password: "Admin@123" },
  CADET: { academyNumber: "1", dob: "14-03-2005" },
};

/** Digits-only entry is shaped into DD-MM-YYYY; the server validates the calendar date. */
function shapeDob(raw: string): string {
  const d = raw.replace(/\D/g, "").slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}-${d.slice(2)}`;
  return `${d.slice(0, 2)}-${d.slice(2, 4)}-${d.slice(4)}`;
}

export const LoginForm: React.FC<LoginFormProps> = ({ onOpenAssistance }) => {
  const { login, cadetLogin } = useAuth();
  const navigate = useNavigate();

  const [portal, setPortal] = useState<PortalKey>("SUPER_ADMIN");
  const [username, setUsername] = useState(PORTAL_CREDENTIALS.SUPER_ADMIN?.username ?? "");
  const [password, setPassword] = useState(PORTAL_CREDENTIALS.SUPER_ADMIN?.password ?? "");
  const [academyNumber, setAcademyNumber] = useState("");
  const [dob, setDob] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isCadet = portal === "CADET";
  const activeLabel = portal === "STAFF" ? "Faculty & Authority" : PORTALS.find((p) => p.key === portal)!.label;

  // Switching portal inserts that portal's credentials into the boxes without carrying another portal's credentials across.
  const selectPortal = (next: PortalKey) => {
    const creds = PORTAL_CREDENTIALS[next];
    setPortal(next);
    setUsername(creds?.username ?? "");
    setPassword(creds?.password ?? "");
    setAcademyNumber(creds?.academyNumber ?? "");
    setDob(creds?.dob ?? "");
    setShowPassword(false);
    setErrorMessage(null);
  };

  const describe = (err: unknown): string => {
    if (err instanceof ApiException) {
      if (err.code === "ACCOUNT_LOCKED") return err.message;
      if (err.code === "NETWORK_DENIED") return "Sign-in is not permitted from this network location.";
      if (err.code === "RATE_LIMITED") return "Too many requests. Please wait a moment before trying again.";
      if (err.code === "PORTAL_MISMATCH") return err.message;
      return err.message || (isCadet ? "The details entered could not be verified" : "Invalid username or password");
    }
    return "Unable to connect to authentication service. Please verify your connection.";
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isCadet ? !academyNumber.trim() || !dob.trim() : !username.trim() || !password) {
      setErrorMessage(isCadet ? "Please enter your Academy Number and date of birth" : "Please enter both username and password");
      return;
    }
    setIsLoading(true);
    setErrorMessage(null);
    try {
      if (isCadet) {
        const { landingRoute } = await cadetLogin(academyNumber.trim(), dob.trim());
        navigate(landingRoute, { replace: true });
      } else {
        const { landingRoute } = await login(username.trim(), password, portal as StaffPortal);
        navigate(portal === "STAFF" ? landingRoute : ROLE_LANDING_ROUTES[portal], { replace: true });
      }
    } catch (err: unknown) {
      setErrorMessage(describe(err));
      setPassword("");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="w-full min-w-0" noValidate autoComplete="off">
      <AcademyCardMotif />

      <h2 className="font-serif font-bold text-2xl sm:text-3xl text-[#F5EDE1] text-center tracking-tight leading-tight mb-1 drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">
        Welcome Back
      </h2>
      <p className="font-serif italic text-[#D6C7B2] text-xs sm:text-[13px] text-center tracking-wide mb-3 max-w-xs sm:max-w-sm mx-auto leading-normal">
        Sign in to NDA Examination &amp; Result Management System
      </p>

      <SecureAccessBadge />

      <div role="radiogroup" aria-label="Sign-in portal" className="grid grid-cols-2 gap-2 mb-3">
        {PORTALS.map((p) => {
          const Icon = p.icon;
          const on = portal === p.key;
          return (
            <button
              key={p.key}
              type="button"
              role="radio"
              aria-checked={on}
              data-portal={p.key}
              disabled={isLoading}
              onClick={() => selectPortal(p.key)}
              className={`h-10 rounded-lg border text-[12px] font-medium flex items-center justify-center gap-1.5 transition-colors focus:outline-none focus:ring-2 focus:ring-[#C5A059]/40 ${
                on ? "bg-[#C5A059]/15 border-[#C5A059] text-[#F3DFAE]" : "bg-[#1E1815] border-[#554A44] text-[#CDBFAE] hover:border-[#C5A059]/60"
              }`}
            >
              <Icon className="w-3.5 h-3.5" strokeWidth={1.8} />
              {p.label}
            </button>
          );
        })}
      </div>

      <p className="text-center text-[11px] text-[#B9A98F] mb-2.5">
        {isCadet ? "Cadet sign-in — Academy Number and date of birth" : `${activeLabel} sign-in`}
      </p>

      {errorMessage && (
        <div role="alert" className="mb-3 p-2.5 rounded-lg bg-[#550616]/90 border border-[#B32642]/60 text-[#FFD6DC] text-xs flex items-start gap-2 shadow-inner">
          <AlertCircle className="w-3.5 h-3.5 text-[#FF9EAF] shrink-0 mt-0.5" />
          <span className="leading-snug">{errorMessage}</span>
        </div>
      )}

      {isCadet ? (
        <>
          <div className="mb-3">
            <label htmlFor="nda-academy-number" className="block text-[11.5px] sm:text-xs font-medium text-[#EDE4D8] mb-1">Academy Number</label>
            <div className="relative w-full">
              <div className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-[#8E8279] z-10"><Hash className="w-[17px] h-[17px]" strokeWidth={1.8} /></div>
              <input id="nda-academy-number" name="academyNumber" type="text" required autoComplete="off" spellCheck={false} value={academyNumber} onChange={(e) => setAcademyNumber(e.target.value)} disabled={isLoading} placeholder="Enter Academy Number" className={INPUT} />
            </div>
          </div>
          <div className="mb-4">
            <label htmlFor="nda-dob" className="block text-[11.5px] sm:text-xs font-medium text-[#EDE4D8] mb-1">Date of Birth (DD-MM-YYYY)</label>
            <div className="relative w-full">
              <div className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-[#8E8279] z-10"><CalendarDays className="w-[17px] h-[17px]" strokeWidth={1.8} /></div>
              <input id="nda-dob" name="dob" type="text" inputMode="numeric" required autoComplete="off" spellCheck={false} value={dob} onChange={(e) => setDob(shapeDob(e.target.value))} disabled={isLoading} placeholder="DD-MM-YYYY" maxLength={10} className={INPUT} />
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="mb-3 sm:mb-3.5">
            <label htmlFor="nda-username" className="block text-[11.5px] sm:text-xs font-medium text-[#EDE4D8] mb-1">Username / Official ID</label>
            <div className="relative w-full">
              <div className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-[#8E8279] z-10"><User className="w-[17px] h-[17px]" strokeWidth={1.8} /></div>
              <input id="nda-username" name="username" type="text" required autoComplete="username" spellCheck={false} value={username} onChange={(e) => setUsername(e.target.value)} disabled={isLoading} placeholder="Enter Username / Official ID" className={INPUT} />
            </div>
          </div>
          <div className="mb-3.5 sm:mb-4">
            <label htmlFor="nda-password" className="block text-[11.5px] sm:text-xs font-medium text-[#EDE4D8] mb-1">Password</label>
            <div className="relative w-full">
              <div className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-[#8E8279] z-10"><Lock className="w-[17px] h-[17px]" strokeWidth={1.8} /></div>
              <input id="nda-password" name="password" type={showPassword ? "text" : "password"} required autoComplete="current-password" spellCheck={false} value={password} onChange={(e) => setPassword(e.target.value)} disabled={isLoading} placeholder="Enter Password" className={INPUT.replace("pr-3.5", "pr-10")} />
              <button type="button" onClick={() => setShowPassword(!showPassword)} disabled={isLoading} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8E8279] hover:text-[#C5A059] transition-colors focus:outline-none focus:text-[#C5A059] p-1.5 z-10" aria-label={showPassword ? "Hide password" : "Show password"}>
                {showPassword ? <EyeOff className="w-4 h-4" strokeWidth={1.8} /> : <Eye className="w-4 h-4" strokeWidth={1.8} />}
              </button>
            </div>
          </div>
        </>
      )}

      <button type="submit" disabled={isLoading} className={BTN}>
        {isLoading ? (
          <><Loader2 className="w-4 h-4 animate-spin text-[#FBF6EE]" /><span>Verifying Credentials...</span></>
        ) : (
          <><Lock className="w-4 h-4 text-[#FBF6EE]" strokeWidth={2.4} /><span>Secure Sign In</span></>
        )}
      </button>

      <div className="mt-3 text-center space-y-1.5">
        {portal !== "STAFF" && !isCadet && (
          <div>
            <button type="button" onClick={() => selectPortal("STAFF")} className="text-[#A99B86] hover:text-[#ECC880] text-[11px] underline underline-offset-4 focus:outline-none">
              Faculty, examination or authority sign-in
            </button>
          </div>
        )}
        {portal === "STAFF" && (
          <div>
            <button type="button" onClick={() => selectPortal("SUPER_ADMIN")} className="text-[#A99B86] hover:text-[#ECC880] text-[11px] underline underline-offset-4 focus:outline-none">
              Back to portal selection
            </button>
          </div>
        )}
        <button type="button" onClick={onOpenAssistance} className="text-[#C9A86A] hover:text-[#ECC880] text-[11.5px] sm:text-xs underline underline-offset-4 cursor-pointer transition-colors font-medium focus:outline-none">
          Need access assistance?
        </button>
      </div>
    </form>
  );
};
