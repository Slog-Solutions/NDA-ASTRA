import { apiRequest } from "../../../lib/api";
import { ModerationRequest, ModerationKpiStats } from "../types/moderation.types";

export interface EligibleModerationRun {
  runId: string;
  scope: string;
  version: number;
  snapshotHash: string | null;
  blocking: number;
  allPoliciesConfirmed: boolean;
  policies: { id: string; version: number; status: string; name: string }[];
}

export async function fetchEligibleModerationRuns(): Promise<EligibleModerationRun[]> {
  const res = await apiRequest<{ items?: EligibleModerationRun[] }>("/api/v1/moderation/eligible");
  return res.items ?? [];
}

export async function createModerationRequest(runId: string, rationale: string): Promise<void> {
  await apiRequest("/api/v1/moderation/requests", {
    method: "POST",
    body: JSON.stringify({ runId, rationale }),
  });
}

export async function fetchModerationRequests(): Promise<ModerationRequest[]> {
  const res = await apiRequest<{ items?: any[] }>("/api/v1/moderation/requests");
  return (res.items ?? []).map((item) => {
    const latestDecision = item.decisions?.[0];
    let status: ModerationRequest["status"] = "PENDING";
    if (item.status === "REJECTED") status = "REJECTED";
    else if (item.status === "DECIDED") {
      status = latestDecision?.decision === "REFER_BACK" ? "RETURNED" : "APPROVED";
    }

    return {
      id: item.id,
      referenceNo: `MOD-${String(item.id).slice(0, 8).toUpperCase()}`,
      course: item.run?.scopeLabel ?? "—",
      semester: "—",
      stream: item.run?.state ?? "—",
      subjectCode: "RUN",
      subjectName: item.run?.scopeLabel ?? "Result Compilation Run",
      cadetId: item.runId,
      cadetAcademyNo: `Run state: ${String(item.run?.state ?? "—").replace("_", " ")}`,
      cadetName: item.run?.scopeLabel ?? "Result Run",
      originalMarks: null,
      proposedMarks: 0,
      marksDelta: 0,
      reasonCategory: "BOARD_MODERATION",
      justification: item.rationale ?? "",
      requestedBy: item.requestedByName ?? "—",
      requestedById: item.requestedById,
      requestedAt: item.createdAt ? new Date(item.createdAt).toLocaleString() : "—",
      status,
      decisionBy: latestDecision?.deciderName ?? undefined,
      decisionAt: latestDecision?.at ? new Date(latestDecision.at).toLocaleString() : undefined,
      decisionRemarks: latestDecision?.detail?.text,
    };
  });
}

export async function fetchModerationKpiStats(requests?: ModerationRequest[]): Promise<ModerationKpiStats> {
  const list = requests ?? (await fetchModerationRequests());
  return {
    pendingReview: list.filter((r) => r.status === "PENDING").length,
    approvedCount: list.filter((r) => r.status === "APPROVED").length,
    returnedCount: list.filter((r) => r.status === "RETURNED").length,
    rejectedCount: list.filter((r) => r.status === "REJECTED").length,
  };
}

export async function decideModerationRequest(payload: {
  requestId: string;
  decision: "APPROVED" | "RETURNED" | "REJECTED";
  remarks: string;
}): Promise<any> {
  const decisionMap: Record<"APPROVED" | "RETURNED" | "REJECTED", "NO_CHANGE" | "REFER_BACK" | "REJECT_REQUEST"> = {
    APPROVED: "NO_CHANGE",
    RETURNED: "REFER_BACK",
    REJECTED: "REJECT_REQUEST",
  };

  return await apiRequest(`/api/v1/moderation/requests/${payload.requestId}/decide`, {
    method: "POST",
    body: JSON.stringify({
      decision: decisionMap[payload.decision],
      detail: payload.remarks,
    }),
  });
}
