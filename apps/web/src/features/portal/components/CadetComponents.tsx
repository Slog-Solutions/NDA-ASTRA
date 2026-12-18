import React from "react";
import { AlertCircle, Info, Loader2, RefreshCw } from "lucide-react";

export const cadetCard =
  "bg-[#FCF9F5] dark:bg-[#231A17] rounded-xl border border-[#E8DDCE] dark:border-[#3A2C26] shadow-[0_2px_8px_rgba(61,13,25,0.06)] text-[#231A17] dark:text-[#F5EDE1]";

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good Morning";
  if (hour < 17) return "Good Afternoon";
  return "Good Evening";
}

interface CadetWelcomeBannerProps {
  fullName: string;
  academyNumber: string;
  course?: string | null;
  semester?: string | null;
  classCode?: string | null;
  className?: string | null;
  squadron?: string | null;
}

export const CadetWelcomeBanner: React.FC<CadetWelcomeBannerProps> = ({
  fullName,
  academyNumber,
  course,
  semester,
  classCode,
  className,
  squadron,
}) => {
  const metaParts = [
    `Acad. No. ${academyNumber}`,
    course ? course : null,
    semester ? semester : null,
    classCode ? `Class ${classCode}${className ? ` — ${className}` : ""}` : "Class not yet allotted",
    squadron ? `${squadron} Squadron` : null,
  ].filter(Boolean);

  return (
    <section className="relative w-full rounded-2xl overflow-hidden bg-gradient-to-r from-[#440F19] via-[#5C1523] to-[#360B13] border border-[#7A1D2F]/70 shadow-[0_12px_32px_rgba(40,10,15,0.35)] text-white select-none">
      {/* Sudan Block Campus Overlay */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden flex justify-center md:justify-end items-center opacity-30 md:opacity-40">
        <img
          src="/assets/nda-campus-bg.jpg"
          alt=""
          className="h-[180%] w-auto max-w-none object-cover transform translate-x-12 -translate-y-4 filter contrast-125 brightness-90 mix-blend-luminosity"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#440F19] via-[#440F19]/80 to-transparent w-full md:w-3/5" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#360B13]/90 via-transparent to-[#440F19]/50" />
      </div>

      <div className="relative z-10 px-6 sm:px-8 py-6 md:py-7 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="max-w-2xl min-w-0">
          <p className="text-[11px] uppercase tracking-[0.16em] font-semibold text-[#E9C25A] mb-1">
            National Defence Academy &bull; Cadet Self-Service Portal
          </p>
          <h1 className="font-serif font-bold text-2xl sm:text-3xl md:text-[32px] text-[#F8F2E8] tracking-tight leading-tight drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">
            {getGreeting()}, {fullName}
          </h1>
          <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-[#F3E7D6]">
            {metaParts.map((part, idx) => (
              <span
                key={idx}
                className="inline-flex items-center px-2.5 py-1 rounded-md bg-black/25 border border-[#D4AF37]/30 backdrop-blur-[2px]"
              >
                {part}
              </span>
            ))}
          </div>
        </div>

        {/* Academy Motto */}
        <div className="flex items-center gap-3 shrink-0 self-start md:self-auto bg-[#360B13]/40 md:bg-transparent p-3 md:p-0 rounded-xl border border-[#7A1D2F]/40 md:border-none">
          <div className="text-[#D4AF37] opacity-80 hidden sm:block" aria-hidden="true">
            <svg className="w-8 h-12" viewBox="0 0 30 50" fill="none">
              <path d="M25 45C18 38 15 28 16 18C16.5 13 18 9 22 5" stroke="#D4AF37" strokeWidth="1.5" strokeLinecap="round" />
              <path d="M21 40C17 38 13 36 13 31C14 28 18 30 21 34" fill="#D4AF37" fillOpacity="0.4" />
              <path d="M17 30C13 28 10 24 11 20C13 18 17 21 18 25" fill="#D4AF37" fillOpacity="0.4" />
              <path d="M17 19C14 16 13 12 15 8C17 8 19 11 18 15" fill="#D4AF37" fillOpacity="0.4" />
            </svg>
          </div>
          <div className="text-center">
            <p lang="hi" className="font-sans font-bold text-lg sm:text-xl text-[#FAF2E6] tracking-wide leading-tight drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
              सेवा परमो धर्मः
            </p>
            <p className="font-serif italic text-xs text-[#D4AF37] tracking-wider mt-0.5 drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]">
              Service Before Self
            </p>
          </div>
          <div className="text-[#D4AF37] opacity-80 hidden sm:block" aria-hidden="true">
            <svg className="w-8 h-12 transform scale-x-[-1]" viewBox="0 0 30 50" fill="none">
              <path d="M25 45C18 38 15 28 16 18C16.5 13 18 9 22 5" stroke="#D4AF37" strokeWidth="1.5" strokeLinecap="round" />
              <path d="M21 40C17 38 13 36 13 31C14 28 18 30 21 34" fill="#D4AF37" fillOpacity="0.4" />
              <path d="M17 30C13 28 10 24 11 20C13 18 17 21 18 25" fill="#D4AF37" fillOpacity="0.4" />
              <path d="M17 19C14 16 13 12 15 8C17 8 19 11 18 15" fill="#D4AF37" fillOpacity="0.4" />
            </svg>
          </div>
        </div>
      </div>
    </section>
  );
};

export const CadetPageHeader: React.FC<{
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  actions?: React.ReactNode;
}> = ({ icon, title, subtitle, actions }) => (
  <section className="relative w-full min-h-[104px] rounded-xl overflow-hidden bg-gradient-to-r from-[#3D0D19] via-[#50131E] to-[#3D0D19] border border-[#7A1526]/60 shadow-[0_6px_18px_rgba(61,13,25,0.28)] text-white select-none">
    <div aria-hidden="true" className="absolute inset-y-0 right-0 w-full md:w-[62%] pointer-events-none">
      <img src="/assets/nda-campus-bg.jpg" alt="" className="h-full w-full object-cover object-[50%_35%] opacity-60 md:opacity-90" />
      <div className="absolute inset-0 bg-gradient-to-r from-[#3D0D19] via-[#3D0D19]/55 to-transparent" />
    </div>
    <div className="relative z-10 h-full px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="flex items-center gap-4 min-w-0">
        <div className="w-13 h-13 w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-[#C5A059]/15 border border-[#C5A059]/60 flex items-center justify-center text-[#D4AF37] shrink-0 [&>svg]:w-6 [&>svg]:h-6 sm:[&>svg]:w-7 sm:[&>svg]:h-7">
          {icon}
        </div>
        <div className="min-w-0">
          <h1 className="font-serif font-bold text-xl sm:text-2xl lg:text-[26px] text-[#FAF6EE] leading-tight tracking-tight">
            {title}
          </h1>
          <p className="font-serif italic text-[12px] sm:text-[13px] text-[#E8D9C2] mt-1 leading-snug">
            {subtitle}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-4 shrink-0">
        {actions}
        <div className="hidden lg:block text-center pr-1" aria-label="Academy motto">
          <p lang="hi" className="font-sans font-bold text-lg text-[#FAF6EE] leading-tight drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">
            सेवा परमो धर्मः
          </p>
          <p className="font-serif italic text-xs text-[#D4AF37] mt-0.5 drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]">
            Service Before Self
          </p>
        </div>
      </div>
    </div>
  </section>
);

export const CadetStatCard: React.FC<{
  title: string;
  value: React.ReactNode;
  sub: string;
  icon: React.ReactNode;
  iconBg?: string;
  tint?: string;
  loading?: boolean;
}> = ({
  title,
  value,
  sub,
  icon,
  iconBg = "bg-gradient-to-br from-[#7A1526] to-[#50131E]",
  tint = "bg-[#FCF9F5] dark:bg-[#231A17]",
  loading,
}) => (
  <div
    className={`relative overflow-hidden min-h-[96px] rounded-xl border border-[#E8DDCE] dark:border-[#3A2C26] ${tint} px-4 py-3.5 flex items-center gap-3.5 shadow-[0_2px_8px_rgba(61,13,25,0.06)] text-[#231A17] dark:text-[#F5EDE1]`}
  >
    <div className={`w-12 h-12 rounded-xl ${iconBg} flex items-center justify-center text-white shadow-sm shrink-0 [&>svg]:w-6 [&>svg]:h-6`}>
      {icon}
    </div>
    <div className="min-w-0 relative z-10 flex-1">
      <p className="text-[12.5px] font-semibold text-[#5C4533] dark:text-[#C5B3A3] truncate">{title}</p>
      {loading ? (
        <div className="h-7 w-20 my-1 rounded bg-[#E8DDCE] dark:bg-[#3A2C26] animate-pulse" aria-label="Loading" />
      ) : (
        <div className="text-xl sm:text-2xl font-bold text-[#231A17] dark:text-[#F5EDE1] font-serif leading-tight truncate mt-0.5">
          {value}
        </div>
      )}
      <p className="text-[11.5px] font-medium text-[#7C6E65] dark:text-[#B8A99A] truncate mt-0.5">{sub}</p>
    </div>
    <div aria-hidden="true" className="absolute -right-3 -bottom-3 text-[#50131E]/[0.06] dark:text-[#D4AF37]/[0.06] [&>svg]:w-20 [&>svg]:h-20">
      {icon}
    </div>
  </div>
);

export const CadetLoadingState: React.FC<{ label?: string }> = ({ label = "Loading cadet records…" }) => (
  <div className={`${cadetCard} p-12 text-center space-y-3`}>
    <Loader2 className="w-8 h-8 animate-spin text-[#7A1526] dark:text-[#E9C25A] mx-auto" />
    <p className="text-xs text-[#7A6451] dark:text-[#B8A99A]">{label}</p>
  </div>
);

export const CadetEmptyState: React.FC<{
  icon?: React.ReactNode;
  title: string;
  description: string;
  error?: boolean;
  onRetry?: () => void;
  action?: React.ReactNode;
}> = ({ icon, title, description, error, onRetry, action }) => (
  <div className={`${cadetCard} p-10 text-center space-y-3`} role={error ? "alert" : undefined}>
    <div
      className={`w-12 h-12 rounded-2xl mx-auto flex items-center justify-center ${
        error ? "bg-red-50 text-[#B3261E] border border-red-200" : "bg-[#FAF6EE] dark:bg-[#2C211E] text-[#7A1526] dark:text-[#E9C25A] border border-[#E8DDCE] dark:border-[#3A2C26]"
      }`}
    >
      {icon ?? (error ? <AlertCircle className="w-6 h-6" /> : <Info className="w-6 h-6" />)}
    </div>
    <div className="space-y-1">
      <h3 className="text-base font-serif font-bold text-[#231A17] dark:text-[#F5EDE1]">{title}</h3>
      <p className="text-xs sm:text-sm text-[#6B5B51] dark:text-[#B8A99A] max-w-lg mx-auto leading-relaxed">
        {description}
      </p>
    </div>
    {(onRetry || action) && (
      <div className="pt-1 flex justify-center gap-2">
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="h-9 inline-flex items-center gap-1.5 px-4 rounded-lg bg-[#7A1526] hover:bg-[#8A1A2E] text-white text-xs font-semibold shadow-sm transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Try again
          </button>
        )}
        {action}
      </div>
    )}
  </div>
);
