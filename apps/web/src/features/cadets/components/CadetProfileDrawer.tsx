import React, { useEffect, useRef } from "react";
import { X, Edit2, Layers, AlertCircle } from "lucide-react";
import type { CadetDetail, CadetListItem } from "../types/cadet.types";
import { CadetAvatar, StatusPill } from "./CadetTable";

interface Props {
  isOpen: boolean;
  /** The row that was clicked; shown immediately while the full record loads. */
  summary: CadetListItem | null;
  cadet: CadetDetail | null;
  isLoading: boolean;
  error?: string | null;
  onClose: () => void;
  onRetry?: () => void;
  onEdit?: (c: CadetListItem) => void;
  onClassAllotment?: (c: CadetListItem) => void;
}

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
const fmtDate = (v?: string | null) => (v ? new Date(v).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : null);

const Row: React.FC<{ label: string; value?: React.ReactNode }> = ({ label, value }) => (
  <div className="min-w-0">
    <dt className="text-[10.5px] uppercase tracking-wider font-semibold text-[#8C7A6B]">{label}</dt>
    <dd className="text-[13px] font-medium text-[#231A17] break-words">{value || <span className="text-[#8C7A6B] font-normal">Not recorded</span>}</dd>
  </div>
);

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section className="mb-5">
    <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#7A1526] mb-2">{title}</h3>
    {children}
  </section>
);

