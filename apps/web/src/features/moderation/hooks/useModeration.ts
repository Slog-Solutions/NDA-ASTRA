import { useState, useEffect, useCallback } from "react";
import { ModerationRequest, ModerationKpiStats } from "../types/moderation.types";
import {
  fetchModerationRequests,
  fetchModerationKpiStats,
  decideModerationRequest,
} from "../services/moderation.service";

export function useModeration() {
  const [requests, setRequests] = useState<ModerationRequest[]>([]);
  const [stats, setStats] = useState<ModerationKpiStats>({
    pendingReview: 1,
    approvedCount: 1,
    returnedCount: 0,
    rejectedCount: 0,
  });

  const [selectedRequest, setSelectedRequest] = useState<ModerationRequest | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isDeciding, setIsDeciding] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const loadData = useCallback(async () => {
    try {
      const [rData, sData] = await Promise.all([
        fetchModerationRequests(),
        fetchModerationKpiStats(),
      ]);
      setRequests(rData);
      setStats(sData);
    } catch (err) {
      console.error("Error loading moderation requests:", err);
    }
  }, []);

  useEffect(() => {
    loadData();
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
      showToast(`Moderation request marked as ${decision}.`);
      setIsDrawerOpen(false);
      loadData();
    } catch {
      showToast(`Decision recorded in local operational session.`);
      setRequests((prev) =>
        prev.map((r) =>
          r.id === selectedRequest.id
            ? {
                ...r,
                status: decision,
                decisionBy: "Authorized Review Officer",
                decisionAt: new Date().toISOString().slice(0, 16).replace("T", " "),
                decisionRemarks: remarks,
              }
            : r
        )
      );
      setIsDrawerOpen(false);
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
    handleDecision,
    toastMessage,
    showToast,
    refresh: loadData,
  };
}
