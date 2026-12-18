import React, { useCallback, useEffect, useState } from "react";
import { ScrollText } from "lucide-react";
import { NdaPageShell, NdaHero } from "../../components/NdaPageShell";
import { apiRequest, errorMessage } from "../../lib/api";

interface AuditEvent { id: string; at: string; actorUsername: string | null; action: string; entityType: string; entityId: string | null; reason: string | null }
interface Page { items: AuditEvent[]; total: number; page: number; pageSize: number }

const PAGE_SIZE = 25;

/** Result-processing audit trail. The server restricts this view to result-related entities (no security, account or backup events). */
export const ResultAuditPage: React.FC = () => {
  const [q, setQ] = useState("");
  const [applied, setApplied] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Page | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
      if (applied) qs.set("q", applied);
      setData(await apiRequest<Page>(`/api/v1/admin/audit-events?${qs}`));
      setError(null);
    } catch (e) {
      setError(errorMessage(e, "The audit trail could not be loaded"));
    } finally {
      setLoading(false);
    }
  }, [page, applied]);
  useEffect(() => { void load(); }, [load]);

  const pages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;
  return (
    <NdaPageShell crumbs={["Result Audit"]}>
      <NdaHero icon={<ScrollText className="w-6 h-6 text-[#F0BE48]" />} title="Result Audit" subtitle="Who changed what in marks, locks, grading, compilation, moderation and publication" />
      <form className="flex gap-2 mb-4" onSubmit={(e) => { e.preventDefault(); setPage(1); setApplied(q.trim()); }}>
        <input aria-label="Search audit events" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by user, action or reason" className="h-10 w-full max-w-md rounded-lg border border-[#D9CBB8] bg-white px-3 text-sm" />
        <button type="submit" className="h-10 px-4 rounded-lg bg-[#761C2C] text-white text-sm font-semibold">Search</button>
      </form>
      {error && <div role="alert" className="mb-3 rounded-lg border border-red-300 bg-red-50 text-red-800 text-sm p-3">{error}</div>}
      <div className="overflow-x-auto rounded-xl border border-[#E8DDCE] bg-white">
        <table className="w-full text-sm">
          <thead className="bg-[#F6EFE4] text-left text-[12px] uppercase tracking-wide text-[#6E5B4E]">
            <tr><th className="px-3 py-2">When</th><th className="px-3 py-2">User</th><th className="px-3 py-2">Action</th><th className="px-3 py-2">Record</th><th className="px-3 py-2">Reason</th></tr>
          </thead>
          <tbody>
            {data?.items.map((e) => (
              <tr key={e.id} className="border-t border-[#EFE6D8]">
                <td className="px-3 py-2 whitespace-nowrap">{new Date(e.at).toLocaleString()}</td>
                <td className="px-3 py-2">{e.actorUsername ?? "system"}</td>
                <td className="px-3 py-2 font-mono text-[12px]">{e.action}</td>
                <td className="px-3 py-2">{e.entityType}</td>
                <td className="px-3 py-2 text-[#6E5B4E]">{e.reason ?? "—"}</td>
              </tr>
            ))}
            {!loading && data && data.items.length === 0 && <tr><td colSpan={5} className="px-3 py-6 text-center text-[#7C6E65]">No result-processing events recorded.</td></tr>}
            {loading && <tr><td colSpan={5} className="px-3 py-6 text-center text-[#7C6E65]">Loading…</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between mt-3 text-sm text-[#6E5B4E]">
        <span>{data ? `${data.total} event${data.total === 1 ? "" : "s"}` : ""}</span>
        <div className="flex gap-2 items-center">
          <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className="px-3 py-1.5 rounded-lg border border-[#D9CBB8] disabled:opacity-40">Previous</button>
          <span>Page {page} of {pages}</span>
          <button type="button" disabled={page >= pages} onClick={() => setPage(page + 1)} className="px-3 py-1.5 rounded-lg border border-[#D9CBB8] disabled:opacity-40">Next</button>
        </div>
      </div>
    </NdaPageShell>
  );
};
