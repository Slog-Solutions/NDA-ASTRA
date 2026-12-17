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
import { ModuleNavigation, type ModuleTabItem } from "../../../components/NdaPageShell";
import { AdminTabType } from "../types/admin.types";

interface AdminNavTabsProps {
  activeTab: AdminTabType;
  onTabChange: (tab: AdminTabType) => void;
}

const ADMIN_TABS: ModuleTabItem<AdminTabType>[] = [
  { id: "users", label: "User Provisioning", icon: Users },
  { id: "roles", label: "Roles & Permissions", icon: Shield },
  { id: "security", label: "Active Sessions", icon: KeyRound },
  { id: "audit", label: "System Audit Logs", icon: FileSearch },
  { id: "backups", label: "Backup & Recovery", icon: HardDriveDownload },
  { id: "integrations", label: "Integrations & HSM", icon: Network },
  { id: "settings", label: "System Settings", icon: Sliders },
];

export const AdminNavTabs: React.FC<AdminNavTabsProps> = ({
  activeTab,
  onTabChange,
}) => (
  <ModuleNavigation
    tabs={ADMIN_TABS}
    activeTab={activeTab}
    onSelectTab={onTabChange}
    ariaLabel="System administration sections"
  />
);
