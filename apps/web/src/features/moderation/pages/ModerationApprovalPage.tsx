import React, { useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  ShieldCheck,
  Clock,
  CheckCircle2,
  RotateCcw,
  XCircle,
  Eye,
  Plus,
  History,
  ListChecks,
  Lock,
  Search,
} from "lucide-react";
import {
  NdaPageShell,
  NdaHero,
  NdaKpiRow,
  ModuleNavigation,
  type ModuleTabItem,
} from "../../../components/NdaPageShell";
import { EmptyState, Overlay, primaryBtn, ghostBtn, inputCls } from "../../../components/NdaUi";
import { ModerationDetailDrawer } from "../components/ModerationDetailDrawer";
import { useModeration } from "../hooks/useModeration";
import { useAuth } from "../../../context/AuthContext";
import { errorMessage } from "../../../lib/api";

type ModerationTabKey = "queue" | "pending" | "history";

const MODERATION_TABS: ModuleTabItem<ModerationTabKey>[] = [
  { id: "queue", label: "Moderation Queue", crumb: "Moderation Queue", icon: ListChecks },
  { id: "pending", label: "Pending Requests", crumb: "Pending Requests", icon: Clock },
  { id: "history", label: "Moderation Audit History", crumb: "Moderation Audit History", icon: History },
];

