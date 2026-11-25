import React from "react";
import FacultyPage from "../features/faculty/pages/FacultyPage";
import { FacultyTabType } from "../features/faculty/types/faculty.types";

interface FacultyManagementPageProps {
  initialTab?: FacultyTabType;
}

export const FacultyManagementPage: React.FC<FacultyManagementPageProps> = ({
  initialTab = "directory",
}) => {
  return <FacultyPage initialTab={initialTab} />;
};

export default FacultyManagementPage;
