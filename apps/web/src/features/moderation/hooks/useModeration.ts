import { useState, useEffect, useCallback } from "react";
import { errorMessage } from "../../../lib/api";
import { ModerationRequest, ModerationKpiStats } from "../types/moderation.types";
import {
  fetchModerationRequests,
  fetchModerationKpiStats,
  decideModerationRequest,
} from "../services/moderation.service";

export function useModeration() {
  const [requests, setRequests] = useState<ModerationRequest[]>([]);
  const [stats, setStats] = useState<ModerationKpiStats>({
    pendingReview: 0,
    approvedCount: 0,
    returnedCount: 0,
    rejectedCount: 0,
  });

  const [selectedRequest, setSelectedRequest] = useState<ModerationRequest | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isDeciding, setIsDeciding] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const loadData = useCallback(async () => {
    setLoadError(null);
    try {
      const rData = await fetchModerationRequests();
      const sData = await fetchModerationKpiStats(rData);
      setRequests(rData);
      setStats(sData);
    } catch (err) {
      setLoadError(errorMessage(err));
      setRequests([]);
      setStats({ pendingReview: 0, approvedCount: 0, returnedCount: 0, rejectedCount: 0 });
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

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
    stats,
    selectedRequest,
    setSelectedRequest,
    isDrawerOpen,
    setIsDrawerOpen,
    isDeciding,
    loadError,
    handleDecision,
    toastMessage,
    showToast,
    refresh: loadData,
  };
}
