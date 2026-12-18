import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Upload, Download, Search, RotateCcw, Eye, Edit2, ArrowUp, ArrowDown, ArrowUpDown, Users, X } from "lucide-react";
import type { DerivedRole, FacultyRow, FacultySnapshot } from "../types/faculty.types";
import { createFaculty, updateFaculty } from "../services/faculty.service";
import { errorMessage } from "../../../lib/api";
import {
  CadetLikeAvatar, EmptyState, FieldLabel, NotConfigured, Overlay, Pager, StatusPill, Summary, downloadCsv,
  ghostBtn, iconBtn, inputCls, primaryBtn,
} from "../../../components/NdaUi";
import { BulkFacultyImportModal } from "./BulkFacultyImportModal";

interface Props {
  snap: FacultySnapshot | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onChanged: () => void;
  canManage: boolean;
  canAssign: boolean;
  canAccounts: boolean;
}

type SortKey = "employeeNo" | "fullName" | "department" | "designation";
const ROLE_STYLE: Record<DerivedRole, string> = {
  Instructor: "bg-[#FBF3DF] border-[#E6D3A6] text-[#6B4E12]",
  "Course OIC": "bg-[#E8EEF9] border-[#D2DEF2] text-[#1E4E8C]",
  HoF: "bg-[#F5E6EA] border-[#E5C3CB] text-[#7A1526]",
};
export const RoleBadge: React.FC<{ role: DerivedRole }> = ({ role }) => (
  <span className={`inline-block px-2.5 py-0.5 rounded-md border text-[11.5px] font-semibold ${ROLE_STYLE[role]}`}>{role}</span>
);

const deptText = (f: FacultyRow) => f.departments.map((d) => d.name).join(", ");