export const ModerationApprovalPage: React.FC = () => {
  const { tab: routeTab } = useParams<{ tab?: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { permissions, user } = useAuth();
  const canModerate = permissions.includes("results.moderate");
  const canRequest = permissions.includes("results.review");

  const activeTab: ModerationTabKey = useMemo(() => {
    const raw = (routeTab || searchParams.get("tab") || "queue").toLowerCase();
    if (raw === "pending") return "pending";
    if (raw === "history") return "history";
    return "queue";
  }, [routeTab, searchParams]);

  const {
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
    refresh,
  } = useModeration();

  const [searchQuery, setSearchQuery] = useState("");
  const [requestModalRunId, setRequestModalRunId] = useState<string | null>(null);
  const [rationale, setRationale] = useState("");
  const [requestBusy, setRequestBusy] = useState(false);
  const [requestErr, setRequestErr] = useState<string | null>(null);

  const selectTab = (next: ModerationTabKey) => {
    navigate(next === "queue" ? "/moderation/queue" : `/moderation/${next}`);
  };

  const pendingRequests = useMemo(
    () =>
      requests.filter(
        (r) =>
          r.status === "PENDING" &&
          (!searchQuery ||
            `${r.referenceNo} ${r.course} ${r.justification} ${r.requestedBy}`
              .toLowerCase()
              .includes(searchQuery.toLowerCase()))
      ),
    [requests, searchQuery]
  );

  const historyRequests = useMemo(
    () =>
      requests.filter(
        (r) =>
          r.status !== "PENDING" &&
          (!searchQuery ||
            `${r.referenceNo} ${r.course} ${r.justification} ${r.decisionBy ?? ""}`
              .toLowerCase()
              .includes(searchQuery.toLowerCase()))
      ),
    [requests, searchQuery]
  );

  const filteredEligibleRuns = useMemo(
    () =>
      eligibleRuns.filter(
        (run) =>
          !searchQuery ||
          `${run.runId} ${run.scope}`.toLowerCase().includes(searchQuery.toLowerCase())
      ),
    [eligibleRuns, searchQuery]
  );

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "PENDING":
        return <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800 border border-amber-200">Pending Review</span>;
      case "APPROVED":
        return <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">No Change (Cleared)</span>;
      case "RETURNED":
        return <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-100 text-blue-800 border border-blue-200">Referred Back</span>;
      case "REJECTED":
        return <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-100 text-rose-800 border border-rose-200">Rejected</span>;
      default:
        return <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-gray-100 text-gray-800">{status}</span>;
    }
  };

  const submitNewRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestModalRunId || rationale.trim().length < 10) {
      setRequestErr("Please provide a rationale of at least 10 characters.");
      return;
    }
    setRequestBusy(true);
    setRequestErr(null);
    try {
      await handleCreateRequest(requestModalRunId, rationale.trim());
      setRequestModalRunId(null);
      setRationale("");
      selectTab("pending");
    } catch (err) {
      setRequestErr(errorMessage(err, "Failed to submit moderation request"));
    } finally {
      setRequestBusy(false);
    }
  };

  const currentCrumb = MODERATION_TABS.find((t) => t.id === activeTab)?.crumb ?? "Moderation Queue";

  return (
    <NdaPageShell crumbs={["Moderation & Approval", currentCrumb]}>
      {toastMessage && (
        <div role="status" className="fixed top-5 right-5 z-50 bg-[#7A1526] text-white px-4 py-2.5 rounded-xl shadow-xl text-xs font-semibold border border-[#C5A059]/40">
          {toastMessage}
        </div>
      )}

      <NdaHero
        icon={<ShieldCheck />}
        title="Moderation & Academic Approval"
        subtitle="Review result compilation runs, process moderation requests, and maintain statutory audit trails."
      />

      <NdaKpiRow
        loading={isLoading && !loadError}
        error={loadError}
        onRetry={refresh}
        cards={[
          {
            title: "Pending Requests",
            value: stats.pendingReview,
            sub: `${eligibleRuns.length} eligible runs in queue`,
            icon: <Clock className="w-5 h-5" />,
            iconBg: "bg-[#B8860B]",
            tint: "bg-[#FFFDF7]",
          },
          {
            title: "Cleared (No Change)",
            value: stats.approvedCount,
            sub: "Returned to review queue",
            icon: <CheckCircle2 className="w-5 h-5" />,
            iconBg: "bg-[#1E7E34]",
            tint: "bg-[#F7FCF8]",
          },
          {
            title: "Referred Back",
            value: stats.returnedCount,
            sub: "Sent for recomputation",
            icon: <RotateCcw className="w-5 h-5" />,
            iconBg: "bg-[#1D4ED8]",
            tint: "bg-[#F6FAFF]",
          },
          {
            title: "Rejected Requests",
            value: stats.rejectedCount,
            sub: "Declined by moderator",
            icon: <XCircle className="w-5 h-5" />,
            iconBg: "bg-[#7A1526]",
            tint: "bg-[#FDF8F8]",
          },
        ]}
      />

      <ModuleNavigation
        tabs={MODERATION_TABS}
        activeTab={activeTab}
        onSelectTab={selectTab}
        ariaLabel="Moderation and approval sections"
      />

      {/* NDA Policy Boundary Notice (Decisions #7 & #8) */}
      <div className="rounded-xl border border-[#E6D3A6] bg-[#FBF3DF] px-4 py-2.5 flex items-center gap-2.5 text-xs text-[#5C4533]">
        <Lock className="w-4 h-4 text-[#7A1526] shrink-0" />
        <span>
          <strong>Policy Status:</strong> Moderation records statutory decisions (<code>NO_CHANGE</code>, <code>REFER_BACK</code>, <code>REJECT_REQUEST</code>). Automated moderation adjustments and Certificate Key verification remain disabled pending NDA Decisions #7 &amp; #8.
        </span>
      </div>

      {/* Workspace Container */}
      <section className="rounded-xl border border-[#E8DDCE] bg-white shadow-[0_2px_10px_rgba(61,13,25,0.06)] overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-[#E8DDCE] bg-[#FAF7F2] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif font-bold text-base text-[#231A17]">
              {currentCrumb}
            </h2>
            <p className="text-xs text-[#6B5B51]">
              {activeTab === "queue"
                ? "Result compilation runs in UNDER_REVIEW state eligible for moderation referral."
                : activeTab === "pending"
                  ? "Open moderation requests awaiting an independent moderator decision."
                  : "Read-only historical record of completed moderation decisions."}
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-[#8C7A6B] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search run or reference..."
              className={`${inputCls} pl-8`}
            />
          </div>
        </div>

        {/* TAB 1: MODERATION QUEUE (Eligible Result Runs) */}
        {activeTab === "queue" && (
          <div className="overflow-x-auto">
            {isLoading ? (
              <div className="p-5 space-y-2">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="h-10 rounded bg-[#F1E9DD] animate-pulse" />
                ))}
              </div>
            ) : loadError ? (
              <EmptyState noun="eligible result runs" error={loadError} onRetry={refresh} />
            ) : filteredEligibleRuns.length === 0 ? (
              <EmptyState noun="eligible result runs" filtered={!!searchQuery} hint="A result run appears here once it has been calculated and sent for review from Results & Grading." />
            ) : (
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="bg-[#50131E] text-[#FAF6EE] text-[11.5px] uppercase tracking-wider font-semibold">
                    <th className="py-3 px-4">Run ID</th>
                    <th className="py-3 px-4">Academic Scope</th>
                    <th className="py-3 px-4">Version</th>
                    <th className="py-3 px-4">Policy Status</th>
                    <th className="py-3 px-4">Snapshot Hash</th>
                    <th className="py-3 px-4 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0E6D8]">
                  {filteredEligibleRuns.map((run) => (
                    <tr key={run.runId} className="hover:bg-[#F8F0E2]">
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-[#7A1526]">{run.runId}</td>
                      <td className="py-3 px-4 font-semibold">{run.scope}</td>
                      <td className="py-3 px-4">v{run.version}</td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${run.allPoliciesConfirmed ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>
                          {run.allPoliciesConfirmed ? "Confirmed Policy" : "Provisional / Demo Policy"}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-[#6B5B51]">{run.snapshotHash ? `${run.snapshotHash.slice(0, 14)}…` : "—"}</td>
                      <td className="py-3 px-4 text-center">
                        {canRequest ? (
                          <button
                            type="button"
                            onClick={() => { setRequestModalRunId(run.runId); setRationale(""); setRequestErr(null); }}
                            className={`${primaryBtn} !h-8 !text-xs`}
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Raise Request</span>
                          </button>
                        ) : (
                          <span className="text-xs text-[#8C7A6B]">View only</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* TAB 2: PENDING REQUESTS */}
        {activeTab === "pending" && (
          <div className="overflow-x-auto">
            {isLoading ? (
              <div className="p-5 space-y-2">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="h-10 rounded bg-[#F1E9DD] animate-pulse" />
                ))}
              </div>
            ) : loadError ? (
              <EmptyState noun="pending moderation requests" error={loadError} onRetry={refresh} />
            ) : pendingRequests.length === 0 ? (
              <EmptyState noun="pending moderation requests" filtered={!!searchQuery} hint="A moderation request appears here when an authorised user raises one against a result run that is under review." />
            ) : (
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="bg-[#50131E] text-[#FAF6EE] text-[11.5px] uppercase tracking-wider font-semibold">
                    <th className="py-3 px-4">Request Ref</th>
                    <th className="py-3 px-4">Result Run &amp; Scope</th>
                    <th className="py-3 px-4">Rationale</th>
                    <th className="py-3 px-4">Requested By</th>
                    <th className="py-3 px-4">Requested At</th>
                    <th className="py-3 px-4 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0E6D8]">
                  {pendingRequests.map((r) => {
                    const isSelfRequest = user?.id === r.requestedById;
                    return (
                      <tr key={r.id} className="hover:bg-[#F8F0E2]">
                        <td className="py-3 px-4 font-mono text-xs font-bold text-[#7A1526]">{r.referenceNo}</td>
                        <td className="py-3 px-4">
                          <div className="font-semibold">{r.course}</div>
                          <div className="text-[11.5px] text-[#6B5B51] font-mono">{r.cadetAcademyNo}</div>
                        </td>
                        <td className="py-3 px-4 max-w-xs truncate">{r.justification}</td>
                        <td className="py-3 px-4 text-xs text-[#6B5B51]">{r.requestedBy}</td>
                        <td className="py-3 px-4 text-xs text-[#6B5B51]">{r.requestedAt}</td>
                        <td className="py-3 px-4 text-center">
                          <button
                            type="button"
                            onClick={() => { setSelectedRequest(r); setIsDrawerOpen(true); }}
                            className={`${primaryBtn} !h-8 !text-xs`}
                            title={isSelfRequest ? "View details (self-approval restricted)" : "Review and decide"}
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>{canModerate && !isSelfRequest ? "Decide" : "Inspect"}</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* TAB 3: MODERATION AUDIT HISTORY */}
        {activeTab === "history" && (
          <div className="overflow-x-auto">
            {isLoading ? (
              <div className="p-5 space-y-2">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="h-10 rounded bg-[#F1E9DD] animate-pulse" />
                ))}
              </div>
            ) : loadError ? (
              <EmptyState noun="moderation history records" error={loadError} onRetry={refresh} />
            ) : historyRequests.length === 0 ? (
              <EmptyState noun="moderation history records" filtered={!!searchQuery} hint="Decided moderation requests are listed here." />
            ) : (
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="bg-[#50131E] text-[#FAF6EE] text-[11.5px] uppercase tracking-wider font-semibold">
                    <th className="py-3 px-4">Request Ref</th>
                    <th className="py-3 px-4">Result Run &amp; Scope</th>
                    <th className="py-3 px-4">Decision</th>
                    <th className="py-3 px-4">Decision Rationale</th>
                    <th className="py-3 px-4">Decided By</th>
                    <th className="py-3 px-4 text-center">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0E6D8]">
                  {historyRequests.map((r) => (
                    <tr key={r.id} className="hover:bg-[#F8F0E2]">
                      <td className="py-3 px-4 font-mono text-xs font-bold text-[#7A1526]">{r.referenceNo}</td>
                      <td className="py-3 px-4 font-semibold">{r.course}</td>
                      <td className="py-3 px-4">{getStatusBadge(r.status)}</td>
                      <td className="py-3 px-4 max-w-xs truncate">{r.decisionRemarks || r.justification}</td>
                      <td className="py-3 px-4 text-xs text-[#6B5B51]">{r.decisionBy || "—"}</td>
                      <td className="py-3 px-4 text-center">
                        <button
                          type="button"
                          onClick={() => { setSelectedRequest(r); setIsDrawerOpen(true); }}
                          className={`${ghostBtn} !h-8 !text-xs`}
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>View</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </section>

      {/* Raise Moderation Request Modal */}
      {requestModalRunId && (
        <Overlay
          title="Raise Moderation Request"
          subtitle={`Result run: ${eligibleRuns.find((x) => x.runId === requestModalRunId)?.scope ?? "selected run"}`}
          onClose={() => setRequestModalRunId(null)}
          footer={
            <>
              <button type="button" className={ghostBtn} onClick={() => setRequestModalRunId(null)}>
                Cancel
              </button>
              <button
                type="submit"
                form="raise-mod-form"
                disabled={requestBusy}
                className={primaryBtn}
              >
                {requestBusy ? "Submitting..." : "Submit Request"}
              </button>
            </>
          }
        >
          <form id="raise-mod-form" onSubmit={submitNewRequest} className="space-y-3 text-xs">
            {requestErr && (
              <p role="alert" className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700">
                {requestErr}
              </p>
            )}
            <label className="block">
              <span className="block font-semibold text-[#5C4533] mb-1">Moderation Rationale *</span>
              <textarea
                required
                minLength={10}
                rows={4}
                value={rationale}
                onChange={(e) => setRationale(e.target.value)}
                placeholder="State the academic scrutiny rationale for moderation review (min 10 characters)..."
                className="w-full rounded-lg border border-[#D5C6B5] p-2.5 text-[13px] focus:outline-none focus:border-[#7A1526]"
              />
            </label>
          </form>
        </Overlay>
      )}

      <ModerationDetailDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        requestId={selectedRequest?.id ?? null}
        onChanged={() => void refresh()}
      />
    </NdaPageShell>
  );
};

export default ModerationApprovalPage;
