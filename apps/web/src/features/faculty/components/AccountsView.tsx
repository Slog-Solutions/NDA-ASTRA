import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ShieldCheck, Search, RotateCcw, X, KeyRound, UserPlus, Copy } from "lucide-react";
import type { FacultySnapshot, RoleOption, UserAccount } from "../types/faculty.types";
import { createLogin, fetchAccounts, fetchRoles, resetCredentials, setAccountRoles, setAccountStatus } from "../services/faculty.service";
import { errorMessage } from "../../../lib/api";
import { EmptyState, FieldLabel, NotConfigured, Overlay, Pager, ghostBtn, inputCls, primaryBtn } from "../../../components/NdaUi";

interface Perms { read: boolean; manage: boolean; reset: boolean; roles: boolean; createLogin: boolean }
interface Props { snap: FacultySnapshot | null; perms: Perms; onChanged: () => void }

const STATUS: Record<string, { label: string; cls: string }> = {
  ACTIVE: { label: "Active", cls: "bg-[#E6F4EA] text-[#137333] border-[#CEEAD6]" },
  PENDING_PASSWORD_CHANGE: { label: "Password change pending", cls: "bg-[#FEF7E0] text-[#8A5300] border-[#FEEFC3]" },
  DISABLED: { label: "Disabled", cls: "bg-[#F1F1F1] text-[#555] border-[#DDD]" },
  LOCKED: { label: "Locked", cls: "bg-[#FCE8E6] text-[#B3261E] border-[#FAD2CF]" },
};
const Pill: React.FC<{ s: string }> = ({ s }) => {
  const x = STATUS[s] ?? { label: s.replace(/_/g, " "), cls: "bg-gray-100 text-gray-700 border-gray-200" };
  return <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold border whitespace-nowrap ${x.cls}`}>{x.label}</span>;
};

/** Shows a temporary password once. It lives only in this component's state and is cleared on close. */
const OneTime: React.FC<{ title: string; username?: string; secret: string; onClose: () => void }> = ({ title, username, secret, onClose }) => {
  const [copied, setCopied] = useState(false);
  return (
    <Overlay title={title} subtitle="Shown once. It is not stored and not sent anywhere." onClose={onClose} footer={<button type="button" className={primaryBtn} onClick={onClose}>I have noted it</button>}>
      <div className="space-y-3">
        {username && <p className="text-[13px]">Username: <strong className="font-mono">{username}</strong></p>}
        <div className="flex items-center gap-2">
          <code className="flex-1 px-3 py-2 rounded-lg bg-[#FCF9F5] border border-[#E0D3C1] font-mono text-[15px] select-all tracking-wide">{secret}</code>
          <button type="button" className={ghostBtn} onClick={() => { void navigator.clipboard?.writeText(secret).then(() => setCopied(true)); }}><Copy className="w-3.5 h-3.5" />{copied ? "Copied" : "Copy"}</button>
        </div>
        <p className="text-[12px] text-[#6B5B51]">Hand this over through an approved channel. The user must set a new password at first sign-in. Closing this window destroys it; a new one needs another reset.</p>
      </div>
    </Overlay>
  );
};

export const AccountsView: React.FC<Props> = ({ snap, perms, onChanged }) => {
  const [accounts, setAccounts] = useState<UserAccount[] | null>(null);
  const [roles, setRoles] = useState<RoleOption[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [notice, setNotice] = useState<string | null>(null);
  const [secret, setSecret] = useState<{ title: string; username?: string; value: string } | null>(null);
  const [dlg, setDlg] = useState<null | { kind: "status" | "roles" | "reset" | "login"; user?: UserAccount; facultyId?: string; facultyName?: string }>(null);
  const [busy, setBusy] = useState(false);
  const [dErr, setDErr] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [username, setUsername] = useState("");
  const [picked, setPicked] = useState<string[]>([]);

  const load = useCallback(async () => {
    if (!perms.read) return;
    try {
      const [a, r] = await Promise.all([fetchAccounts(), fetchRoles().catch(() => [] as RoleOption[])]);
      setAccounts(a); setRoles(r); setError(null);
    } catch (e) { setAccounts([]); setError(errorMessage(e, "Could not load accounts")); }
  }, [perms.read]);
  useEffect(() => { void load(); }, [load]);

  const rows = useMemo(() => (accounts ?? []).filter((u) => {
    const n = q.trim().toLowerCase();
    if (n && !`${u.displayName} ${u.username} ${u.employeeId ?? ""}`.toLowerCase().includes(n)) return false;
    return status === "ALL" || u.status === status;
  }), [accounts, q, status]);
  const withoutLogin = (snap?.faculty ?? []).filter((f) => !f.userId && f.active);
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const pg = Math.min(page, totalPages);

  const close = () => { setDlg(null); setDErr(null); setReason(""); setUsername(""); setBusy(false); };
  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setDErr(null);
    try { await fn(); close(); await load(); onChanged(); } catch (e) { setDErr(errorMessage(e, "Request failed")); setBusy(false); }
  };

  if (!perms.read) {
    return <section className="rounded-xl border border-[#E8DDCE] bg-white p-10 text-center"><ShieldCheck className="w-8 h-8 mx-auto mb-2 text-[#B8A99A]" /><p className="font-semibold">You do not have permission to view user accounts.</p><p className="text-xs text-[#6B5B51] mt-1">Account management is limited to users with the account-read permission.</p></section>;
  }

  return (
    <section className="rounded-xl border border-[#E8DDCE] bg-white shadow-[0_2px_10px_rgba(61,13,25,0.06)] overflow-hidden">
      <div className="px-4 sm:px-5 pt-4 pb-4 border-b border-[#E8DDCE]">
        <div className="flex items-center gap-3 mb-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#FBF3DF] border border-[#E6D3A6] text-[#7A1526] flex items-center justify-center"><ShieldCheck className="w-5 h-5" /></div>
          <div><h2 className="font-serif font-bold text-lg leading-tight">User Accounts &amp; Roles</h2><p className="text-[12.5px] text-[#6B5B51]">Login accounts linked to faculty. Account control is separate from academic approval authority; roles cannot be raised above your own.</p></div>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1"><Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8C7A6B]" aria-hidden="true" /><input type="search" aria-label="Search accounts" placeholder="Name, username or employee ID…" className={`${inputCls} pl-8`} value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} /></div>
          <select aria-label="Account status" className={`${inputCls} sm:w-56`} value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}><option value="ALL">All statuses</option><option value="ACTIVE">Active</option><option value="PENDING_PASSWORD_CHANGE">Password change pending</option><option value="DISABLED">Disabled</option><option value="LOCKED">Locked</option></select>
          <button type="button" className={ghostBtn} onClick={() => { setQ(""); setStatus("ALL"); setPage(1); }}><RotateCcw className="w-3.5 h-3.5 text-[#8C7A6B]" />Reset</button>
        </div>
      </div>
      {notice && <div role="status" className="px-5 py-2 text-[12.5px] bg-[#E6F4EA] text-[#137333] flex justify-between">{notice}<button type="button" aria-label="Dismiss" onClick={() => setNotice(null)}><X className="w-3.5 h-3.5" /></button></div>}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px] text-left text-[13px] border-collapse">
          <thead><tr className="bg-[#50131E] text-[#FAF6EE] text-[11.5px] uppercase tracking-wider font-semibold"><th className="py-3 px-3 pl-5">Faculty member</th><th className="py-3 px-3">Username</th><th className="py-3 px-3">Roles</th><th className="py-3 px-3">Status</th><th className="py-3 px-3">Last sign-in</th><th className="py-3 px-3 text-center">Must change password</th><th className="py-3 px-3 text-center">Actions</th></tr></thead>
          <tbody>
            {accounts === null ? Array.from({ length: 5 }).map((_, i) => <tr key={i}><td colSpan={7} className="px-4 py-3"><div className="h-7 rounded bg-[#F1E9DD] animate-pulse" /></td></tr>)
              : error || rows.length === 0 ? <tr><td colSpan={7}><EmptyState noun="accounts" error={error} onRetry={load} filtered={!!q || status !== "ALL"} /></td></tr>
              : rows.slice((pg - 1) * pageSize, pg * pageSize).map((u, i) => (
                <tr key={u.id} className={`h-[54px] border-b border-[#F0E6D8] ${i % 2 ? "bg-[#FCF9F5]" : "bg-white"}`}>
                  <td className="px-3 pl-5 font-semibold">{u.displayName}{u.employeeId && <span className="block text-[11.5px] font-mono font-normal text-[#6B5B51]">{u.employeeId}</span>}</td>
                  <td className="px-3 font-mono">{u.username}</td>
                  <td className="px-3">{u.roles.length ? u.roles.map((r) => <span key={r.code} className="inline-block mr-1 px-2 py-0.5 rounded-md bg-[#FBF3DF] border border-[#E6D3A6] text-[#6B4E12] text-[11.5px] font-semibold">{r.name}</span>) : <NotConfigured>No role</NotConfigured>}</td>
                  <td className="px-3"><Pill s={u.status} /></td>
                  <td className="px-3 whitespace-nowrap">{u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }) : <NotConfigured>Never</NotConfigured>}</td>
                  <td className="px-3 text-center">{u.mustChangePassword ? "Yes" : "No"}</td>
                  <td className="px-3 text-center whitespace-nowrap">
                    {perms.reset && <button type="button" className={`${ghostBtn} !h-7 !px-2 mr-1`} onClick={() => setDlg({ kind: "reset", user: u })}><KeyRound className="w-3 h-3" />Reset</button>}
                    {perms.manage && <button type="button" className={`${ghostBtn} !h-7 !px-2 mr-1`} onClick={() => setDlg({ kind: "status", user: u })}>{u.status === "DISABLED" ? "Enable" : "Disable"}</button>}
                    {perms.roles && <button type="button" className={`${ghostBtn} !h-7 !px-2`} onClick={() => { setPicked(u.roles.map((r) => r.code)); setDlg({ kind: "roles", user: u }); }}>Roles</button>}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      <Pager page={pg} pageSize={pageSize} total={rows.length} totalPages={totalPages} noun="accounts" onPage={setPage} onPageSize={(n) => { setPageSize(n); setPage(1); }} />

      {perms.createLogin && withoutLogin.length > 0 && (
        <div className="border-t border-[#E8DDCE] px-5 py-4 bg-[#FCF9F5]">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#7A1526] mb-2">Active faculty without a login ({withoutLogin.length})</h3>
          <ul className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2 max-h-52 overflow-y-auto">
            {withoutLogin.map((f) => (
              <li key={f.id} className="flex items-center justify-between gap-2 bg-white border border-[#E8DDCE] rounded-lg px-3 py-1.5 text-[13px]">
                <span className="truncate">{f.fullName}{f.employeeNo && <span className="ml-1 font-mono text-[11.5px] text-[#6B5B51]">{f.employeeNo}</span>}</span>
                <button type="button" className={`${ghostBtn} !h-7 !px-2 shrink-0`} onClick={() => setDlg({ kind: "login", facultyId: f.id, facultyName: f.fullName })}><UserPlus className="w-3 h-3" />Create login</button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {dlg?.kind === "reset" && dlg.user && (
        <Overlay title="Reset password" subtitle={`${dlg.user.displayName} · ${dlg.user.username}`} onClose={close}
          footer={<><button type="button" className={ghostBtn} onClick={close}>Cancel</button><button type="button" disabled={busy} className={primaryBtn} onClick={() => run(async () => { const r = await resetCredentials(dlg.user!.id); setSecret({ title: "Temporary password", username: dlg.user!.username, value: r.temporaryPassword }); })}>{busy ? "Resetting…" : "Generate temporary password"}</button></>}>
          {dErr && <div role="alert" className="mb-3 p-3 rounded-lg bg-[#FCE8E6] text-xs text-[#B3261E]">{dErr}</div>}
          <p className="text-[13px]">This replaces the current password, ends all of the person&apos;s sessions and forces a change at next sign-in. Nothing is emailed; you will see the temporary password once.</p>
        </Overlay>
      )}
      {dlg?.kind === "status" && dlg.user && (
        <Overlay title={dlg.user.status === "DISABLED" ? "Enable account" : "Disable account"} subtitle={`${dlg.user.displayName} · ${dlg.user.username}`} onClose={close}
          footer={<><button type="button" className={ghostBtn} onClick={close}>Cancel</button><button type="button" disabled={busy || reason.trim().length < 3} className={primaryBtn} onClick={() => run(async () => { await setAccountStatus(dlg.user!.id, dlg.user!.status === "DISABLED" ? "ACTIVE" : "DISABLED", reason.trim()); setNotice("Account status updated."); })}>{busy ? "Saving…" : "Confirm"}</button></>}>
          {dErr && <div role="alert" className="mb-3 p-3 rounded-lg bg-[#FCE8E6] text-xs text-[#B3261E]">{dErr}</div>}
          <FieldLabel label="Reason (recorded in the audit log) *" hint="At least 3 characters. You cannot change your own account."><textarea className={`${inputCls} !h-20 py-2`} value={reason} onChange={(e) => setReason(e.target.value)} /></FieldLabel>
        </Overlay>
      )}
      {dlg?.kind === "roles" && dlg.user && (
        <Overlay title="Change roles" subtitle={`${dlg.user.displayName} · ${dlg.user.username}`} onClose={close}
          footer={<><button type="button" className={ghostBtn} onClick={close}>Cancel</button><button type="button" disabled={busy} className={primaryBtn} onClick={() => run(async () => { await setAccountRoles(dlg.user!.id, picked); setNotice("Roles updated. The person's sessions were ended so the change applies at next sign-in."); })}>{busy ? "Saving…" : "Save roles"}</button></>}>
          {dErr && <div role="alert" className="mb-3 p-3 rounded-lg bg-[#FCE8E6] text-xs text-[#B3261E]">{dErr}</div>}
          {roles.length === 0 ? <p className="text-[13px] text-[#6B5B51]">The role list could not be loaded.</p> : (
            <div className="space-y-1.5">{roles.map((r) => (
              <label key={r.id} className="flex items-start gap-2 text-[13px] p-2 rounded-lg border border-[#E8DDCE] bg-[#FCF9F5]">
                <input type="checkbox" className="accent-[#7A1526] mt-0.5" checked={picked.includes(r.code)} onChange={(e) => setPicked((p) => (e.target.checked ? [...p, r.code] : p.filter((x) => x !== r.code)))} />
                <span><strong>{r.name}</strong>{r.description && <span className="block text-[11.5px] text-[#6B5B51]">{r.description}</span>}</span>
              </label>
            ))}</div>
          )}
          <p className="mt-3 text-[11.5px] text-[#6B5B51]">The server only allows granting a role whose permissions you already hold, and never lets you change your own roles.</p>
        </Overlay>
      )}
      {dlg?.kind === "login" && (
        <Overlay title="Create login" subtitle={dlg.facultyName} onClose={close}
          footer={<><button type="button" className={ghostBtn} onClick={close}>Cancel</button><button type="button" disabled={busy || !/^[a-z0-9._-]{3,40}$/.test(username.trim().toLowerCase())} className={primaryBtn} onClick={() => run(async () => { const r = await createLogin(dlg.facultyId!, username.trim().toLowerCase()); setSecret({ title: "Login created", username: r.username, value: r.temporaryPassword }); })}>{busy ? "Creating…" : "Create login"}</button></>}>
          {dErr && <div role="alert" className="mb-3 p-3 rounded-lg bg-[#FCE8E6] text-xs text-[#B3261E]">{dErr}</div>}
          <FieldLabel label="Username *" hint="3–40 characters: letters, digits, dot, underscore, hyphen. The account gets the Instructor role and must change its password at first sign-in."><input className={`${inputCls} font-mono`} value={username} onChange={(e) => setUsername(e.target.value)} maxLength={40} /></FieldLabel>
        </Overlay>
      )}
      {secret && <OneTime title={secret.title} username={secret.username} secret={secret.value} onClose={() => setSecret(null)} />}
    </section>
  );
};
