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

  // Notification State
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(3);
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

  // Load Notifications
  useEffect(() => {
    fetchNotifications().then((res) => {
      setNotifications(res.notifications);
      setUnreadCount(res.unreadCount);
    }).catch(() => {
      // Default fallback notifications
      setNotifications([
        {
          id: "n-1",
          title: "Marks Submission Pending",
          message: "CAT-1 marks entry deadline approaching for Mathematics.",
          timeAgo: "15 mins ago",
          read: false,
          severity: "warning",
        },
        {
          id: "n-2",
          title: "Semester Exam Schedule Published",
          message: "Semester IV final schedule is now live.",
          timeAgo: "1 hour ago",
          read: false,
          severity: "info",
        },
        {
          id: "n-3",
          title: "Result Compilation Batch Ready",
          message: "Batch 147 Preliminary run ready for moderation.",
          timeAgo: "3 hours ago",
          read: false,
          severity: "success",
        },
      ]);
      setUnreadCount(3);
    });
  }, []);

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

  const displayName = user?.displayName || "Col. A. Sharma";
  const displayRole = user?.roles?.[0] === "RESULT_ADMIN"
    ? "Result Admin"
    : user?.roles?.[0] === "EXAM_ADMIN"
    ? "Exam Admin"
    : user?.roles?.[0] === "PRINCIPAL"
    ? "Principal"
    : user?.roles?.[0] || "Result Admin";

  return (
    <header className="sticky top-0 z-20 h-[70px] bg-[#FAF6F0] dark:bg-[#1E1715] border-b border-[#E8DFD5] dark:border-[#382C27] px-4 sm:px-6 md:px-8 flex items-center justify-between transition-colors shadow-sm select-none">
      {/* Left: Sidebar Toggle & Search Input */}
      <div className="flex items-center gap-3 sm:gap-5 flex-1 max-w-xl">
        <button
          type="button"
          onClick={onToggleSidebar}
          className="p-2 rounded-lg text-[#50131E] dark:text-[#E8DDD0] hover:bg-[#EDE5DA] dark:hover:bg-[#2C211D] transition-colors"
          aria-label="Toggle Navigation Sidebar"
        >
          <Menu className="w-5 h-5" />
        </button>

        {/* Global Search Bar */}
        <div ref={searchRef} className="relative w-full max-w-md">
          <div className="relative flex items-center h-10 w-full rounded-full bg-[#F3EDE4] dark:bg-[#2A201C] border border-[#DDD3C7] dark:border-[#4A3B33] px-3.5 focus-within:border-[#89001D] focus-within:ring-2 focus-within:ring-[#89001D]/20 transition-all">
            <Search className="w-4 h-4 text-[#8A7C72] shrink-0 mr-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search cadets, subjects, courses, examinations..."
              className="w-full h-full bg-transparent text-xs sm:text-[13px] text-[#2C211E] dark:text-[#F5EDE1] placeholder-[#8A7C72] outline-none"
            />
            {isSearching && (
              <span className="text-[10px] text-[#89001D] animate-pulse">Searching...</span>
            )}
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
      <div className="flex items-center gap-2 sm:gap-4 shrink-0">
        {/* Theme Toggle Button */}
        <button
          type="button"
          onClick={onToggleTheme}
          title={isDarkMode ? "Switch to Light Theme" : "Switch to Dark Theme"}
          className="p-2 rounded-full text-[#50131E] dark:text-[#E8DDD0] hover:bg-[#EDE5DA] dark:hover:bg-[#2C211D] transition-colors"
          aria-label="Toggle Theme"
        >
          {isDarkMode ? <Sun className="w-[18px] h-[18px] text-[#D4AF37]" /> : <Sun className="w-[18px] h-[18px]" />}
        </button>

        {/* Notifications Bell */}
        <div ref={notifRef} className="relative">
          <button
            type="button"
            onClick={() => setShowNotifications(!showNotifications)}
            title="Institutional Notifications"
            className="relative p-2 rounded-full text-[#50131E] dark:text-[#E8DDD0] hover:bg-[#EDE5DA] dark:hover:bg-[#2C211D] transition-colors"
            aria-label="Notifications"
          >
            <Bell className="w-[19px] h-[19px]" />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 flex items-center justify-center w-4 h-4 rounded-full bg-[#89001D] text-white text-[10px] font-bold ring-2 ring-white dark:ring-[#1E1715]">
                {unreadCount}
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
                <span className="text-[11px] text-[#89001D] dark:text-[#D4AF37] font-medium cursor-pointer" onClick={() => setUnreadCount(0)}>
                  Mark all read
                </span>
              </div>
              <div className="max-h-80 overflow-y-auto divide-y divide-[#F0E9DF] dark:divide-[#332622]">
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
            className="flex items-center gap-2.5 pl-2 pr-1.5 py-1 rounded-full hover:bg-[#EDE5DA] dark:hover:bg-[#2C211D] transition-colors"
            aria-label="User profile options"
          >
            {/* Avatar Pill */}
            <div className="w-9 h-9 rounded-full bg-[#50131E] border border-[#D4AF37]/60 flex items-center justify-center text-white text-xs font-bold overflow-hidden shadow-sm">
              <span className="tracking-tight">AS</span>
            </div>

            {/* Officer Name & Role */}
            <div className="text-left hidden sm:block">
              <p className="text-xs font-bold text-[#2C211E] dark:text-[#F5EDE1] leading-tight">
                {displayName}
              </p>
              <p className="text-[11px] text-[#8A7C72] dark:text-[#D4AF37] leading-tight">
                {displayRole}
              </p>
            </div>

            <ChevronDown className={`w-3.5 h-3.5 text-[#8A7C72] transition-transform ${showProfileMenu ? "rotate-180" : ""}`} />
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
  );
};
