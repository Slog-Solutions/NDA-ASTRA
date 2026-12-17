import React, { useEffect, useState } from "react";
import { Home, ChevronRight } from "lucide-react";
import { Sidebar } from "../features/dashboard/components/Sidebar";
import { TopNav } from "../features/dashboard/components/TopNav";

/**
 * The shared NDA ASTRA page frame used by the redesigned modules: fixed sidebar, sticky top bar, ONE scroll area,
 * breadcrumb and institutional footer. (Cadet Registry and Academic Setup carry the same construction inline.)
 */
export const NdaPageShell: React.FC<{ crumbs: string[]; children: React.ReactNode }> = ({ crumbs, children }) => {
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem("nda_sidebar_collapsed") === "true");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [dark, setDark] = useState(false);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem("nda_sidebar_collapsed", String(next));
      return next;
    });
  };

  useEffect(() => {
    const d = localStorage.getItem("nda_theme") === "dark";
    setDark(d);
    document.documentElement.classList.toggle("dark", d);
  }, []);
  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("nda_theme", next ? "dark" : "light");
  };

  return (
    <div className="h-screen overflow-hidden bg-[#F6F1EA] text-[#231A17] flex selection:bg-[#7A1526] selection:text-white">
      <Sidebar isCollapsed={collapsed} isMobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} onToggleCollapse={toggleCollapsed} />
      <div className={`flex-1 min-w-0 h-screen overflow-y-auto overflow-x-hidden flex flex-col transition-[margin] duration-300 ml-0 ${collapsed ? "md:ml-[var(--nda-sidebar-w-collapsed)]" : "md:ml-[var(--nda-sidebar-w)]"}`}>
        <TopNav onToggleSidebar={() => (window.innerWidth < 768 ? setMobileOpen(!mobileOpen) : toggleCollapsed())} isDarkMode={dark} onToggleTheme={toggleTheme} />
        <main className="flex-1 w-full max-w-[1760px] mx-auto px-4 sm:px-6 lg:px-7 py-4 flex flex-col gap-4">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[13px] text-[#6B5B51]">
            <Home className="w-3.5 h-3.5" aria-hidden="true" />
            {crumbs.map((c, i) => (
              <React.Fragment key={c}>
                <ChevronRight className="w-3 h-3" aria-hidden="true" />
                <span className={i === crumbs.length - 1 ? "font-semibold text-[#231A17]" : ""} aria-current={i === crumbs.length - 1 ? "page" : undefined}>{c}</span>
              </React.Fragment>
            ))}
          </nav>
          {children}
        </main>
        <footer className="shrink-0 px-4 sm:px-7 py-3 bg-[#FAF6EE] border-t border-[#E8DDCE] flex flex-col sm:flex-row items-center justify-between gap-1 text-xs text-[#6B5B51]">
          <span><strong className="text-[#50131E]">NDA ASTRA</strong> &nbsp;|&nbsp; National Defence Academy, Khadakwasla, Pune</span>
          <span className="font-serif italic">Developed by SLOG Solutions Pvt. Ltd.</span>
        </footer>
      </div>
    </div>
  );
};

/** Compact maroon hero shared by redesigned modules. */
export const NdaHero: React.FC<{ icon: React.ReactNode; title: string; subtitle: string }> = ({ icon, title, subtitle }) => (
  <section className="relative w-full min-h-[104px] md:h-[116px] rounded-xl overflow-hidden bg-gradient-to-r from-[#3D0D19] via-[#50131E] to-[#3D0D19] border border-[#7A1526]/60 shadow-[0_6px_18px_rgba(61,13,25,0.28)] text-white select-none">
    <div aria-hidden="true" className="absolute inset-y-0 right-0 w-full md:w-[62%] pointer-events-none">
      <img src="/assets/nda-campus-bg.jpg" alt="" className="h-full w-full object-cover object-[50%_35%] opacity-70 md:opacity-100" />
      <div className="absolute inset-0 bg-gradient-to-r from-[#3D0D19] via-[#3D0D19]/45 to-transparent" />
    </div>
    <div className="relative z-10 h-full px-5 sm:px-6 py-4 flex items-center justify-between gap-6">
      <div className="flex items-center gap-4 min-w-0">
        <div className="w-14 h-14 rounded-xl bg-[#C5A059]/15 border border-[#C5A059]/60 flex items-center justify-center text-[#D4AF37] shrink-0 [&>svg]:w-7 [&>svg]:h-7">{icon}</div>
        <div className="min-w-0">
          <h1 className="font-serif font-bold text-xl sm:text-2xl lg:text-[28px] text-[#FAF6EE] leading-tight tracking-tight">{title}</h1>
          <p className="font-serif italic text-[12px] sm:text-[13px] text-[#E8D9C2] mt-1 leading-snug">{subtitle}</p>
        </div>
      </div>
      <div className="hidden md:block text-center shrink-0 pr-2" aria-label="Academy motto">
        <p lang="hi" className="font-sans font-bold text-lg lg:text-xl text-[#FAF6EE] leading-tight drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]">सेवा परमो धर्मः</p>
        <p className="font-serif italic text-xs text-[#D4AF37] mt-0.5 drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]">Service Before Self</p>
      </div>
    </div>
  </section>
);

