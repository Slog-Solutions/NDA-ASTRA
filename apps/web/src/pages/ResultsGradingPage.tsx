import React from "react";
import { ResultsGradingPage as ResultsPage } from "../features/results/pages/ResultsGradingPage";
import { ResultsTabType } from "../features/results/types/results.types";

interface Props {
  initialTab?: ResultsTabType;
}

export const ResultsGradingPage: React.FC<Props> = ({ initialTab = "overview" }) => {
  return <ResultsPage initialTab={initialTab} />;
};

export default ResultsGradingPage;
