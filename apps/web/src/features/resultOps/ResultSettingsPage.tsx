import React, { useCallback, useEffect, useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { NdaPageShell, NdaHero } from "../../components/NdaPageShell";
import { apiRequest, errorMessage } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";

type Value = boolean | number | string | null | string[] | Record<string, string>;
interface Setting { key: string; value: Value }

/** Result-processing parameters (marks, absentee handling, compilation, results, moderation). Other system settings are not visible here. */
export const ResultSettingsPage: React.FC = () => {
  const { permissions } = useAuth();
  const canEdit = permissions.includes("settings.results");
  const [items, setItems] = useState<Setting[] | null>(null);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await apiRequest<{ items: Setting[] }>("/api/v1/admin/settings");
      setItems(r.items);
      setDraft({});
    } catch (e) {
      setMsg({ kind: "err", text: errorMessage(e, "Settings could not be loaded") });
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const save = async (s: Setting, value: Value) => {
    try {
      await apiRequest(`/api/v1/admin/settings/${encodeURIComponent(s.key)}`, { method: "PUT", body: JSON.stringify({ value }) });
      setMsg({ kind: "ok", text: `${s.key} saved` });
      await load();
    } catch (e) {
      setMsg({ kind: "err", text: errorMessage(e, "The setting could not be saved") });
    }
  };

  return (
    <NdaPageShell crumbs={["Result Settings"]}>
      <NdaHero icon={<SlidersHorizontal className="w-6 h-6 text-[#F0BE48]" />} title="Result Settings" subtitle="Parameters that govern marks entry, compilation, moderation and result release" />
      {msg && <div role={msg.kind === "err" ? "alert" : "status"} className={`mb-3 rounded-lg border p-3 text-sm ${msg.kind === "err" ? "border-red-300 bg-red-50 text-red-800" : "border-emerald-300 bg-emerald-50 text-emerald-800"}`}>{msg.text}</div>}
      <div className="rounded-xl border border-[#E8DDCE] bg-white divide-y divide-[#EFE6D8]">
        {items === null && !msg && <p className="p-4 text-sm text-[#7C6E65]">Loading…</p>}
        {items?.length === 0 && <p className="p-4 text-sm text-[#7C6E65]">No result settings are defined.</p>}
        {items?.map((s) => {
          const scalar = typeof s.value === "boolean" || typeof s.value === "number" || typeof s.value === "string" || s.value === null;
          return (
            <div key={s.key} className="p-3 flex flex-col sm:flex-row sm:items-center gap-2 justify-between">
              <code className="text-[13px] text-[#3D2C28]">{s.key}</code>
              {typeof s.value === "boolean" ? (
                <label className="inline-flex items-center gap-2 text-sm">
                  <input type="checkbox" disabled={!canEdit} checked={s.value} onChange={(e) => void save(s, e.target.checked)} />
                  {s.value ? "On" : "Off"}
                </label>
              ) : scalar ? (
                <div className="flex gap-2">
                  <input aria-label={s.key} disabled={!canEdit} value={draft[s.key] ?? String(s.value ?? "")} onChange={(e) => setDraft({ ...draft, [s.key]: e.target.value })} className="h-9 w-56 rounded-lg border border-[#D9CBB8] px-2 text-sm" />
                  {canEdit && draft[s.key] !== undefined && (
                    <button type="button" className="h-9 px-3 rounded-lg bg-[#761C2C] text-white text-sm" onClick={() => void save(s, typeof s.value === "number" ? Number(draft[s.key]) : draft[s.key]!)}>Save</button>
                  )}
                </div>
              ) : (
                <span className="text-sm text-[#6E5B4E]">{JSON.stringify(s.value)}</span>
              )}
            </div>
          );
        })}
      </div>
    </NdaPageShell>
  );
};