export interface KpiSpec { title: string; value?: number; sub: string; icon: React.ReactNode; iconBg: string; tint: string }
/** Four equal KPI cards with loading / error handling. */
export const NdaKpiRow: React.FC<{ cards: KpiSpec[]; loading: boolean; error?: string | null; onRetry?: () => void }> = ({ cards, loading, error, onRetry }) => {
  const failed = !!error;
  return (
    <div>
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {cards.map((c) => (
          <div key={c.title} className={`relative overflow-hidden h-[92px] rounded-xl border border-[#E8DDCE] ${c.tint} px-4 flex items-center gap-3.5 shadow-[0_2px_8px_rgba(61,13,25,0.06)]`}>
            <div className={`w-12 h-12 rounded-xl ${c.iconBg} flex items-center justify-center text-white shadow-sm shrink-0`}>{c.icon}</div>
            <div className="min-w-0 relative z-10">
              <p className="text-[13px] font-semibold text-[#3D2C28]">{c.title}</p>
              {loading ? <div className="h-7 w-14 my-1 rounded bg-[#E8DDCE] animate-pulse" aria-label="Loading" /> : <p className="text-[28px] leading-8 font-bold text-[#231A17] tabular-nums font-serif">{failed ? "—" : c.value}</p>}
              <p className={`text-[11.5px] font-medium truncate ${failed ? "text-[#B3261E]" : "text-[#7C6E65]"}`}>{loading ? " " : failed ? "Unavailable" : c.sub}</p>
            </div>
            <div aria-hidden="true" className="absolute -right-3 -bottom-3 text-[#50131E]/[0.07] [&>svg]:w-20 [&>svg]:h-20">{c.icon}</div>
          </div>
        ))}
      </div>
      {failed && <p role="alert" className="mt-2 text-xs text-[#B3261E]">Could not load statistics: {error} {onRetry && <button type="button" onClick={onRetry} className="underline font-semibold">Retry</button>}</p>}
    </div>
  );
};

export interface ModuleTabItem<T extends string = string> {
  id: T;
  label: string;
  crumb?: string;
  icon: React.ElementType;
}

/**
 * Canonical horizontal segmented navigation matching Academic Setup:
 * full-width white/ivory bar, icon-above-label, equal-width grid segments, maroon active bar.
 */
export function ModuleNavigation<T extends string>({
  tabs,
  activeTab,
  onSelectTab,
  ariaLabel = "Module sections",
}: {
  tabs: ModuleTabItem<T>[];
  activeTab: T;
  onSelectTab: (tab: T) => void;
  ariaLabel?: string;
}) {
  const colsClass =
    tabs.length <= 3
      ? "grid-cols-1 sm:grid-cols-3"
      : tabs.length === 4
      ? "grid-cols-2 sm:grid-cols-4"
      : tabs.length === 5
      ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5"
      : tabs.length === 6
      ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-6"
      : "grid-cols-2 sm:grid-cols-4 min-[1300px]:grid-cols-8";

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`grid ${colsClass} bg-white rounded-xl border border-[#E8DDCE] shadow-[0_2px_8px_rgba(61,13,25,0.06)] overflow-hidden`}
    >
      {tabs.map((tab, i) => {
        const Icon = tab.icon;
        const active = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onSelectTab(tab.id)}
            onKeyDown={(e) => {
              if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
              e.preventDefault();
              const next = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length]!;
              onSelectTab(next.id);
              (e.currentTarget.parentElement?.children[tabs.indexOf(next)] as HTMLElement | undefined)?.focus();
            }}
            className={`relative min-h-[58px] px-2.5 py-2 flex flex-col items-center justify-center gap-1 border-b border-r last:border-r-0 border-[#F0E6D8] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#C5A059] ${
              active
                ? "bg-[#FAF6EE] text-[#7A1526] font-bold"
                : "text-[#5A4B42] hover:bg-[#FCF9F5] hover:text-[#231A17]"
            }`}
          >
            <Icon
              className={`w-[18px] h-[18px] ${active ? "text-[#7A1526]" : "text-[#8C7A6B]"}`}
              strokeWidth={active ? 2.1 : 1.7}
            />
            <span className="text-[12.5px] leading-tight text-center">{tab.label}</span>
            {active && <span aria-hidden="true" className="absolute bottom-0 inset-x-0 h-[3px] bg-[#7A1526]" />}
          </button>
        );
      })}
    </div>
  );
}
