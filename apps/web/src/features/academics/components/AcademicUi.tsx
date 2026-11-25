import React, { useEffect, useRef } from "react";
import { X, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, AlertCircle, SearchX } from "lucide-react";

export const inputCls =
  "h-9 w-full rounded-lg bg-white border border-[#D5C6B5] px-2.5 text-[13px] text-[#231A17] focus:outline-none focus:border-[#7A1526] focus:ring-2 focus:ring-[#C5A059]/40 disabled:opacity-60 disabled:bg-[#F6F1EA]";
export const ghostBtn =
  "h-9 inline-flex items-center justify-center gap-1.5 px-3 rounded-lg bg-white border border-[#D5C6B5] hover:border-[#C5A059] hover:bg-[#FCF9F5] text-[13px] font-medium text-[#3D2C28] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059] disabled:opacity-50 disabled:cursor-not-allowed";
export const primaryBtn =
  "h-9 inline-flex items-center justify-center gap-1.5 px-3.5 rounded-lg bg-[#7A1526] hover:bg-[#8A1A2E] text-white text-[13px] font-semibold shadow-[0_2px_6px_rgba(122,21,38,0.35)] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#C5A059] disabled:opacity-60 disabled:cursor-not-allowed";
export const iconBtn =
  "p-1.5 rounded-md text-[#6B5B51] hover:bg-[#F3E9D8] hover:text-[#7A1526] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059] transition-colors";

export const FieldLabel: React.FC<{ label: string; hint?: string; error?: string | null; children: React.ReactNode }> = ({ label, hint, error, children }) => (
  <label className="block min-w-0">
    <span className="block text-[11.5px] font-semibold text-[#6B5B51] mb-1">{label}</span>
    {children}
    {error ? <span role="alert" className="block text-[11px] text-[#B3261E] mt-1">{error}</span> : hint ? <span className="block text-[11px] text-[#8C7A6B] mt-1">{hint}</span> : null}
  </label>
);

export const StatusPill: React.FC<{ active: boolean }> = ({ active }) => (
  <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold border ${active ? "bg-[#E6F4EA] text-[#137333] border-[#CEEAD6]" : "bg-[#F1F1F1] text-[#555] border-[#DDD]"}`}>
    <span className={`w-1.5 h-1.5 rounded-full ${active ? "bg-[#137333]" : "bg-[#888]"}`} aria-hidden="true" />
    {active ? "Active" : "Inactive"}
  </span>
);

export const NotConfigured: React.FC<{ children?: React.ReactNode }> = ({ children = "Not configured" }) => (
  <span className="text-[12px] italic text-[#8C7A6B]">{children}</span>
);

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

/** Accessible modal / drawer shell: focus trap, Escape, focus restore. */
export const Overlay: React.FC<{
  title: string;
  subtitle?: string;
  onClose: () => void;
  side?: boolean;
  wide?: boolean;
  footer?: React.ReactNode;
  children: React.ReactNode;
}> = ({ title, subtitle, onClose, side, wide, footer, children }) => {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const panel = ref.current;
    panel?.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); onClose(); return; }
      if (e.key !== "Tab" || !panel) return;
      const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (!items.length) return;
      const first = items[0]!, last = items[items.length - 1]!;
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("keydown", key); prev?.focus?.(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className={`fixed inset-0 z-50 flex ${side ? "justify-end" : "items-center justify-center p-4"}`}>
      <div className="absolute inset-0 bg-[#1B0A0F]/45 backdrop-blur-[1px]" onClick={onClose} aria-hidden="true" />
      <div
        ref={ref} role="dialog" aria-modal="true" aria-label={title}
        className={`relative bg-white flex flex-col shadow-[0_20px_50px_rgba(61,13,25,0.35)] ${side ? `h-full w-full ${wide ? "sm:w-[560px]" : "sm:w-[460px]"}` : `rounded-xl w-full max-h-[92vh] ${wide ? "max-w-2xl" : "max-w-lg"}`}`}
      >
        <header className={`bg-gradient-to-r from-[#3D0D19] to-[#50131E] text-white px-5 py-3.5 flex items-start justify-between shrink-0 ${side ? "" : "rounded-t-xl"}`}>
          <div>
            <h2 className="font-serif font-bold text-[15px] tracking-wide">{title}</h2>
            {subtitle && <p className="text-[11.5px] text-[#E8D9C2] mt-0.5">{subtitle}</p>}
          </div>
          <button type="button" data-autofocus onClick={onClose} aria-label="Close" className="p-1.5 -mr-1.5 rounded-md hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059]"><X className="w-4 h-4" /></button>
        </header>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <footer className={`shrink-0 px-5 py-3 border-t border-[#E8DDCE] bg-[#FAF6EE] flex justify-end gap-2 ${side ? "" : "rounded-b-xl"}`}>{footer}</footer>}
      </div>
    </div>
  );
};

