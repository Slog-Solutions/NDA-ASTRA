import React, { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Award, PenLine, ClipboardList, FileEdit, Lock, History, RefreshCw, Send } from "lucide-react";
import { NdaPageShell, NdaHero, NdaKpiRow } from "../../../components/NdaPageShell";
import { NdaTabs } from "../../../components/NdaUi";
import { EntryWorkspace } from "../components/EntryWorkspace";
import { AuditView, CorrectionsView, EntryStatusView, LocksView } from "../components/MarksViews";
import { fetchStatusRows, invalidateMarks, loadMarksSnapshot } from "../services/marks.service";
import { errorMessage } from "../../../lib/api";
import { useAuth } from "../../../context/AuthContext";
import type { MarksSnapshot, MarksTabType, StatusRow } from "../types/marks.types";

type Key = "entry" | "status" | "corrections" | "locks" | "audit";
const TABS: { id: Key; label: string; crumb: string; icon: React.ElementType }[] = [
  { id: "entry", label: "Marks Entry", crumb: "Marks Entry", icon: PenLine },
  { id: "status", label: "Entry Status", crumb: "Entry Status", icon: ClipboardList },
  { id: "corrections", label: "Marks Correction", crumb: "Marks Correction", icon: FileEdit },
  { id: "locks", label: "Marks Locking", crumb: "Marks Locking", icon: Lock },
  { id: "audit", label: "Entry Audit History", crumb: "Entry Audit History", icon: History },
];
/** The sidebar links Entry Status as /marks/submissions. */
const ALIAS: Record<string, Key> = { submissions: "status" };
const URL_FOR: Record<Key, string> = { entry: "/marks/entry", status: "/marks/submissions", corrections: "/marks/corrections", locks: "/marks/locks", audit: "/marks/audit" };

export const MarksManagementPage: React.FC<{ initialTab?: MarksTabType }> = ({ initialTab = "entry" }) => {
  const { tab } = useParams<{ tab?: string }>();
  const navigate = useNavigate();
  const raw = tab ?? initialTab;
  const active: Key = (TABS.some((t) => t.id === raw) ? raw : ALIAS[raw] ?? "entry") as Key;
  const { permissions } = useAuth();
  const can = (p: string) => permissions.includes(p);

  const [snap, setSnap] = useState<MarksSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusRows, setStatusRows] = useState<StatusRow[] | null>(null);
  const [statusLoading, setStatusLoading] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);

  const loadStatus = useCallback(async (s: MarksSnapshot) => {
    setStatusLoading(true);
    try {
      const rows = await fetchStatusRows(s.assessments);
      setStatusRows(rows);
      setStatusError(rows.length > 0 && rows.every((r) => !r.status) ? rows[0]!.error : null);
    } catch (e) { setStatusRows(null); setStatusError(errorMessage(e, "Could not load entry status")); }
    finally { setStatusLoading(false); }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const s = await loadMarksSnapshot();
      setSnap(s); setError(null);
      void loadStatus(s);
    } catch (e) { setSnap(null); setError(errorMessage(e, "Could not load marks data")); }
    finally { setLoading(false); }
  }, [loadStatus]);
  useEffect(() => { void load(); }, [load]);
  const changed = useCallback(() => { invalidateMarks(); void load(); }, [load]);

  const selectTab = (k: Key) => {
    if (dirty && !window.confirm("You have unsaved marks. Leave without saving?")) return;
    setDirty(false);
    navigate(URL_FOR[k]);
  };

  /* Card unit: ASSESSMENTS (one subject for one class and component), because that is what the server tracks. */
  const ok = (statusRows ?? []).filter((r) => r.status);
  const failed = (statusRows ?? []).length - ok.length;
  const pending = ok.filter((r) => r.status!.entered === 0 && !r.status!.lock.locked).length;
  const inProgress = ok.filter((r) => r.status!.entered > 0 && r.status!.submitted === 0 && !r.status!.lock.locked).length;
  const submitted = ok.filter((r) => r.status!.submitted > 0 && !r.status!.lock.locked).length;
  const locked = ok.filter((r) => r.status!.lock.locked).length;
  const kpiLoading = !statusRows && !statusError && (loading || statusLoading);
  const kpiError = snap ? statusError : error;
  const unit = (n: string) => `${n}${failed ? ` (${failed} unavailable)` : ""}`;

  return (
    <NdaPageShell crumbs={["Marks Management", TABS.find((t) => t.id === active)!.crumb]}>
      <NdaHero icon={<Award />} title="Marks Management & Entry System" subtitle="Enter, validate, submit and manage cadet marks for all authorized assessments and examinations." />
      <NdaKpiRow loading={kpiLoading} error={kpiError} onRetry={changed} cards={[
        { title: "Pending Entry", value: pending, sub: unit("Assessments, none entered"), icon: <PenLine strokeWidth={1.8} />, iconBg: "bg-[#7A1526]", tint: "bg-white" },
        { title: "In Progress", value: inProgress, sub: unit("Assessments, drafting"), icon: <RefreshCw strokeWidth={1.8} />, iconBg: "bg-[#1E4E8C]", tint: "bg-[#F6F9FE]" },
        { title: "Submitted", value: submitted, sub: unit("Assessments submitted"), icon: <Send strokeWidth={1.8} />, iconBg: "bg-[#B87A28]", tint: "bg-[#FFFAF0]" },
        { title: "Locked", value: locked, sub: unit("Assessments locked"), icon: <Lock strokeWidth={1.8} />, iconBg: "bg-[#237844]", tint: "bg-[#F5FBF7]" },
      ]} />
      <NdaTabs label="Marks management sections" tabs={TABS} active={active} onSelect={selectTab} />

      {active === "entry" && (
        <EntryWorkspace snap={snap} loading={loading} error={error} onRetry={changed} onChanged={changed} onDirtyChange={setDirty}
          canEnter={can("marks.enter") || can("marks.enter_admin")} canEnterAdmin={can("marks.enter_admin")} canSubmit={can("marks.submit") || can("marks.enter_admin")} canCorrect={can("marks.correct")} />
      )}
      {active === "status" && <EntryStatusView rows={statusRows} loading={loading || statusLoading} error={snap ? statusError : error} onRetry={changed} />}
      {active === "corrections" && <CorrectionsView canView={can("marks.correct") || can("marks.correct_approve")} canApprove={can("marks.correct_approve")} />}
      {active === "locks" && <LocksView snap={snap} canView={can("marks.lock") || can("marks.unlock")} canLock={can("marks.lock")} canUnlock={can("marks.unlock")} onChanged={changed} />}
      {active === "audit" && <AuditView snap={snap} />}
    </NdaPageShell>
  );
};

export default MarksManagementPage;
