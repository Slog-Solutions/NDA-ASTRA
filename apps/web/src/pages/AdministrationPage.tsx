import React from "react";
import { useParams } from "react-router-dom";
import { AdministrationPage as AdministrationFeaturePage } from "../features/admin/pages/AdministrationPage";
import { AdminTabType } from "../features/admin/types/admin.types";

export const AdministrationPage: React.FC = () => {
  const { tab } = useParams<{ tab?: string }>();

  let initialTab: AdminTabType = "users";
  if (tab === "roles" || tab === "permissions") initialTab = "roles";
  else if (tab === "security" || tab === "network-rules") initialTab = "security";
  else if (tab === "audit") initialTab = "audit";
  else if (tab === "backups") initialTab = "backups";
  else if (tab === "integrations") initialTab = "integrations";
  else if (tab === "settings" || tab === "system" || tab === "policies") initialTab = "settings";

  return <AdministrationFeaturePage initialTab={initialTab} />;
};

export default AdministrationPage;
