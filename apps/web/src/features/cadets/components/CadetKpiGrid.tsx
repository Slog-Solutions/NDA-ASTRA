import React from "react";
import { Users, UserCheck, UserMinus, Shield, AlertCircle } from "lucide-react";
import type { CadetStats } from "../types/cadet.types";

interface CadetKpiGridProps {
  stats?: CadetStats | null;
  loading?: boolean;
  error?: string | null;
  /** Number of squadrons defined in the squadron master (real count), if loaded. */
  squadronsDefined?: number | null;
  onRetry?: () => void;
}

interface CardProps {
  title: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  subTone?: "good" | "warn" | "muted";
  icon: React.ReactNode;
  iconBg: string;
  tint: string;
  loading?: boolean;
  error?: boolean;
}

const toneClass = { good: "text-[#1E7E34]", warn: "text-[#9E621E]", muted: "text-[#7C6E65]" } as const;

const Card: React.FC<CardProps> = ({ title, value, sub, subTone = "muted", icon, iconBg, tint, loading, error }) => (
  <div className={`relative overflow-hidden h-[92px] rounded-xl border border-[#E8DDCE] ${tint} px-4 flex items-center gap-3.5 shadow-[0_2px_8px_rgba(61,13,25,0.06)]`}>
    <div className={`w-12 h-12 rounded-xl ${iconBg} flex items-center justify-center text-white shadow-sm shrink-0`}>{icon}</div>
    <div className="min-w-0 relative z-10">
      <p className="text-[13px] font-semibold text-[#3D2C28]">{title}</p>
      {loading ? (
        <div className="h-7 w-16 my-1 rounded bg-[#E8DDCE] animate-pulse" aria-label="Loading" />
      ) : (
        <p className="text-[28px] leading-8 font-bold text-[#231A17] tabular-nums font-serif">{error ? "—" : value}</p>
      )}
      <p className={`text-[11.5px] font-medium truncate ${error ? "text-[#B3261E]" : toneClass[subTone]}`}>
        {loading ? " " : error ? "Unavailable" : sub ?? " "}
      </p>
    </div>
    <div aria-hidden="true" className="absolute -right-3 -bottom-3 text-[#50131E]/[0.07] [&>svg]:w-20 [&>svg]:h-20">{icon}</div>
  </div>
);

export const CadetKpiGrid: React.FC<CadetKpiGridProps> = ({ stats, loading, error, squadronsDefined, onRetry }) => {
  const failed = !!error && !stats;
  const total = stats?.totalCadets.raw ?? 0;
  return (
    <div>
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card
          title="Total Cadets" icon={<Users strokeWidth={1.8} />} iconBg="bg-[#7A1526]" tint="bg-white"
          value={stats?.totalCadets.value} sub={total === 0 ? "No cadets registered" : "Registered in the registry"}
          loading={loading && !stats} error={failed}
        />
        <Card
          title="Active Cadets" icon={<UserCheck strokeWidth={1.8} />} iconBg="bg-[#1E4E8C]" tint="bg-[#F6F9FE]"
          value={stats?.currentlyEnrolled.value} sub={`${stats?.currentlyEnrolled.percent ?? "0%"} of registry`} subTone="good"
          loading={loading && !stats} error={failed}
        />
        <Card
          title="Not Active" icon={<UserMinus strokeWidth={1.8} />} iconBg="bg-[#B87A28]" tint="bg-[#FFFAF0]"
          value={stats?.specialStatus.value} sub="Relegated, left or passed out" subTone="warn"
          loading={loading && !stats} error={failed}
        />
        <Card
          title="Squadrons with Cadets" icon={<Shield strokeWidth={1.8} />} iconBg="bg-[#237844]" tint="bg-[#F5FBF7]"
          value={stats?.activeSquadrons.value}
          sub={squadronsDefined != null ? `${squadronsDefined} defined in masters` : undefined}
          loading={loading && !stats} error={failed}
        />
      </div>
      {failed && (
        <p role="alert" className="mt-2 flex items-center gap-2 text-xs text-[#B3261E]">
          <AlertCircle className="w-3.5 h-3.5" /> Could not load registry statistics: {error}
          {onRetry && <button type="button" onClick={onRetry} className="underline font-semibold">Retry</button>}
        </p>
      )}
    </div>
  );
};
