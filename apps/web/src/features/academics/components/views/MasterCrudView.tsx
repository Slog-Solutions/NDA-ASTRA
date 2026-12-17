import React, { useCallback, useEffect, useRef, useState } from "react";
import { Plus, Search, RotateCcw, Edit2, X } from "lucide-react";
import { apiRequest, errorMessage } from "../../../../lib/api";
import { EmptyState, FieldLabel, NotConfigured, Overlay, Pager, StatusPill, ghostBtn, iconBtn, inputCls, primaryBtn } from "../../../../components/NdaUi";

type Row = Record<string, any>;
type Opt = { value: string; label: string };
interface Lookups { streams: Opt[]; courses: Opt[]; years: Opt[]; semesters: Opt[]; counts: { courses: Map<string, number> | null; squadrons: Map<string, number> | null } }

interface Col { header: string; align?: "center" | "right"; cell: (r: Row, l: Lookups) => React.ReactNode }
interface Field {
  key: string;
  label: string;
  type: "text" | "number" | "date" | "select";
  required?: boolean;
  options?: (l: Lookups) => Opt[];
  emptyLabel?: string;
  hint?: string;
  min?: number;
  max?: number;
  upper?: boolean;
}
export interface MasterSpec {
  path: string;
  title: string;
  subtitle: string;
  noun: string;
  singular: string;
  icon: React.ReactNode;
  hasActive: boolean;
  lookups: ("streams" | "courses" | "years" | "semesters")[];
  counts?: "courses" | "squadrons";
  cols: Col[];
  fields: Field[];
}

const fmtDate = (v?: string | null) => (v ? new Date(v).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : null);
const mono = "font-mono font-semibold text-[#7A1526] whitespace-nowrap";

