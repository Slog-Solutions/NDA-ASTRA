import React from "react";
import { ExaminationsPage } from "../features/examinations/pages/ExaminationsPage";
import { ExamTabType } from "../features/examinations/types/examination.types";

interface Props {
  initialTab?: ExamTabType;
}

export const ExaminationsManagementPage: React.FC<Props> = ({ initialTab = "schedule" }) => {
  return <ExaminationsPage initialTab={initialTab} />;
};

export default ExaminationsManagementPage;