/* ───────────── add / edit form ───────────── */
const FacultyForm: React.FC<{ snap: FacultySnapshot; row: FacultyRow | null; onClose: () => void; onSaved: (m: string) => void }> = ({ snap, row, onClose, onSaved }) => {
  const [v, setV] = useState({
    fullName: row?.fullName ?? "", employeeNo: row?.employeeNo ?? "", rank: row?.rank ?? "", designation: row?.designation ?? "",
    email: row?.email ?? "", phone: row?.phone ?? "", qualifications: row?.qualifications ?? "", specialization: row?.specialization ?? "",
  });
  const [deptIds, setDeptIds] = useState<string[]>(row?.departments.map((d) => d.id) ?? []);
  const [active, setActive] = useState(row?.active ?? true);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => setV((p) => ({ ...p, [k]: e.target.value }));
  const designations = useMemo(() => [...new Set(snap.faculty.map((f) => f.designation).filter(Boolean) as string[])].sort(), [snap]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    const fe: Record<string, string> = {};
    if (!v.fullName.trim()) fe.fullName = "Full name is required";
    if (v.email.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email.trim())) fe.email = "Enter a valid e-mail address";
    setErrs(fe);
    if (Object.keys(fe).length) return;
    setBusy(true);
    try {
      const body = { ...v, departmentIds: deptIds, active };
      if (row) await updateFaculty(row.id, body);
      else await createFaculty(body);
      onSaved(row ? `${v.fullName.trim()} updated.` : `${v.fullName.trim()} added to the directory.`);
    } catch (ex) {
      setErr(errorMessage(ex, "Could not save the instructor"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Overlay side wide title={row ? `Edit Instructor · ${row.fullName}` : "Add Instructor"} subtitle="Faculty profile and department" onClose={onClose}
      footer={<><button type="button" className={ghostBtn} onClick={onClose}>Cancel</button><button type="submit" form="faculty-form" disabled={busy} className={primaryBtn}>{busy ? "Saving…" : row ? "Save changes" : "Add instructor"}</button></>}>
      <form id="faculty-form" onSubmit={submit} noValidate className="space-y-4">
        {err && <div role="alert" className="p-3 rounded-lg bg-[#FCE8E6] border border-[#FAD2CF] text-xs text-[#B3261E]">{err}</div>}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="sm:col-span-2"><FieldLabel label="Full name *" error={errs.fullName}><input className={inputCls} value={v.fullName} maxLength={160} onChange={set("fullName")} /></FieldLabel></div>
          <FieldLabel label="Employee ID" hint="Unique. A duplicate is rejected."><input className={`${inputCls} font-mono`} value={v.employeeNo} maxLength={40} onChange={set("employeeNo")} /></FieldLabel>
          <FieldLabel label="Rank"><input className={inputCls} value={v.rank} maxLength={60} onChange={set("rank")} /></FieldLabel>
          <FieldLabel label="Designation" hint="Free text; suggestions come from existing records.">
            <input className={inputCls} list="designation-list" value={v.designation} maxLength={80} onChange={set("designation")} />
            <datalist id="designation-list">{designations.map((d) => <option key={d} value={d} />)}</datalist>
          </FieldLabel>
          <FieldLabel label="Phone"><input className={inputCls} value={v.phone} maxLength={30} onChange={set("phone")} /></FieldLabel>
          <div className="sm:col-span-2"><FieldLabel label="E-mail" error={errs.email}><input className={inputCls} type="email" value={v.email} maxLength={160} onChange={set("email")} /></FieldLabel></div>
          <FieldLabel label="Qualifications"><input className={inputCls} value={v.qualifications} maxLength={300} onChange={set("qualifications")} /></FieldLabel>
          <FieldLabel label="Specialization"><input className={inputCls} value={v.specialization} maxLength={160} onChange={set("specialization")} /></FieldLabel>
        </div>
        <fieldset>
          <legend className="text-[11.5px] font-semibold text-[#6B5B51] mb-1">Departments</legend>
          {snap.departments.length === 0 ? <p className="text-xs text-[#8A5300] p-2 rounded bg-[#FEF7E0]">No departments are defined in the masters.</p> : (
            <div className="grid grid-cols-2 gap-1.5 max-h-40 overflow-y-auto p-2 rounded-lg border border-[#E8DDCE] bg-[#FCF9F5]">
              {snap.departments.map((d) => (
                <label key={d.id} className="flex items-center gap-2 text-[13px]">
                  <input type="checkbox" className="accent-[#7A1526]" checked={deptIds.includes(d.id)} onChange={(e) => setDeptIds((p) => (e.target.checked ? [...p, d.id] : p.filter((x) => x !== d.id)))} />{d.name}
                </label>
              ))}
            </div>
          )}
        </fieldset>
        {row && <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" className="accent-[#7A1526]" checked={active} onChange={(e) => setActive(e.target.checked)} /> Active</label>}
      </form>
    </Overlay>
  );
};

/* ───────────── profile drawer ───────────── */
const Profile: React.FC<{ f: FacultyRow; props: Props; onClose: () => void; onEdit: () => void }> = ({ f, props, onClose, onEdit }) => {
  const nav = useNavigate();
  const row = (l: string, val: React.ReactNode) => <div className="min-w-0"><dt className="text-[10.5px] uppercase tracking-wider font-semibold text-[#8C7A6B]">{l}</dt><dd className="text-[13px] font-medium break-words">{val || <NotConfigured>Not recorded</NotConfigured>}</dd></div>;
  const sect = (t: string, c: React.ReactNode) => <section><h3 className="text-[11px] font-bold uppercase tracking-wider text-[#7A1526] mb-2">{t}</h3>{c}</section>;
  const supervisory = f.classes.filter((c) => c.role !== "INSTRUCTOR");
  return (
    <Overlay side wide title="Instructor Profile" onClose={onClose}
      footer={<>
        {props.canManage && <button type="button" className={primaryBtn} onClick={onEdit}><Edit2 className="w-3.5 h-3.5" />Edit profile</button>}
        {props.canAssign && <button type="button" className={ghostBtn} onClick={() => nav(`/faculty/subject-assignments?faculty=${f.id}`)}>Manage assignments</button>}
        {props.canAccounts && <button type="button" className={ghostBtn} onClick={() => nav("/faculty/accounts")}>Manage account</button>}
      </>}>
      <div className="space-y-5">
        <div className="flex items-start gap-4">
          <CadetLikeAvatar name={f.fullName} size={72} />
          <div className="min-w-0">
            <h3 className="font-serif font-bold text-lg leading-snug">{f.rank ? `${f.rank} ` : ""}{f.fullName}</h3>
            <p className="font-mono text-[13px] font-semibold text-[#7A1526]">{f.employeeNo ?? "No employee ID"}</p>
            <div className="mt-1.5 flex gap-2 flex-wrap"><StatusPill active={f.active} /><RoleBadge role={f.role} /></div>
          </div>
        </div>
        <dl className="grid grid-cols-2 gap-3 bg-[#FCF9F5] border border-[#E8DDCE] rounded-xl p-3.5">
          {row("Department", deptText(f))}
          {row("Designation", f.designation)}
          {row("E-mail", f.email)}
          {row("Phone", f.phone)}
          {row("Qualifications", f.qualifications)}
          {row("Specialization", f.specialization)}
        </dl>
        {sect("Subject assignments", f.subjects.length === 0 ? <p className="text-[12.5px] text-[#6B5B51]">No active subject assignments.</p> : (
          <ul className="space-y-1.5">{f.subjects.map((s) => <li key={s.id} className="text-[13px] bg-[#FCF9F5] border border-[#E8DDCE] rounded-lg px-3 py-1.5"><strong>{s.subjectCode}</strong> {s.subjectName}<span className="block text-[11.5px] text-[#6B5B51]">{s.classCode}{s.courseCode ? ` · ${s.courseCode}` : ""}{s.streamName ? ` · ${s.streamName}` : ""}</span></li>)}</ul>
        ))}
        {sect("Class responsibilities", f.classes.length === 0 ? <p className="text-[12.5px] text-[#6B5B51]">No active class assignments.</p> : (
          <ul className="space-y-1.5">{f.classes.map((c) => <li key={c.id} className="text-[13px] bg-[#FCF9F5] border border-[#E8DDCE] rounded-lg px-3 py-1.5 flex justify-between"><span><strong>{c.classCode}</strong> {c.className}</span><RoleBadge role={c.role === "HOF" ? "HoF" : c.role === "COURSE_OIC" ? "Course OIC" : "Instructor"} /></li>)}</ul>
        ))}
        {supervisory.length === 0 && <p className="text-[12px] text-[#6B5B51]">No HoF or Course OIC responsibility.</p>}
        {sect("Login account", f.username ? <dl className="grid grid-cols-2 gap-3 bg-[#FCF9F5] border border-[#E8DDCE] rounded-xl p-3.5">{row("Username", f.username)}{row("Account status", f.accountStatus?.replace(/_/g, " "))}</dl> : <p className="text-[12.5px] text-[#6B5B51]">No login account is linked to this person.</p>)}
      </div>
    </Overlay>
  );
};

/* ───────────── directory ───────────── */
export const FacultyDirectory: React.FC<Props> = (props) => {
  const { snap, loading, error } = props;
  const [q, setQ] = useState("");
  const [text, setText] = useState("");
  const [f, setF] = useState({ department: "ALL", stream: "ALL", course: "ALL", role: "ALL", status: "ALL" });
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" }>({ key: "fullName", dir: "asc" });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [form, setForm] = useState<{ row: FacultyRow | null } | null>(null);
  const [view, setView] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (text.trim() === q) return;
    const t = setTimeout(() => { setQ(text.trim()); setPage(1); }, 300);
    return () => clearTimeout(t);
  }, [text, q]);

  const rows = useMemo(() => {
    if (!snap) return [];
    const needle = q.toLowerCase();
    let out = snap.faculty.filter((x) => {
      if (needle && !(`${x.fullName} ${x.employeeNo ?? ""} ${deptText(x)}`.toLowerCase().includes(needle))) return false;
      if (f.department !== "ALL" && !x.departments.some((d) => d.id === f.department)) return false;
      if (f.stream !== "ALL" && !x.streamIds.includes(f.stream)) return false;
      if (f.course !== "ALL" && !x.courseIds.includes(f.course)) return false;
      if (f.role !== "ALL" && x.role !== f.role) return false;
      if (f.status !== "ALL" && x.active !== (f.status === "ACTIVE")) return false;
      return true;
    });
    const val = (x: FacultyRow) => (sort.key === "employeeNo" ? x.employeeNo ?? "" : sort.key === "fullName" ? x.fullName : sort.key === "department" ? deptText(x) : x.designation ?? "");
    out = [...out].sort((a, b) => val(a).localeCompare(val(b), undefined, { numeric: true, sensitivity: "base" }) * (sort.dir === "asc" ? 1 : -1));
    return out;
  }, [snap, q, f, sort]);

  useEffect(() => { setSelected(new Set()); }, [q, f, sort, page, pageSize]);
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const pg = Math.min(page, totalPages);
  const pageRows = rows.slice((pg - 1) * pageSize, pg * pageSize);
  const filtered = !!q || Object.values(f).some((x) => x !== "ALL");
  const setFilter = (k: keyof typeof f, val: string) => { setF((p) => ({ ...p, [k]: val })); setPage(1); };
  const reset = () => { setText(""); setQ(""); setF({ department: "ALL", stream: "ALL", course: "ALL", role: "ALL", status: "ALL" }); setPage(1); };
  const viewing = snap?.faculty.find((x) => x.id === view) ?? null;

  const header = (label: string, key?: SortKey) => {
    if (!key) return label;
    const on = sort.key === key;
    const Icon = !on ? ArrowUpDown : sort.dir === "asc" ? ArrowUp : ArrowDown;
    return <button type="button" aria-label={`Sort by ${label}`} className="inline-flex items-center gap-1 uppercase tracking-wider font-semibold hover:text-[#D4AF37]" onClick={() => setSort((s) => ({ key, dir: s.key === key && s.dir === "asc" ? "desc" : "asc" }))}>{label}<Icon className={`w-3 h-3 ${on ? "text-[#D4AF37]" : "opacity-60"}`} /></button>;
  };

  const exportCsv = () => {
    const src = selected.size ? rows.filter((r) => selected.has(r.id)) : rows;
    downloadCsv("nda_faculty", ["Employee ID", "Name", "Rank", "Department", "Designation", "Role", "Subjects", "Classes", "Status", "E-mail", "Phone"],
      src.map((r) => [r.employeeNo, r.fullName, r.rank, deptText(r), r.designation, r.role, r.subjects.map((s) => s.subjectCode).join("; "), [...new Set([...r.subjects.map((s) => s.classCode), ...r.classes.map((c) => c.classCode)])].join("; "), r.active ? "Active" : "Inactive", r.email, r.phone]));
  };

  const cols = 11;
  const allChecked = pageRows.length > 0 && selected.size === pageRows.length;
  return (
    <section className="rounded-xl border border-[#E8DDCE] bg-white shadow-[0_2px_10px_rgba(61,13,25,0.06)] overflow-hidden">
      <div className="px-4 sm:px-5 pt-4 pb-4 border-b border-[#E8DDCE]">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#FBF3DF] border border-[#E6D3A6] text-[#7A1526] flex items-center justify-center shrink-0"><Users className="w-5 h-5" /></div>
            <div>
              <h2 className="font-serif font-bold text-lg text-[#231A17] leading-tight">Instructor Directory</h2>
              <p className="text-[12.5px] text-[#6B5B51]">View, search and manage faculty profiles, departments and academic roles.</p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {props.canManage && <button type="button" className={primaryBtn} onClick={() => snap && setForm({ row: null })} disabled={!snap}><Plus className="w-4 h-4" strokeWidth={2.4} />Add Instructor</button>}
            {props.canManage && <button type="button" className={ghostBtn} onClick={() => setImportOpen(true)}><Upload className="w-3.5 h-3.5 text-[#7A1526]" />Import</button>}
            <button type="button" className={ghostBtn} onClick={exportCsv} disabled={rows.length === 0} title={selected.size ? "Export selected rows" : "Export all rows matching the filters"}><Download className="w-3.5 h-3.5 text-[#7A1526]" />Export</button>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 min-[1500px]:grid-cols-6 gap-3 items-end">
          <FieldLabel label="Department"><select className={inputCls} value={f.department} onChange={(e) => setFilter("department", e.target.value)}><option value="ALL">All Departments</option>{snap?.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></FieldLabel>
          <FieldLabel label="Academic stream"><select className={inputCls} value={f.stream} onChange={(e) => setFilter("stream", e.target.value)}><option value="ALL">All Streams</option>{snap?.streams.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></FieldLabel>
          <FieldLabel label="Course / batch"><select className={inputCls} value={f.course} onChange={(e) => setFilter("course", e.target.value)}><option value="ALL">All Courses</option>{snap?.courses.filter((c) => f.stream === "ALL" || c.streamId === f.stream).map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}</select></FieldLabel>
          <FieldLabel label="Role"><select className={inputCls} value={f.role} onChange={(e) => setFilter("role", e.target.value)}><option value="ALL">All Roles</option><option>Instructor</option><option>Course OIC</option><option>HoF</option></select></FieldLabel>
          <FieldLabel label="Status"><select className={inputCls} value={f.status} onChange={(e) => setFilter("status", e.target.value)}><option value="ALL">All Statuses</option><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option></select></FieldLabel>
          <div className="col-span-2 md:col-span-1 flex gap-2 items-end">
            <div className="relative flex-1 min-w-0"><Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8C7A6B]" aria-hidden="true" /><input type="search" aria-label="Search instructors" placeholder="Name, Employee ID, Department…" className={`${inputCls} pl-8`} value={text} onChange={(e) => setText(e.target.value)} /></div>
            <button type="button" className={`${ghostBtn} !px-2.5`} onClick={reset} aria-label="Reset filters" title="Reset filters"><RotateCcw className="w-3.5 h-3.5" /></button>
          </div>
        </div>
        {snap?.truncated && <p className="mt-2 text-[11.5px] text-[#8A5300]">The server returns at most 500 assignment records; assignment columns may be incomplete.</p>}
      </div>

      {notice && <div role="status" className="px-5 py-2 text-[12.5px] bg-[#E6F4EA] text-[#137333] flex justify-between">{notice}<button type="button" aria-label="Dismiss" onClick={() => setNotice(null)}><X className="w-3.5 h-3.5" /></button></div>}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[1040px] text-left text-[13px] text-[#231A17] border-collapse">
          <thead>
            <tr className="bg-[#50131E] text-[#FAF6EE] text-[11.5px] uppercase tracking-wider font-semibold">
              <th className="py-3 pl-4 pr-2 w-10"><input type="checkbox" aria-label="Select all rows" className="accent-[#C5A059]" checked={allChecked} disabled={!pageRows.length} onChange={() => setSelected(allChecked ? new Set() : new Set(pageRows.map((r) => r.id)))} /></th>
              <th className="py-3 px-3">{header("Emp ID", "employeeNo")}</th>
              <th className="py-3 px-2 w-14">Photo</th>
              <th className="py-3 px-3">{header("Name", "fullName")}</th>
              <th className="py-3 px-3">{header("Department", "department")}</th>
              <th className="py-3 px-3">{header("Designation", "designation")}</th>
              <th className="py-3 px-3">Subjects</th>
              <th className="py-3 px-3">Classes</th>
              <th className="py-3 px-3">Role</th>
              <th className="py-3 px-3">Status</th>
              <th className="py-3 px-3 text-center">Actions</th>
            </tr>
          </thead>
          <tbody aria-busy={loading}>
            {loading && !snap ? Array.from({ length: 6 }).map((_, i) => <tr key={i}><td colSpan={cols} className="px-4 py-3"><div className="h-7 rounded bg-[#F1E9DD] animate-pulse" /></td></tr>)
              : error || pageRows.length === 0 ? <tr><td colSpan={cols}><EmptyState noun="instructors" error={error} onRetry={props.onRetry} filtered={filtered} /></td></tr>
              : pageRows.map((r, i) => {
                const subj = [...new Set(r.subjects.map((s) => s.subjectName || s.subjectCode))];
                const cls = [...new Set([...r.subjects.map((s) => s.classCode), ...r.classes.map((c) => c.classCode)])];
                return (
                  <tr key={r.id} onClick={() => setView(r.id)} className={`h-[54px] border-b border-[#F0E6D8] cursor-pointer hover:bg-[#F8F0E2] ${i % 2 ? "bg-[#FCF9F5]" : "bg-white"}`}>
                    <td className="pl-4 pr-2" onClick={(e) => e.stopPropagation()}><input type="checkbox" aria-label={`Select ${r.fullName}`} className="accent-[#7A1526]" checked={selected.has(r.id)} onChange={() => setSelected((p) => { const n = new Set(p); if (n.has(r.id)) n.delete(r.id); else n.add(r.id); return n; })} /></td>
                    <td className="px-3 font-mono tabular-nums whitespace-nowrap">{r.employeeNo ?? <NotConfigured>—</NotConfigured>}</td>
                    <td className="px-2"><CadetLikeAvatar name={r.fullName} /></td>
                    <td className="px-3 font-semibold whitespace-nowrap">{r.rank ? <span className="font-normal text-[#6B5B51]">{r.rank} </span> : null}{r.fullName}</td>
                    <td className="px-3 whitespace-nowrap">{r.departments.length ? <Summary items={r.departments.map((d) => d.name)} /> : <NotConfigured>Not assigned</NotConfigured>}</td>
                    <td className="px-3 whitespace-nowrap">{r.designation ?? <NotConfigured>Not assigned</NotConfigured>}</td>
                    <td className="px-3 max-w-[200px] truncate"><Summary items={subj} empty="Not assigned" /></td>
                    <td className="px-3 whitespace-nowrap"><Summary items={cls} empty="Not assigned" max={3} /></td>
                    <td className="px-3"><RoleBadge role={r.role} /></td>
                    <td className="px-3"><StatusPill active={r.active} /></td>
                    <td className="px-3 text-center whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                      <button type="button" className={iconBtn} title="View" aria-label={`View ${r.fullName}`} onClick={() => setView(r.id)}><Eye className="w-4 h-4" /></button>
                      {props.canManage && <button type="button" className={iconBtn} title="Edit" aria-label={`Edit ${r.fullName}`} onClick={() => setForm({ row: r })}><Edit2 className="w-4 h-4" /></button>}
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>
      <Pager page={pg} pageSize={pageSize} total={rows.length} totalPages={totalPages} noun="instructors" onPage={setPage} onPageSize={(n) => { setPageSize(n); setPage(1); }} />

      {form && snap && <FacultyForm snap={snap} row={form.row} onClose={() => setForm(null)} onSaved={(m) => { setForm(null); setNotice(m); props.onChanged(); }} />}
      {viewing && !form && <Profile f={viewing} props={props} onClose={() => setView(null)} onEdit={() => { setForm({ row: viewing }); setView(null); }} />}
      <BulkFacultyImportModal isOpen={importOpen} onClose={() => setImportOpen(false)} onSuccess={props.onChanged} />
    </section>
  );
};
