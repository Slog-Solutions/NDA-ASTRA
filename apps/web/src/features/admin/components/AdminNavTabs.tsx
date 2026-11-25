import React from "react";
import {
  Users,
  Shield,
  KeyRound,
  FileSearch,
  HardDriveDownload,
  Network,
  Sliders,
} from "lucide-react";
import { AdminTabType } from "../types/admin.types";

interface AdminNavTabsProps {
  activeTab: AdminTabType;
  onTabChange: (tab: AdminTabType) => void;
}

export const AdminNavTabs: React.FC<AdminNavTabsProps> = ({
  activeTab,
  onTabChange,
}) => {
  const tabs = [
    { id: "users" as AdminTabType, label: "User Accounts", icon: Users },
    { id: "roles" as AdminTabType, label: "Roles & Permissions", icon: Shield },
    { id: "security" as AdminTabType, label: "Active Sessions", icon: KeyRound },
    { id: "audit" as AdminTabType, label: "System Audit Logs", icon: FileSearch },
    { id: "backups" as AdminTabType, label: "Backup & Recovery", icon: HardDriveDownload },
    { id: "integrations" as AdminTabType, label: "Integrations & Bridges", icon: Network },
    { id: "settings" as AdminTabType, label: "System Settings", icon: Sliders },
  ];

  return (
    <div className="flex items-center gap-1 overflow-x-auto border-b border-[#E8DEC8] dark:border-[#3D2C28] mb-6 pb-px custom-scrollbar select-none">
      {tabs.map((t) => {
        const Icon = t.icon;
        const isActive = activeTab === t.id;
        return (
          <button
            key={t.id}
            onClick={() => onTabChange(t.id)}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-t-lg transition-all whitespace-nowrap border-b-2 ${
              isActive
                ? "bg-[#FCF9F5] dark:bg-[#1E1614] text-[#7A1526] dark:text-[#E5C378] border-[#7A1526] shadow-sm"
                : "text-[#7A6451] hover:text-[#2A1810] dark:text-[#A8988B] hover:bg-[#FAF6EE] border-transparent"
            }`}
          >
            <Icon className={`w-4 h-4 ${isActive ? "text-[#7A1526] dark:text-[#E5C378]" : "text-[#9E8B79]"}`} />
            <span>{t.label}</span>
          </button>
        );
      })}
    </div>
  );
};
