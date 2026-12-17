import { useState, useEffect, useCallback } from "react";
import { errorMessage } from "../../../lib/api";
import { ModerationRequest, ModerationKpiStats } from "../types/moderation.types";
import {
  fetchModerationRequests,
  fetchModerationKpiStats,
  fetchEligibleModerationRuns,
  createModerationRequest,
  decideModerationRequest,
  type EligibleModerationRun,
} from "../services/moderation.service";

export function useModeration() {
  const [requests, setRequests] = useState<ModerationRequest[]>([]);
  const [eligibleRuns, setEligibleRuns] = useState<EligibleModerationRun[]>([]);
  const [stats, setStats] = useState<ModerationKpiStats>({
    pendingReview: 0,
    approvedCount: 0,
    returnedCount: 0,
    rejectedCount: 0,
  });

  const [selectedRequest, setSelectedRequest] = useState<ModerationRequest | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isDeciding, setIsDeciding] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [rData, runsData] = await Promise.all([
        fetchModerationRequests(),
        fetchEligibleModerationRuns(),
      ]);
      const sData = await fetchModerationKpiStats(rData);
      setRequests(rData);
      setEligibleRuns(runsData);
      setStats(sData);
    } catch (err) {
      setLoadError(errorMessage(err));
      setRequests([]);
      setEligibleRuns([]);
      setStats({ pendingReview: 0, approvedCount: 0, returnedCount: 0, rejectedCount: 0 });
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCreateRequest = async (runId: string, rationale: string) => {
    await createModerationRequest(runId, rationale);
    showToast("Moderation request submitted.");
    await loadData();
  };

  const handleDecision = async (decision: "APPROVED" | "RETURNED" | "REJECTED", remarks: string) => {
    if (!selectedRequest) return;
    setIsDeciding(true);
    try {
      await decideModerationRequest({
        requestId: selectedRequest.id,
        decision,
        remarks,
      });
      showToast(`Moderation decision (${decision}) saved.`);
      setIsDrawerOpen(false);
      await loadData();
    } catch (err) {
      showToast(`Decision failed: ${errorMessage(err)}`);
    } finally {
      setIsDeciding(false);
    }
  };

  return {
    requests,
    eligibleRuns,
    stats,
    selectedRequest,
    setSelectedRequest,
    isDrawerOpen,
    setIsDrawerOpen,
    isDeciding,
    isLoading,
    loadError,
    handleCreateRequest,
    handleDecision,
    toastMessage,
    showToast,
    refresh: loadData,
  };
}