export const EmptyState: React.FC<{ error?: string | null; onRetry?: () => void; filtered?: boolean; noun: string }> = ({ error, onRetry, filtered, noun }) => (
  <div className="py-14 text-center">
    {error ? <AlertCircle className="w-8 h-8 mx-auto mb-2 text-[#B3261E]" /> : <SearchX className="w-8 h-8 mx-auto mb-2 text-[#B8A99A]" />}
    <p className="text-sm font-semibold text-[#231A17]">{error ? `Could not load ${noun}` : filtered ? `No ${noun} match the current filters` : `No ${noun} recorded yet`}</p>
    <p className="text-xs text-[#6B5B51] mt-1">{error ?? (filtered ? "Adjust or reset the filters." : "Use the Add button to create the first record.")}</p>
    {error && onRetry && <button type="button" onClick={onRetry} className={`${primaryBtn} mt-3 !h-8`}>Try again</button>}
  </div>
);

const pageList = (page: number, totalPages: number): (number | "…")[] => {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
  if (page <= 4) return [1, 2, 3, 4, 5, "…", totalPages];
  if (page >= totalPages - 3) return [1, "…", totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
  return [1, "…", page - 1, page, page + 1, "…", totalPages];
};

export const Pager: React.FC<{
  page: number; pageSize: number; total: number; totalPages: number; noun: string;
  onPage: (p: number) => void; onPageSize: (n: number) => void;
}> = ({ page, pageSize, total, totalPages, noun, onPage, onPageSize }) => {
  const start = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);
  const btn = "min-w-8 h-8 px-1.5 rounded-lg inline-flex items-center justify-center text-[13px] text-[#4A3B32] hover:bg-[#F0E6D8] disabled:opacity-35 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059]";
  return (
    <div className="px-4 py-3 bg-[#FAF6EE] border-t border-[#E8DDCE] flex flex-col lg:flex-row items-center justify-between gap-3 text-[13px] text-[#6B5B51]">
      <p aria-live="polite">Showing <strong className="text-[#231A17]">{start} – {end}</strong> of <strong className="text-[#231A17]">{total.toLocaleString("en-IN")}</strong> {noun}</p>
      <nav aria-label="Pagination" className="flex items-center gap-1">
        <button type="button" aria-label="First page" disabled={page <= 1} onClick={() => onPage(1)} className={btn}><ChevronsLeft className="w-4 h-4" /></button>
        <button type="button" aria-label="Previous page" disabled={page <= 1} onClick={() => onPage(page - 1)} className={btn}><ChevronLeft className="w-4 h-4" /></button>
        {pageList(page, totalPages).map((p, i) => p === "…" ? <span key={`d${i}`} className="px-1.5">…</span> : (
          <button key={p} type="button" aria-current={p === page ? "page" : undefined} onClick={() => onPage(p)} className={`${btn} ${p === page ? "!bg-[#7A1526] !text-white font-semibold" : ""}`}>{p}</button>
        ))}
        <button type="button" aria-label="Next page" disabled={page >= totalPages} onClick={() => onPage(page + 1)} className={btn}><ChevronRight className="w-4 h-4" /></button>
        <button type="button" aria-label="Last page" disabled={page >= totalPages} onClick={() => onPage(totalPages)} className={btn}><ChevronsRight className="w-4 h-4" /></button>
      </nav>
      <label className="flex items-center gap-2">Rows per page
        <select value={pageSize} onChange={(e) => onPageSize(Number(e.target.value))} className="h-8 rounded-md border border-[#D5C6B5] bg-white px-2 text-[13px] text-[#231A17]">
          {[10, 20, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
      </label>
    </div>
  );
};
