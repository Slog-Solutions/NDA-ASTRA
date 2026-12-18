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

/** `hint` says what actually produces records here; the default is neutral because not every list has an Add action. */
export const EmptyState: React.FC<{ error?: string | null; onRetry?: () => void; filtered?: boolean; noun: string; hint?: string }> = ({ error, onRetry, filtered, noun, hint }) => (
  <div className="py-14 text-center">
    {error ? <AlertCircle className="w-8 h-8 mx-auto mb-2 text-[#B3261E]" /> : <SearchX className="w-8 h-8 mx-auto mb-2 text-[#B8A99A]" />}
    <p className="text-sm font-semibold text-[#231A17]">{error ? `Could not load ${noun}` : filtered ? `No ${noun} match the current filters` : `No ${noun} recorded yet`}</p>
    <p className="text-xs text-[#6B5B51] mt-1">{error ?? (filtered ? "Adjust or reset the filters." : (hint ?? "Records will appear here once they are created in the normal workflow."))}</p>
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

/** Route-driven tab strip: a CSS grid (never a scroller) so every tab stays visible. */
export function NdaTabs<K extends string>({ tabs, active, onSelect, label }: {
  tabs: { id: K; label: string; icon: React.ElementType }[]; active: K; onSelect: (k: K) => void; label: string;
}) {
  const cols = tabs.length;
  return (
    <div role="tablist" aria-label={label} style={{ ["--cols" as string]: cols }} className="grid grid-cols-2 sm:grid-cols-[repeat(var(--cols),minmax(0,1fr))] bg-white rounded-xl border border-[#E8DDCE] shadow-[0_2px_8px_rgba(61,13,25,0.06)] overflow-hidden">
      {tabs.map((t, i) => {
        const Icon = t.icon;
        const on = active === t.id;
        return (
          <button
            key={t.id} type="button" role="tab" aria-selected={on} tabIndex={on ? 0 : -1} onClick={() => onSelect(t.id)}
            onKeyDown={(e) => {
              if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
              e.preventDefault();
              const n = (i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length;
              onSelect(tabs[n]!.id);
              (e.currentTarget.parentElement?.children[n] as HTMLElement | undefined)?.focus();
            }}
            className={`relative min-h-[56px] px-2 py-2.5 flex items-center justify-center gap-2 border-b border-r border-[#F0E6D8] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#C5A059] ${on ? "bg-[#FAF6EE] text-[#7A1526] font-bold" : "text-[#5A4B42] hover:bg-[#FCF9F5] hover:text-[#231A17]"}`}
          >
            <Icon className={`w-[18px] h-[18px] shrink-0 ${on ? "text-[#7A1526]" : "text-[#8C7A6B]"}`} strokeWidth={on ? 2.1 : 1.7} />
            <span className="text-[13px] leading-tight text-center">{t.label}</span>
            {on && <span aria-hidden="true" className="absolute bottom-0 inset-x-0 h-[3px] bg-[#7A1526]" />}
          </button>
        );
      })}
    </div>
  );
}

export const CadetLikeAvatar: React.FC<{ name: string; size?: number }> = ({ name, size = 36 }) => {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";
  return (
    <div aria-hidden="true" style={{ width: size, height: size, fontSize: size * 0.36 }} className="rounded-full bg-gradient-to-br from-[#F3E7D3] to-[#E6D3B3] border border-[#D5C6B5] text-[#50131E] font-bold flex items-center justify-center shrink-0 select-none">{initials}</div>
  );
};

/** "A, B +2" with the full list as the tooltip. Empty lists render the given neutral text. */
export const Summary: React.FC<{ items: string[]; empty?: string; max?: number }> = ({ items, empty = "Not assigned", max = 2 }) => {
  if (items.length === 0) return <span className="text-[12px] italic text-[#8C7A6B]">{empty}</span>;
  const shown = items.slice(0, max).join(", ");
  return <span title={items.join(", ")} className="cursor-help">{shown}{items.length > max && <span className="ml-1 text-[11.5px] font-semibold text-[#7A1526]">+{items.length - max}</span>}</span>;
};

export const downloadCsv = (name: string, head: string[], rows: unknown[][]) => {
  const cell = (v: unknown) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return `"${s.replace(/"/g, '""')}"`;
  };
  const blob = new Blob(["﻿" + [head, ...rows].map((r) => r.map(cell).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = `${name}_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
};
