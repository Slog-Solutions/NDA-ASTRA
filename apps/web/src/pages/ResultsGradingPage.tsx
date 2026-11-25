import React from "react";
import { useParams } from "react-router-dom";
import { ResultsGradingPage as ResultsPage } from "../features/results/pages/ResultsGradingPage";
import { ResultsTabType } from "../features/results/types/results.types";

interface Props {
  initialTab?: ResultsTabType;
}

export const ResultsGradingPage: React.FC<Props> = ({ initialTab }) => {
  const { tab } = useParams<{ tab?: string }>();
  let resolved: ResultsTabType = initialTab ?? "overview";
  if (!initialTab && tab) {
    if (tab === "compile") resolved = "compile";
    else if (tab === "policies" || tab === "grading") resolved = "policies";
    else if (tab === "reconciliation" || tab === "review") resolved = "reconciliation";
    else if (tab === "publication" || tab === "approval") resolved = "publication";
    else if (tab === "history") resolved = "history";
  }
  return <ResultsPage initialTab={resolved} />;
};

export default ResultsGradingPage;
