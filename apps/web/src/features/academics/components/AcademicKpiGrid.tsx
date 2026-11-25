import React from "react";
import { Users, GraduationCap, BookOpen, Layers, AlertCircle } from "lucide-react";
import type { AcademicStats, AcademicTabKey } from "../types/academic.types";

interface Props {
  stats: AcademicStats | null;
  error?: string | null;
  onCardClick?: (tab: AcademicTabKey) => void;
  onRetry?: () => void;
}

interface CardProps {
  title: string;
  value?: number;
  sub: string;
  icon: React.ReactNode;
  iconBg: string;
  tint: string;
  loading: boolean;
  failed: boolean;
  onClick?: () => void;
}

const Card: React.FC<CardProps> = ({ title, value, sub, icon, iconBg, tint, loading, failed, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className={`relative overflow-hidden h-[92px] rounded-xl border border-[#E8DDCE] ${tint} px-4 flex items-center gap-3.5 shadow-[0_2px_8px_rgba(61,13,25,0.06)] text-left hover:border-[#C5A059] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059]`}
  >
    <div className={`w-12 h-12 rounded-xl ${iconBg} flex items-center justify-center text-white shadow-sm shrink-0`}>{icon}</div>
    <div className="min-w-0 relative z-10">
      <p className="text-[13px] font-semibold text-[#3D2C28]">{title}</p>
      {loading ? (
        <div className="h-7 w-14 my-1 rounded bg-[#E8DDCE] animate-pulse" aria-label="Loading" />
      ) : (
        <p className="text-[28px] leading-8 font-bold text-[#231A17] tabular-nums font-serif">{failed ? "—" : value}</p>
      )}
      <p className={`text-[11.5px] font-medium truncate ${failed ? "text-[#B3261E]" : "text-[#7C6E65]"}`}>{loading ? " " : failed ? "Unavailable" : sub}</p>
    </div>
    <div aria-hidden="true" className="absolute -right-3 -bottom-3 text-[#50131E]/[0.07] [&>svg]:w-20 [&>svg]:h-20">{icon}</div>
  </button>
);

/** Four server counts. Supporting text states exactly what is counted; nothing is hard-coded. */
export const AcademicKpiGrid: React.FC<Props> = ({ stats, error, onCardClick, onRetry }) => {
  const loading = !stats && !error;
  const failed = !!error && !stats;
  return (
    <div>
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card title="Academic Streams" value={stats?.academicStreams.value} sub="Degree stream records" icon={<Users strokeWidth={1.8} />} iconBg="bg-[#7A1526]" tint="bg-white" loading={loading} failed={failed} onClick={() => onCardClick?.("streams")} />
        <Card title="Courses / Batches" value={stats?.academyCourses.value} sub="Academy course records" icon={<GraduationCap strokeWidth={1.8} />} iconBg="bg-[#1E4E8C]" tint="bg-[#F6F9FE]" loading={loading} failed={failed} onClick={() => onCardClick?.("courses")} />
        <Card title="Subjects" value={stats?.subjects.value} sub="Subject master records" icon={<BookOpen strokeWidth={1.8} />} iconBg="bg-[#B87A28]" tint="bg-[#FFFAF0]" loading={loading} failed={failed} onClick={() => onCardClick?.("subjects")} />
        <Card title="Active Classes" value={stats?.activeClasses.value} sub="Active class groups" icon={<Layers strokeWidth={1.8} />} iconBg="bg-[#237844]" tint="bg-[#F5FBF7]" loading={loading} failed={failed} onClick={() => onCardClick?.("classes")} />
      </div>
      {failed && (
        <p role="alert" className="mt-2 flex items-center gap-2 text-xs text-[#B3261E]">
          <AlertCircle className="w-3.5 h-3.5" /> Could not load academic statistics: {error}
          {onRetry && <button type="button" onClick={onRetry} className="underline font-semibold">Retry</button>}
        </p>
      )}
    </div>
  );
};
