import React, { useState, useEffect, useRef } from "react";
import {
  Menu,
  Search,
  Sun,
  Moon,
  Bell,
  ChevronDown,
  User,
  Shield,
  KeyRound,
  LogOut,
  CheckCircle2,
  AlertTriangle,
  Info,
} from "lucide-react";
import { useAuth } from "../../../context/AuthContext";
import { useNavigate } from "react-router-dom";
import { searchGlobal, fetchNotifications } from "../services/dashboard.service";
import type { NotificationItem, SearchResultItem } from "../types/dashboard.types";

interface TopNavProps {
  onToggleSidebar: () => void;
  isDarkMode: boolean;
  onToggleTheme: () => void;
}

export const TopNav: React.FC<TopNavProps> = ({
  onToggleSidebar,
  isDarkMode,
  onToggleTheme,
}) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  // Search State
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResultItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Ctrl/Cmd + K focuses the global search (this is the shortcut the hint on the bar advertises)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Notification State
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifError, setNotifError] = useState<string | null>(null);
  const [notifLoading, setNotifLoading] = useState(true);
  const [showNotifications, setShowNotifications] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  // Profile Menu State
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  // Debounced Search
  useEffect(() => {
    if (!searchQuery.trim() || searchQuery.trim().length < 2) {
      setSearchResults([]);
      setShowSearchDropdown(false);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await searchGlobal(searchQuery);
        setSearchResults(res.results);
        setShowSearchDropdown(true);
      } catch {
        setSearchResults([]);
      } finally {
        setIsSearching(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Load Notifications (computed server-side from real records; nothing is invented on failure)
  const loadNotifications = React.useCallback(() => {
    setNotifLoading(true);
    setNotifError(null);
    fetchNotifications()
      .then((res) => { setNotifications(res.notifications); setUnreadCount(res.unreadCount); })
      .catch((e) => setNotifError(e instanceof Error ? e.message : "Notifications are unavailable"))
      .finally(() => setNotifLoading(false));
  }, []);
  useEffect(() => { loadNotifications(); }, [loadNotifications]);

  // Click outside listener
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setShowSearchDropdown(false);
      }
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setShowNotifications(false);
      }
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setShowProfileMenu(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSignOut = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  const displayName = user?.displayName || user?.username || "";
  const initials = displayName.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";
  const displayRole = user?.roles?.[0] === "SUPER_ADMIN"
    ? "Super Admin"
    : user?.roles?.[0] === "INSTRUCTOR_ADMIN"
    ? "Instructor Admin"
    : user?.roles?.[0] === "RESULT_ADMIN"
    ? "Result Admin"
    : user?.roles?.[0] === "EXAM_ADMIN"
    ? "Exam Admin"
    : user?.roles?.[0] === "PRINCIPAL"
    ? "Principal"
    : (user?.roles?.[0] || "").replace(/_/g, " ");

  return (
    <>
    <header
      className="fixed top-0 inset-x-0 z-40 h-[var(--nda-topbar-h)] px-3 sm:px-5 flex items-center gap-3 select-none border-b border-[#D4AF37]/25 shadow-[0_2px_10px_rgba(20,3,8,0.35)]"
      style={{ background: "var(--nda-header-bg)" }}
    >
      {/* Zone A + B: menu toggle, NDA ASTRA brand, academy identity */}
      <button
        type="button"
        onClick={onToggleSidebar}
        className="p-2 rounded-lg text-[#F0E3D0] hover:bg-white/10 transition-colors shrink-0"
        aria-label="Toggle Navigation Sidebar"
      >
        <Menu className="w-5 h-5" />
      </button>
      <div className="flex items-center gap-2.5 shrink-0">
        <img src="/assets/nda-crest.png" alt="NDA crest" className="h-10 w-auto object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.5)]" />
        <div className="leading-tight">
          <p className="font-serif font-bold text-[21px] tracking-wide text-[#E9C25A]">NDA ASTRA</p>
          <p className="hidden md:block text-[10.5px] text-[#F3E7D6] whitespace-nowrap">NDA Examination &amp; Result Management System</p>
        </div>
      </div>
      <div className="hidden xl:block h-9 w-px bg-gradient-to-b from-transparent via-[#D4AF37]/50 to-transparent shrink-0" aria-hidden="true" />
      <div className="hidden xl:block leading-tight shrink-0">
        <p className="font-serif font-semibold text-[16px] text-[#F8F1E7] whitespace-nowrap">National Defence Academy</p>
        <p className="text-[11.5px] text-[#D8B9B6]">Khadakwasla, Pune</p>
      </div>

      {/* Zone C: global search */}
      <div className="flex items-center flex-1 min-w-0 justify-center px-2">
        {/* Global Search Bar */}
        <div ref={searchRef} className="relative w-full max-w-[470px]">
          <div className="relative flex items-center h-10 w-full rounded-full bg-[#6D1025]/55 border border-[#D4AF37]/25 shadow-[inset_0_1px_3px_rgba(0,0,0,0.35)] px-3.5 focus-within:border-[#D4AF37]/70 focus-within:ring-2 focus-within:ring-[#D4AF37]/25 transition-all">
            <Search className="w-[18px] h-[18px] text-[#E9B93C] shrink-0 mr-2.5" />
            <input
              ref={inputRef}
              type="text"
              aria-label="Global search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search cadets, subjects, courses, examinations..."
              className="w-full h-full bg-transparent text-[13px] text-[#F8F1E7] placeholder-[#D8B9B6] outline-none"
            />
            {isSearching && (
              <span className="text-[10px] text-[#E9C25A] animate-pulse mr-2">Searching...</span>
            )}
            <kbd className="hidden sm:inline-flex shrink-0 items-center px-2 h-6 rounded-md border border-[#D4AF37]/30 bg-black/20 text-[11px] text-[#E8D9C2] font-sans">Ctrl + K</kbd>
          </div>

          {/* Autocomplete Search Dropdown */}
          {showSearchDropdown && (
            <div className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-[#231A17] border border-[#DDD3C7] dark:border-[#4A3B33] rounded-xl shadow-xl overflow-hidden z-50 animate-fade-in">
              {searchResults.length > 0 ? (
                <div className="py-2 divide-y divide-[#F0E9DF] dark:divide-[#332622]">
                  {searchResults.map((item, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setShowSearchDropdown(false);
                        navigate(item.link);
                      }}
                      className="w-full px-4 py-2 text-left hover:bg-[#F9F5EF] dark:hover:bg-[#2E221E] transition-colors flex items-center justify-between"
                    >
                      <div>
                        <p className="text-xs font-medium text-[#2C211E] dark:text-[#F5EDE1]">
                          {item.title}
                        </p>
                        <p className="text-[11px] text-[#8A7C72]">{item.subtitle}</p>
                      </div>
                      <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-[#EDE5DA] dark:bg-[#382C27] text-[#50131E] dark:text-[#D4AF37] font-medium">
                        {item.category}
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="px-4 py-3 text-center text-xs text-[#8A7C72]">
                  No matching records found for "{searchQuery}"
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right: Controls & User Profile */}
      <div className="flex items-center gap-1 sm:gap-2 shrink-0">
        {/* Theme Toggle Button */}
        <button
          type="button"
          onClick={onToggleTheme}
          title={isDarkMode ? "Switch to Light Theme" : "Switch to Dark Theme"}
          className="p-2 rounded-full text-[#F0E3D0] hover:text-[#E9C25A] hover:bg-white/10 transition-colors"
          aria-label="Toggle Theme"
        >
          {isDarkMode ? <Moon className="w-[19px] h-[19px] text-[#E9C25A]" /> : <Sun className="w-[19px] h-[19px] text-[#E9C25A]" />}
        </button>

        {/* Notifications Bell */}
        <div ref={notifRef} className="relative">
          <button
            type="button"
            onClick={() => setShowNotifications(!showNotifications)}
            title="Institutional Notifications"
            className="relative p-2 rounded-full text-[#F0E3D0] hover:text-white hover:bg-white/10 transition-colors"
            aria-label="Notifications"
          >
            <Bell className="w-[19px] h-[19px]" />
            {unreadCount > 0 && (
              <span className="absolute top-0.5 right-0 flex items-center justify-center min-w-4 h-4 px-1 rounded-full bg-[#E5262F] text-white text-[10px] font-bold ring-2 ring-[#450A17]">
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            )}
          </button>

          {/* Notifications Dropdown Panel */}
          {showNotifications && (
            <div className="absolute right-0 top-full mt-2 w-80 sm:w-96 rounded-xl bg-white dark:bg-[#231A17] border border-[#DDD3C7] dark:border-[#4A3B33] shadow-xl py-2 z-50 animate-fade-in">
              <div className="px-4 py-2 border-b border-[#F0E9DF] dark:border-[#332622] flex items-center justify-between">
                <span className="font-serif font-bold text-sm text-[#2C211E] dark:text-[#F5EDE1]">
                  Institutional Alerts
                </span>
                <span className="text-[11px] text-[#89001D] dark:text-[#D4AF37] font-medium cursor-pointer" onClick={loadNotifications}>
                  Refresh
                </span>
              </div>
              <div className="max-h-80 overflow-y-auto divide-y divide-[#F0E9DF] dark:divide-[#332622]">
                {notifLoading && <p className="p-3 text-xs text-[#6E635B]">Loading…</p>}
                {!notifLoading && notifError && (
                  <div className="p-3 text-xs text-red-700">Notifications could not be loaded: {notifError} <button type="button" className="underline font-semibold" onClick={loadNotifications}>Retry</button></div>
                )}
                {!notifLoading && !notifError && notifications.length === 0 && <p className="p-3 text-xs text-[#6E635B]">No pending work items.</p>}
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`p-3 text-xs hover:bg-[#F9F5EF] dark:hover:bg-[#2E221E] transition-colors ${
                      !n.read ? "bg-[#FFFDF9] dark:bg-[#271E1A]" : ""
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      {n.severity === "warning" ? (
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      ) : n.severity === "success" ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      ) : (
                        <Info className="w-4 h-4 text-[#89001D] dark:text-[#D4AF37] shrink-0 mt-0.5" />
                      )}
                      <div className="flex-1">
                        <p className="font-semibold text-[#2C211E] dark:text-[#F5EDE1]">{n.title}</p>
                        <p className="text-[#6E635B] dark:text-[#A89C8F] mt-0.5 text-[11.5px] leading-relaxed">
                          {n.message}
                        </p>
                        <span className="text-[10px] text-[#9E9084] mt-1 block">{n.timeAgo}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* User Profile Dropdown */}
        <div ref={profileRef} className="relative">
          <button
            type="button"
            onClick={() => setShowProfileMenu(!showProfileMenu)}
            className="flex items-center gap-2.5 pl-2 pr-1.5 py-1 rounded-full hover:bg-white/10 transition-colors"
            aria-label="User profile options"
          >
            {/* Avatar Pill */}
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#F4D27A] to-[#D4A22C] border border-[#F7D781]/70 flex items-center justify-center text-[#3D0D19] text-[13px] font-bold overflow-hidden shadow-sm">
              <span className="tracking-tight">{initials}</span>
            </div>

            {/* Officer Name & Role */}
            <div className="text-left hidden sm:block">
              <p className="text-[13px] font-semibold text-[#F8F1E7] leading-tight whitespace-nowrap">
                {displayName}
              </p>
              <p className="text-[11.5px] text-[#D8B9B6] leading-tight whitespace-nowrap">
                {displayRole}
              </p>
            </div>

            <ChevronDown className={`w-4 h-4 text-[#E9C25A] transition-transform ${showProfileMenu ? "rotate-180" : ""}`} />
          </button>

          {/* User Menu Dropdown */}
          {showProfileMenu && (
            <div className="absolute right-0 top-full mt-2 w-52 rounded-xl bg-white dark:bg-[#231A17] border border-[#DDD3C7] dark:border-[#4A3B33] shadow-xl py-1 z-50 animate-fade-in divide-y divide-[#F0E9DF] dark:divide-[#332622]">
              <div className="px-3.5 py-2">
                <p className="text-xs font-bold text-[#2C211E] dark:text-[#F5EDE1]">{displayName}</p>
                <p className="text-[11px] text-[#89001D] dark:text-[#D4AF37] font-medium">{displayRole}</p>
              </div>

              <div className="py-1">
                <button
                  type="button"
                  onClick={() => setShowProfileMenu(false)}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs text-[#2C211E] dark:text-[#E8DDD0] hover:bg-[#F9F5EF] dark:hover:bg-[#2E221E] transition-colors"
                >
                  <User className="w-3.5 h-3.5 text-[#8A7C72]" />
                  <span>My Profile</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowProfileMenu(false)}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs text-[#2C211E] dark:text-[#E8DDD0] hover:bg-[#F9F5EF] dark:hover:bg-[#2E221E] transition-colors"
                >
                  <KeyRound className="w-3.5 h-3.5 text-[#8A7C72]" />
                  <span>Security &amp; Password</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onToggleTheme();
                    setShowProfileMenu(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs text-[#2C211E] dark:text-[#E8DDD0] hover:bg-[#F9F5EF] dark:hover:bg-[#2E221E] transition-colors"
                >
                  {isDarkMode ? <Sun className="w-3.5 h-3.5 text-[#D4AF37]" /> : <Moon className="w-3.5 h-3.5 text-[#8A7C72]" />}
                  <span>Theme Preference</span>
                </button>
              </div>

              <div className="py-1">
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs text-[#89001D] dark:text-[#FF7A8E] hover:bg-[#FDF2F4] dark:hover:bg-[#3B151C] transition-colors font-medium"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
    {/* the bar is fixed: reserve its height in the flow so page content starts beneath it */}
    <div className="shrink-0 h-[var(--nda-topbar-h)]" aria-hidden="true" />
    </>
  );
};