export const MASTER_SPECS: Record<"years" | "streams" | "courses" | "semesters" | "departments" | "squadrons" | "classes", MasterSpec> = {
  years: {
    path: "academic-years",
    title: "Academic Years",
    subtitle: "Configured academy academic years. Semesters and class allocations link to these years.",
    noun: "academic years",
    singular: "Academic Year",
    icon: null,
    hasActive: false,
    lookups: [],
    cols: [
      { header: "Academic year", cell: (r) => <span className="font-semibold">{r.label}</span> },
      { header: "Starts", cell: (r) => fmtDate(r.startDate) ?? <NotConfigured>Not set</NotConfigured> },
      { header: "Ends", cell: (r) => fmtDate(r.endDate) ?? <NotConfigured>Not set</NotConfigured> },
      {
        header: "Current",
        align: "center",
        cell: (r) =>
          r.isCurrent ? (
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold bg-[#E6F4EA] text-[#137333] border border-[#CEEAD6]">
              Current
            </span>
          ) : (
            <span className="text-xs text-[#8C7A6B]">—</span>
          ),
      },
    ],
    fields: [
      { key: "label", label: "Academic year label", type: "text", required: true, hint: "Example: 2026–2027" },
      { key: "startDate", label: "Start date", type: "date", required: true },
      { key: "endDate", label: "End date", type: "date", required: true },
      {
        key: "isCurrent",
        label: "Set as current academic year",
        type: "select",
        options: () => [
          { value: "true", label: "Yes (Current)" },
          { value: "false", label: "No" },
        ],
      },
    ],
  },
  streams: {
    path: "academic-streams", title: "Academic Streams", subtitle: "Degree streams offered at the Academy. Streams cannot be deleted, only deactivated, because history refers to them.",
    noun: "streams", singular: "Stream", icon: null, hasActive: true, lookups: [],
    cols: [
      { header: "Code", cell: (r) => <span className={mono}>{r.code}</span> },
      { header: "Stream name", cell: (r) => <span className="font-semibold">{r.name}</span> },
    ],
    fields: [
      { key: "code", label: "Code", type: "text", required: true, upper: true },
      { key: "name", label: "Stream name", type: "text", required: true },
    ],
  },
  courses: {
    path: "courses", title: "Academy Courses / Batches", subtitle: "Academy course (intake batch) records and the stream each belongs to.",
    noun: "courses", singular: "Course", icon: null, hasActive: true, lookups: ["streams"], counts: "courses",
    cols: [
      { header: "Code", cell: (r) => <span className={mono}>{r.code}</span> },
      { header: "Course / batch", cell: (r) => <span className="font-semibold">{r.name}</span> },
      { header: "Stream", cell: (r) => r.stream?.name ?? <NotConfigured>No stream</NotConfigured> },
      { header: "Start year", align: "center", cell: (r) => r.startYear ?? <NotConfigured>—</NotConfigured> },
      { header: "Cadets", align: "center", cell: (r, l) => (l.counts.courses ? <span className="tabular-nums font-semibold">{l.counts.courses.get(r.id) ?? 0}</span> : <NotConfigured>—</NotConfigured>) },
    ],
    fields: [
      { key: "code", label: "Code", type: "text", required: true, upper: true },
      { key: "name", label: "Course / batch name", type: "text", required: true },
      { key: "streamId", label: "Stream", type: "select", emptyLabel: "No stream", options: (l) => l.streams },
      { key: "startYear", label: "Start year", type: "number", min: 1900, max: 2200 },
    ],
  },
  semesters: {
    path: "semesters", title: "Semesters", subtitle: "Semesters per academic year. The semester number is an ordinal, not a record identifier.",
    noun: "semesters", singular: "Semester", icon: null, hasActive: false, lookups: ["years"],
    cols: [
      { header: "Academic year", cell: (r) => r.academicYear?.label ?? <NotConfigured>—</NotConfigured> },
      { header: "No.", align: "center", cell: (r) => <span className="tabular-nums font-semibold">{r.number}</span> },
      { header: "Label", cell: (r) => <span className="font-semibold">{r.label}</span> },
      { header: "Starts", cell: (r) => fmtDate(r.startDate) ?? <NotConfigured>Not set</NotConfigured> },
      { header: "Ends", cell: (r) => fmtDate(r.endDate) ?? <NotConfigured>Not set</NotConfigured> },
    ],
    fields: [
      { key: "academicYearId", label: "Academic year", type: "select", required: true, options: (l) => l.years },
      { key: "number", label: "Semester number", type: "number", required: true, min: 1, max: 12 },
      { key: "label", label: "Label", type: "text", required: true },
      { key: "startDate", label: "Start date", type: "date" },
      { key: "endDate", label: "End date", type: "date" },
    ],
  },
  squadrons: {
    path: "squadrons", title: "Squadrons", subtitle: "Cadet squadrons. These are not class groups; class allotment is managed separately.",
    noun: "squadrons", singular: "Squadron", icon: null, hasActive: true, lookups: [], counts: "squadrons",
    cols: [
      { header: "Code", cell: (r) => <span className={mono}>{r.code}</span> },
      { header: "Squadron", cell: (r) => <span className="font-semibold">{r.name}</span> },
      { header: "Cadets", align: "center", cell: (r, l) => (l.counts.squadrons ? <span className="tabular-nums font-semibold">{l.counts.squadrons.get(r.id) ?? 0}</span> : <NotConfigured>—</NotConfigured>) },
    ],
    fields: [
      { key: "code", label: "Code", type: "text", required: true, upper: true },
      { key: "name", label: "Squadron name", type: "text", required: true },
    ],
  },
  departments: {
    path: "departments",
    title: "Academic Departments",
    subtitle: "Academic departments used across Subject Masters and Faculty Profiles. Deactivating preserves historical associations.",
    noun: "departments",
    singular: "Department",
    icon: null,
    hasActive: true,
    lookups: [],
    cols: [
      { header: "Code", cell: (r) => <span className={mono}>{r.code}</span> },
      { header: "Department name", cell: (r) => <span className="font-semibold">{r.name}</span> },
    ],
    fields: [
      { key: "code", label: "Department code", type: "text", required: true, upper: true, hint: "Example: CSE, MATH, PHY" },
      { key: "name", label: "Department name", type: "text", required: true, hint: "Example: Computer Science" },
    ],
  },
  classes: {
    path: "classes", title: "Classes", subtitle: "Class groups used for instruction and marks entry. Cadets allotted counts open allotments only.",
    noun: "classes", singular: "Class", icon: null, hasActive: true, lookups: ["courses", "semesters"],
    cols: [
      { header: "Code", cell: (r) => <span className={mono}>{r.code}</span> },
      { header: "Class", cell: (r) => <span className="font-semibold">{r.name}</span> },
      { header: "Course", cell: (r) => r.course?.code ?? <NotConfigured>—</NotConfigured> },
      { header: "Semester", cell: (r) => (r.semester?.label ? <span className="inline-block px-2 py-0.5 rounded-md bg-[#FBF3DF] border border-[#E6D3A6] text-[#6B4E12] text-[11.5px] font-semibold">{r.semester.label}</span> : <NotConfigured>Not set</NotConfigured>) },
      { header: "Cadets allotted", align: "center", cell: (r) => <span className="tabular-nums font-semibold">{r._count?.allocations ?? 0}</span> },
    ],
    fields: [
      { key: "code", label: "Class code", type: "text", required: true, upper: true, hint: "Unique short code (e.g. 156-CS-S1-B). Editing preserves existing allocations." },
      { key: "name", label: "Class name", type: "text", required: true, hint: "Readable class title (e.g. B.Sc. CS - Class B)" },
      { key: "courseId", label: "Course", type: "select", required: true, options: (l) => l.courses },
      { key: "semesterId", label: "Semester", type: "select", emptyLabel: "Not set", options: (l) => l.semesters },
    ],
  },
};

const getAll = async (path: string) => {
  const out: Row[] = [];
  for (let p = 1; ; p++) {
    const r = await apiRequest<{ items: Row[]; pages: number }>(`/api/v1/masters/${path}?page=${p}&pageSize=200`);
    out.push(...r.items);
    if (p >= r.pages || r.items.length === 0) break;
  }
  return out;
};

const FormModal: React.FC<{ spec: MasterSpec; row: Row | null; lookups: Lookups; onClose: () => void; onSaved: (m: string) => void }> = ({ spec, row, lookups, onClose, onSaved }) => {
  const init = () => {
    const v: Record<string, string> = {};
    for (const f of spec.fields) {
      const raw = row?.[f.key];
      v[f.key] = raw == null ? "" : f.type === "date" ? String(raw).slice(0, 10) : String(raw);
    }
    return v;
  };
  const [vals, setVals] = useState<Record<string, string>>(init);
  const [active, setActive] = useState(row ? row.active !== false : true);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const fe: Record<string, string> = {};
    const body: Record<string, unknown> = {};
    for (const f of spec.fields) {
      const raw = (vals[f.key] ?? "").trim();
      if (f.required && !raw) { fe[f.key] = `${f.label} is required`; continue; }
      if (f.type === "number") {
        if (raw === "") { body[f.key] = row ? null : undefined; continue; }
        const n = Number(raw);
        if (!Number.isInteger(n) || (f.min != null && n < f.min) || (f.max != null && n > f.max)) { fe[f.key] = `Enter a whole number${f.min != null ? ` between ${f.min} and ${f.max}` : ""}`; continue; }
        body[f.key] = n;
      } else if (f.key === "isCurrent") {
        if (raw !== "") body[f.key] = raw === "true";
      } else if (f.type === "select" || f.type === "date") {
        body[f.key] = raw === "" ? (row || !f.required ? null : undefined) : raw;
      } else body[f.key] = f.upper ? raw.toUpperCase() : raw;
    }
    if ((spec.path === "semesters" || spec.path === "academic-years") && vals.startDate && vals.endDate && vals.endDate < vals.startDate) fe.endDate = "End date must be on or after the start date";
    setErrs(fe);
    if (Object.keys(fe).length) return;
    if (spec.hasActive) body.active = active;
    for (const k of Object.keys(body)) if (body[k] === undefined) delete body[k];
    setBusy(true);
    setErr(null);
    try {
      await apiRequest(`/api/v1/masters/${spec.path}${row ? `/${encodeURIComponent(row.id)}` : ""}`, { method: row ? "PATCH" : "POST", body: JSON.stringify(body) });
      onSaved(`${spec.singular} ${row ? "updated" : "created"}.`);
    } catch (ex) {
      setErr(errorMessage(ex, `Could not save ${spec.singular.toLowerCase()}`));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Overlay title={`${row ? "Edit" : "Add"} ${spec.singular}`} subtitle={spec.title} onClose={onClose}
      footer={<><button type="button" className={ghostBtn} onClick={onClose}>Cancel</button><button type="submit" form="master-form" disabled={busy} className={primaryBtn}>{busy ? "Saving…" : "Save"}</button></>}>
      <form id="master-form" onSubmit={submit} noValidate className="space-y-3">
        {err && <div role="alert" className="p-3 rounded-lg bg-[#FCE8E6] border border-[#FAD2CF] text-xs text-[#B3261E]">{err}</div>}
        {spec.fields.map((f) => {
          const opts = f.type === "select" ? f.options?.(lookups) ?? [] : [];
          return (
            <FieldLabel key={f.key} label={`${f.label}${f.required ? " *" : ""}`} error={errs[f.key]} hint={f.type === "select" && opts.length === 0 ? "No options are defined yet in the masters." : f.hint}>
              {f.type === "select" ? (
                <select className={inputCls} value={vals[f.key]} onChange={(e) => setVals((p) => ({ ...p, [f.key]: e.target.value }))}>
                  <option value="">{f.required ? "Select…" : f.emptyLabel ?? "None"}</option>
                  {opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              ) : (
                <input className={`${inputCls} ${f.upper ? "uppercase font-mono" : ""}`} type={f.type === "number" ? "number" : f.type} value={vals[f.key]} min={f.min} max={f.max}
                  onChange={(e) => setVals((p) => ({ ...p, [f.key]: e.target.value }))} />
              )}
            </FieldLabel>
          );
        })}
        {spec.hasActive && (
          <label className="flex items-center gap-2 text-[13px] pt-1">
            <input type="checkbox" className="accent-[#7A1526]" checked={active} onChange={(e) => setActive(e.target.checked)} /> Active
          </label>
        )}
      </form>
    </Overlay>
  );
};

/** One list + add/edit implementation for the five simple masters; every call is the real /masters API. */
export const MasterCrudView: React.FC<{ spec: MasterSpec; canManage: boolean; onChanged: () => void }> = ({ spec, canManage, onChanged }) => {
  const [rows, setRows] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [q, setQ] = useState("");
  const [text, setText] = useState("");
  const [status, setStatus] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<{ row: Row | null } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [lookups, setLookups] = useState<Lookups>({ streams: [], courses: [], years: [], semesters: [], counts: { courses: null, squadrons: null } });
  const seq = useRef(0);

  // reset when switching master
  useEffect(() => { setPage(1); setQ(""); setText(""); setStatus("ALL"); setNotice(null); setForm(null); }, [spec.path]);
  useEffect(() => {
    if (text.trim() === q) return;
    const t = setTimeout(() => { setQ(text.trim()); setPage(1); }, 350);
    return () => clearTimeout(t);
  }, [text, q]);

  const load = useCallback(async () => {
    const my = ++seq.current;
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
      if (q) qs.set("q", q);
      if (status !== "ALL" && spec.hasActive) qs.set("active", status === "ACTIVE" ? "true" : "false");
      const r = await apiRequest<{ items: Row[]; total: number; pages: number }>(`/api/v1/masters/${spec.path}?${qs.toString()}`);
      if (my !== seq.current) return;
      setRows(r.items); setTotal(r.total); setPages(Math.max(1, r.pages)); setError(null);
    } catch (e) {
      if (my !== seq.current) return;
      setRows([]); setTotal(0); setPages(1); setError(errorMessage(e, `Could not load ${spec.noun}`));
    } finally {
      if (my === seq.current) setLoading(false);
    }
  }, [spec.path, spec.noun, spec.hasActive, page, pageSize, q, status]);

  useEffect(() => { void load(); }, [load]);

  const loadLookups = useCallback(async () => {
    const next: Lookups = { streams: [], courses: [], years: [], semesters: [], counts: { courses: null, squadrons: null } };
    try {
      if (spec.lookups.includes("streams")) next.streams = (await getAll("academic-streams")).map((r) => ({ value: r.id, label: r.name }));
      if (spec.lookups.includes("courses")) next.courses = (await getAll("courses")).map((r) => ({ value: r.id, label: `${r.code} · ${r.name}` }));
      if (spec.lookups.includes("years")) next.years = (await getAll("academic-years")).map((r) => ({ value: r.id, label: r.label }));
      if (spec.lookups.includes("semesters")) next.semesters = (await getAll("semesters")).map((r) => ({ value: r.id, label: `${r.label}${r.academicYear?.label ? ` · ${r.academicYear.label}` : ""}` }));
    } catch { /* lists stay empty; the form says so */ }
    if (spec.counts) {
      try {
        const s = await apiRequest<{ byCourse: { courseId: string | null; count: number }[]; bySquadron: { squadronId: string | null; count: number }[] }>("/api/v1/cadets/stats");
        if (spec.counts === "courses") next.counts.courses = new Map(s.byCourse.filter((x) => x.courseId).map((x) => [x.courseId!, x.count]));
        else next.counts.squadrons = new Map(s.bySquadron.filter((x) => x.squadronId).map((x) => [x.squadronId!, x.count]));
      } catch { /* counts shown as unavailable */ }
    }
    setLookups(next);
  }, [spec]);
  useEffect(() => { void loadLookups(); }, [loadLookups]);

  const filtered = !!q || status !== "ALL";
  const reset = () => { setText(""); setQ(""); setStatus("ALL"); setPage(1); };
  const cols = spec.cols.length + (spec.hasActive ? 1 : 0) + (canManage ? 1 : 0);

  return (
    <section className="rounded-xl border border-[#E8DDCE] bg-white shadow-[0_2px_10px_rgba(61,13,25,0.06)] overflow-hidden">
      <div className="px-4 sm:px-5 pt-4 pb-4 border-b border-[#E8DDCE]">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div className="min-w-0">
            <h2 className="font-serif font-bold text-lg text-[#231A17] leading-tight">{spec.title}</h2>
            <p className="text-[12.5px] text-[#6B5B51]">{spec.subtitle}</p>
          </div>
          {canManage && <button type="button" onClick={() => setForm({ row: null })} className={primaryBtn}><Plus className="w-4 h-4" strokeWidth={2.4} />Add {spec.singular}</button>}
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8C7A6B]" aria-hidden="true" />
            <input type="search" aria-label={`Search ${spec.noun}`} placeholder={`Search ${spec.noun}…`} className={`${inputCls} pl-8`} value={text} onChange={(e) => setText(e.target.value)} />
          </div>
          {spec.hasActive && (
            <select aria-label="Status" className={`${inputCls} sm:w-44`} value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
              <option value="ALL">All statuses</option><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option>
            </select>
          )}
          <button type="button" onClick={reset} className={ghostBtn}><RotateCcw className="w-3.5 h-3.5 text-[#8C7A6B]" />Reset</button>
        </div>
      </div>

      {notice && <div role="status" className="px-5 py-2 text-[12.5px] bg-[#E6F4EA] text-[#137333] flex items-center justify-between">{notice}<button type="button" aria-label="Dismiss" onClick={() => setNotice(null)}><X className="w-3.5 h-3.5" /></button></div>}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-[13px] text-[#231A17] border-collapse">
          <thead>
            <tr className="bg-[#50131E] text-[#FAF6EE] text-[11.5px] uppercase tracking-wider font-semibold">
              {spec.cols.map((c) => <th key={c.header} scope="col" className={`py-3 px-3 first:pl-5 ${c.align === "center" ? "text-center" : c.align === "right" ? "text-right" : ""}`}>{c.header}</th>)}
              {spec.hasActive && <th scope="col" className="py-3 px-3">Status</th>}
              {canManage && <th scope="col" className="py-3 px-3 text-center">Actions</th>}
            </tr>
          </thead>
          <tbody aria-busy={loading}>
            {loading && rows.length === 0 ? Array.from({ length: 5 }).map((_, i) => <tr key={i}><td colSpan={cols} className="px-4 py-3"><div className="h-7 rounded bg-[#F1E9DD] animate-pulse" /></td></tr>)
              : error || rows.length === 0 ? <tr><td colSpan={cols}><EmptyState noun={spec.noun} error={error} onRetry={load} filtered={filtered} /></td></tr>
              : rows.map((r, i) => (
                <tr key={r.id} className={`h-[52px] border-b border-[#F0E6D8] hover:bg-[#F8F0E2] ${i % 2 ? "bg-[#FCF9F5]" : "bg-white"}`}>
                  {spec.cols.map((c) => <td key={c.header} className={`px-3 first:pl-5 ${c.align === "center" ? "text-center" : c.align === "right" ? "text-right" : ""}`}>{c.cell(r, lookups)}</td>)}
                  {spec.hasActive && <td className="px-3"><StatusPill active={r.active !== false} /></td>}
                  {canManage && <td className="px-3 text-center"><button type="button" className={iconBtn} title="Edit" aria-label={`Edit ${r.code ?? r.label}`} onClick={() => setForm({ row: r })}><Edit2 className="w-4 h-4" /></button></td>}
                </tr>
              ))}
          </tbody>
        </table>
      </div>

      <Pager page={page} pageSize={pageSize} total={total} totalPages={pages} noun={spec.noun} onPage={setPage} onPageSize={(n) => { setPageSize(n); setPage(1); }} />

      {form && <FormModal spec={spec} row={form.row} lookups={lookups} onClose={() => setForm(null)} onSaved={(m) => { setForm(null); setNotice(m); void load(); void loadLookups(); onChanged(); }} />}
    </section>
  );
};
