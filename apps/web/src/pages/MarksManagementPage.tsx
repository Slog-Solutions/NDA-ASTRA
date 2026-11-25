import React from "react";
import { MarksManagementPage as MarksPage } from "../features/marks/pages/MarksManagementPage";
import { MarksTabType } from "../features/marks/types/marks.types";

interface Props {
  initialTab?: MarksTabType;
}

export const MarksManagementPage: React.FC<Props> = ({ initialTab = "entry" }) => {
  return <MarksPage initialTab={initialTab} />;
};

export default MarksManagementPage;