/** Right-side modal drawer. Real data only; focus is trapped while open and restored on close. */
export const CadetProfileDrawer: React.FC<Props> = ({ isOpen, summary, cadet, isLoading, error, onClose, onRetry, onEdit, onClassAllotment }) => {
  const panelRef = useRef<HTMLDivElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    returnFocus.current = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    panel?.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); onClose(); return; }
      if (e.key !== "Tab" || !panel) return;
      const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (items.length === 0) return;
      const first = items[0]!, last = items[items.length - 1]!;
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      returnFocus.current?.focus?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  if (!isOpen || !summary) return null;
  const c: CadetListItem & Partial<CadetDetail> = cadet ?? summary;
  const openAlloc = cadet?.allocations?.find((a) => !a.toDate);
  const className = openAlloc?.classGroup?.name ?? summary.currentClass?.name;
  const history = cadet?.statusHistory ?? [];
  const allocs = cadet?.allocations ?? [];

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-[#1B0A0F]/45 backdrop-blur-[1px] animate-fade-in" onClick={onClose} aria-hidden="true" />
      <div
        ref={panelRef} role="dialog" aria-modal="true" aria-labelledby="cadet-drawer-title"
        className="relative w-full sm:w-[460px] max-w-full h-full bg-white shadow-[-12px_0_32px_rgba(61,13,25,0.25)] flex flex-col"
        style={{ animation: "cadet-drawer-in .22s ease-out" }}
      >
        <header className="bg-gradient-to-r from-[#3D0D19] to-[#50131E] text-white px-5 py-3.5 flex items-center justify-between shrink-0">
          <h2 className="font-serif font-bold text-[15px] tracking-wide">Cadet Profile</h2>
          <button type="button" data-autofocus onClick={onClose} aria-label="Close profile" className="p-1.5 rounded-md hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059]">
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto">
          <div className="px-5 py-5 bg-gradient-to-b from-[#FAF6EE] to-white border-b border-[#E8DDCE] flex items-start gap-4">
            <CadetAvatar name={c.fullName} size={72} />
            <div className="min-w-0">
              <h3 id="cadet-drawer-title" className="font-serif font-bold text-lg text-[#231A17] leading-snug">{c.fullName}</h3>
              {c.fullNameHindi && <p lang="hi" className="text-sm text-[#4A3B32]">{c.fullNameHindi}</p>}
              <p className="font-mono tabular-nums text-[13px] font-semibold text-[#7A1526] mt-0.5">{c.academyNumber}</p>
              <div className="mt-1.5"><StatusPill status={c.status} /></div>
            </div>
          </div>

          <div className="px-5 py-5">
            {error && (
              <div role="alert" className="mb-4 p-3 rounded-lg bg-[#FCE8E6] border border-[#FAD2CF] text-xs text-[#B3261E] flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-px" />
                <span>Could not load the full record: {error} {onRetry && <button type="button" onClick={onRetry} className="underline font-semibold">Retry</button>}</span>
              </div>
            )}

            <Section title="Academy details">
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 bg-[#FCF9F5] border border-[#E8DDCE] rounded-xl p-3.5">
                <Row label="Course" value={cadet?.course?.name ?? summary.course?.name ?? summary.course?.code} />
                <Row label="Class" value={className} />
                <Row label="Squadron" value={cadet?.squadron?.name ?? summary.squadron?.name} />
                <Row label="Academic status" value={c.status.replace(/_/g, " ")} />
                <Row label="Date of reporting" value={fmtDate(cadet?.dateOfReporting)} />
              </dl>
            </Section>

            <Section title="Personal details">
              {isLoading && !cadet ? (
                <div className="h-24 rounded-xl bg-[#F1E9DD] animate-pulse" />
              ) : (
                <dl className="grid grid-cols-2 gap-x-4 gap-y-3 bg-[#FCF9F5] border border-[#E8DDCE] rounded-xl p-3.5">
                  <Row label="Father's name" value={cadet?.fatherName} />
                  <Row label="Date of birth" value={fmtDate(cadet?.dateOfBirth)} />
                  <Row label="State" value={cadet?.personal?.state} />
                  <Row label="Country" value={cadet?.personal?.country} />
                  <Row label="Hindi studied" value={cadet?.personal?.hindiStudied == null ? null : cadet.personal.hindiStudied ? "Yes" : "No"} />
                </dl>
              )}
            </Section>

            {cadet && (
              <Section title="Class allotment history">
                {allocs.length === 0 ? <p className="text-xs text-[#6B5B51]">No class allotments recorded.</p> : (
                  <ul className="space-y-1.5">
                    {allocs.map((a, i) => (
                      <li key={i} className="flex items-center justify-between text-[13px] bg-[#FCF9F5] border border-[#E8DDCE] rounded-lg px-3 py-1.5">
                        <span className="font-medium">{a.classGroup?.name ?? "—"}{a.academicYear?.label ? ` · ${a.academicYear.label}` : ""}</span>
                        <span className="text-[11.5px] text-[#6B5B51]">{fmtDate(a.fromDate) ?? ""}{a.toDate ? ` – ${fmtDate(a.toDate)}` : " – present"}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </Section>
            )}

            {history.length > 0 && (
              <Section title="Status history">
                <ul className="space-y-1.5">
                  {history.map((h) => (
                    <li key={h.id} className="text-[13px] bg-[#FCF9F5] border border-[#E8DDCE] rounded-lg px-3 py-1.5">
                      <span className="font-medium">{(h.fromStatus ?? "—").replace(/_/g, " ")} → {h.toStatus.replace(/_/g, " ")}</span>
                      <span className="block text-[11.5px] text-[#6B5B51]">{fmtDate(h.effectiveOn ?? h.createdAt)} · {h.reason}</span>
                    </li>
                  ))}
                </ul>
              </Section>
            )}
          </div>
        </div>

        {(onEdit || onClassAllotment) && (
          <footer className="shrink-0 px-5 py-3 border-t border-[#E8DDCE] bg-[#FAF6EE] flex gap-2">
            {onEdit && (
              <button type="button" onClick={() => onEdit(summary)} className="flex-1 h-9 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#7A1526] hover:bg-[#8A1A2E] text-white text-[13px] font-semibold">
                <Edit2 className="w-3.5 h-3.5" /> Edit cadet
              </button>
            )}
            {onClassAllotment && (
              <button type="button" onClick={() => onClassAllotment(summary)} className="flex-1 h-9 inline-flex items-center justify-center gap-1.5 rounded-lg bg-white border border-[#D5C6B5] hover:border-[#C5A059] text-[13px] font-medium text-[#3D2C28]">
                <Layers className="w-3.5 h-3.5 text-[#7A1526]" /> Class allotment
              </button>
            )}
          </footer>
        )}
      </div>
      <style>{`@keyframes cadet-drawer-in{from{transform:translateX(24px);opacity:.4}to{transform:none;opacity:1}}@media (prefers-reduced-motion:reduce){[role=dialog]{animation:none!important}}`}</style>
    </div>
  );
};
