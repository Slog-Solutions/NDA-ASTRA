import React, { useEffect, useState } from "react";
import { Plus, Upload, Download, Search, RotateCcw, Eye, Edit2, X, FileText } from "lucide-react";
import type { SubjectItem, SubjectFilterParams, StreamItem, SemesterItem, SubjectMapping } from "../types/academic.types";
import {
  createSubject, updateSubject, mapSubjectToCurriculum, updateMappingCredits, type CurriculumOption,
} from "../services/academic.service";
import { apiRequest, errorMessage } from "../../../lib/api";
import { EmptyState, FieldLabel, NotConfigured, Overlay, Pager, StatusPill, ghostBtn, iconBtn, inputCls, primaryBtn } from "../../../components/NdaUi";

interface Props {
  subjects: SubjectItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  onPage: (p: number) => void;
  onPageSize: (n: number) => void;
  filters: SubjectFilterParams;
  onFilter: (k: keyof SubjectFilterParams, v: string) => void;
  onReset: () => void;
  streams: StreamItem[];
  semesters: SemesterItem[];
  departments: { id: string; code: string; name: string }[];
  curricula: CurriculumOption[];
  lookupError?: string | null;
  isLoading: boolean;
  error?: string | null;
  onRetry: () => void;
  onChanged: () => void;
  onImport: () => void;
  canManage: boolean;
}

const semLabel = (s: SemesterItem) => (s.academicYear?.label ? `${s.label} · ${s.academicYear.label}` : s.label);
const csvCell = (v: unknown) => {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};

/** Primary placement shown in the table; "+N" tells the user there are more in the drawer. */
const Primary: React.FC<{ s: SubjectItem; pick: (m: SubjectMapping) => React.ReactNode }> = ({ s, pick }) => {
  const m = s.mappings[0];
  if (!m) return <NotConfigured>Not mapped</NotConfigured>;
  return (
    <span className="whitespace-nowrap">
      {pick(m)}
      {s.mappings.length > 1 && <span className="ml-1 text-[11px] text-[#8C7A6B]">+{s.mappings.length - 1}</span>}
    </span>
  );
};

/* ───────────────────────── Add / Edit form ───────────────────────── */

const SubjectForm: React.FC<{
  subject: SubjectItem | null;
  departments: Props["departments"];
  curricula: CurriculumOption[];
  semesters: SemesterItem[];
  onClose: () => void;
  onSaved: (msg: string) => void;
}> = ({ subject, departments, curricula, semesters, onClose, onSaved }) => {
  const editing = !!subject;
  const [code, setCode] = useState(subject?.code ?? "");
  const [name, setName] = useState(subject?.name ?? "");
  const [departmentId, setDepartmentId] = useState(subject?.department?.id ?? "");
  const [active, setActive] = useState(subject ? subject.status === "ACTIVE" : true);
  const draft = curricula.filter((c) => c.status === "DRAFT");
  const [curriculumId, setCurriculumId] = useState("");
  const [semesterId, setSemesterId] = useState("");
  const [credits, setCredits] = useState("");
  const [elective, setElective] = useState(false);
  const [creditEdits, setCreditEdits] = useState<Record<string, string>>({});
  const [err, setErr] = useState<string | null>(null);
  const [fieldErr, setFieldErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const wantsMapping = !!(curriculumId || semesterId || credits);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    const fe: Record<string, string> = {};
    if (!code.trim()) fe.code = "Subject code is required";
    if (!name.trim()) fe.name = "Subject name is required";
    if (wantsMapping) {
      if (!curriculumId) fe.curriculum = "Choose a draft curriculum";
      if (!semesterId) fe.semester = "Choose a semester";
      const c = Number(credits);
      if (!credits || !(c > 0) || c > 30) fe.credits = "Credits must be greater than 0 and at most 30";
    }
    for (const [rowId, v] of Object.entries(creditEdits)) {
      const c = Number(v);
      if (!(c > 0) || c > 30) fe[`cr-${rowId}`] = "Credits must be greater than 0 and at most 30";
    }
    setFieldErr(fe);
    if (Object.keys(fe).length) return;
    setBusy(true);
    setErr(null);
    try {
      if (!editing) {
        const r = await createSubject({
          code: code.trim().toUpperCase(), name: name.trim(), departmentId: departmentId || undefined,
          curriculumId: curriculumId || undefined, semesterId: semesterId || undefined, credits: credits ? Number(credits) : undefined, isElective: elective,
        });
        onSaved(r.curriculumMapped ? `Subject ${r.code} created and mapped to the curriculum.` : `Subject ${r.code} created. It has no curriculum mapping yet, so it has no credits.`);
      } else {
        await updateSubject(subject!.id, { code: code.trim().toUpperCase(), name: name.trim(), departmentId: departmentId || null, active });
        for (const m of subject!.mappings) {
          const v = creditEdits[m.rowId];
          if (v !== undefined && Number(v) !== m.credits) await updateMappingCredits(m.curriculumId, m.rowId, Number(v), m.isElective);
        }
        if (wantsMapping) await mapSubjectToCurriculum(subject!.id, curriculumId, semesterId, Number(credits), elective);
        onSaved(`Subject ${code.trim().toUpperCase()} updated.`);
      }
    } catch (ex) {
      setErr(errorMessage(ex, "Could not save subject"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Overlay
      side wide
      title={editing ? `Edit Subject · ${subject!.code}` : "Add Subject"}
      subtitle="Subject master record, department and curriculum credits"
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={ghostBtn}>Cancel</button>
          <button type="submit" form="subject-form" disabled={busy} className={primaryBtn}>{busy ? "Saving…" : editing ? "Save changes" : "Create subject"}</button>
        </>
      }
    >
      <form id="subject-form" onSubmit={submit} className="space-y-5" noValidate>
        {err && <div role="alert" className="p-3 rounded-lg bg-[#FCE8E6] border border-[#FAD2CF] text-xs text-[#B3261E]">{err}</div>}

        <section>
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#7A1526] mb-2">Subject details</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FieldLabel label="Subject code *" error={fieldErr.code} hint="Unique. Duplicates are rejected by the server.">
              <input className={`${inputCls} font-mono uppercase`} value={code} onChange={(e) => setCode(e.target.value)} maxLength={30} />
            </FieldLabel>
            <FieldLabel label="Department" hint={departments.length === 0 ? "No departments are defined in the master." : undefined}>
              <select className={inputCls} value={departmentId} onChange={(e) => setDepartmentId(e.target.value)}>
                <option value="">No department</option>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </FieldLabel>
            <div className="sm:col-span-2">
              <FieldLabel label="Subject name *" error={fieldErr.name}>
                <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} maxLength={160} />
              </FieldLabel>
            </div>
            {editing && (
              <label className="flex items-center gap-2 text-[13px] sm:col-span-2">
                <input type="checkbox" className="accent-[#7A1526]" checked={active} onChange={(e) => setActive(e.target.checked)} />
                Active (inactive subjects cannot be added to curricula)
              </label>
            )}
          </div>
        </section>

        {editing && subject!.mappings.length > 0 && (
          <section>
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#7A1526] mb-2">Current curriculum credits</h3>
            <div className="space-y-2">
              {subject!.mappings.map((m) => {
                const frozen = m.curriculumStatus !== "DRAFT";
                return (
                  <div key={m.rowId} className="grid grid-cols-[1fr_96px] gap-3 items-end bg-[#FCF9F5] border border-[#E8DDCE] rounded-lg p-2.5">
                    <div className="text-[12.5px]">
                      <p className="font-semibold">{m.stream.name || m.stream.code} · {m.semester.label}</p>
                      <p className="text-[11.5px] text-[#6B5B51]">{m.curriculumLabel} v{m.curriculumVersion} · {m.curriculumStatus}{frozen ? " (frozen, credits locked)" : ""}</p>
                    </div>
                    <FieldLabel label="Credits" error={fieldErr[`cr-${m.rowId}`]}>
                      <input className={inputCls} type="number" step="0.5" min="0.5" max="30" disabled={frozen}
                        value={creditEdits[m.rowId] ?? String(m.credits)} onChange={(e) => setCreditEdits((p) => ({ ...p, [m.rowId]: e.target.value }))} />
                    </FieldLabel>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        <section>
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#7A1526] mb-1">{editing ? "Add to another curriculum (optional)" : "Curriculum mapping (optional)"}</h3>
          <p className="text-[11.5px] text-[#6B5B51] mb-2">Credits are stored on the curriculum, not on the subject. Leave blank to create the subject without credits; map it later.</p>
          {draft.length === 0 ? (
            <p className="text-[12px] p-3 rounded-lg bg-[#FEF7E0] border border-[#FEEFC3] text-[#8A5300]">No DRAFT curriculum exists. Create one in the Curriculum tab before assigning credits.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <FieldLabel label="Draft curriculum" error={fieldErr.curriculum}>
                <select className={inputCls} value={curriculumId} onChange={(e) => setCurriculumId(e.target.value)}>
                  <option value="">None</option>
                  {draft.map((c) => <option key={c.id} value={c.id}>{c.stream.name} · {c.label} v{c.version}</option>)}
                </select>
              </FieldLabel>
              <FieldLabel label="Semester" error={fieldErr.semester}>
                <select className={inputCls} value={semesterId} onChange={(e) => setSemesterId(e.target.value)}>
                  <option value="">Select…</option>
                  {semesters.map((s) => <option key={s.id} value={s.id}>{semLabel(s)}</option>)}
                </select>
              </FieldLabel>
              <FieldLabel label="Credits" error={fieldErr.credits}>
                <input className={inputCls} type="number" step="0.5" min="0.5" max="30" value={credits} onChange={(e) => setCredits(e.target.value)} />
              </FieldLabel>
              <label className="flex items-center gap-2 text-[13px] sm:col-span-3">
                <input type="checkbox" className="accent-[#7A1526]" checked={elective} onChange={(e) => setElective(e.target.checked)} /> Elective
              </label>
            </div>
          )}
        </section>
      </form>
    </Overlay>
  );
};

/* ───────────────────────── View drawer ───────────────────────── */

interface AssessmentRow { id: string; title: string; maxMarks: number | null; weightage: number | null; status: string; classGroup?: { code: string }; examType?: { name: string } }

const SubjectView: React.FC<{ subject: SubjectItem; canManage: boolean; onClose: () => void; onEdit: () => void }> = ({ subject, canManage, onClose, onEdit }) => {
  const [assess, setAssess] = useState<AssessmentRow[] | null>(null);
  const [assessErr, setAssessErr] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    apiRequest<{ items: AssessmentRow[] }>(`/api/v1/assessments?subjectId=${encodeURIComponent(subject.id)}&pageSize=100`)
      .then((r) => live && setAssess(r.items))
      .catch((e) => live && setAssessErr(errorMessage(e, "Could not load assessments")));
    return () => { live = false; };
  }, [subject.id]);

  const dl = (label: string, value: React.ReactNode) => (
    <div className="min-w-0"><dt className="text-[10.5px] uppercase tracking-wider font-semibold text-[#8C7A6B]">{label}</dt><dd className="text-[13px] font-medium break-words">{value}</dd></div>
  );
  return (
    <Overlay side wide title={subject.name} subtitle={subject.code} onClose={onClose}
      footer={<>
        <button type="button" onClick={onClose} className={ghostBtn}>Close</button>
        {canManage && <button type="button" onClick={onEdit} className={primaryBtn}><Edit2 className="w-3.5 h-3.5" /> Edit</button>}
      </>}>
      <div className="space-y-5">
        <dl className="grid grid-cols-2 gap-3 bg-[#FCF9F5] border border-[#E8DDCE] rounded-xl p-3.5">
          {dl("Status", <StatusPill active={subject.status === "ACTIVE"} />)}
          {dl("Department", subject.department?.name ?? <NotConfigured>No department</NotConfigured>)}
        </dl>

        <section>
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#7A1526] mb-2">Curriculum placements and credits</h3>
          {subject.mappings.length === 0 ? (
            <p className="text-[12.5px] p-3 rounded-lg bg-[#FEF7E0] border border-[#FEEFC3] text-[#8A5300]">Not mapped to any curriculum, so this subject has no stream, semester or credits yet.{canManage ? " Use Edit to map it." : ""}</p>
          ) : (
            <ul className="space-y-1.5">
              {subject.mappings.map((m) => (
                <li key={m.rowId} className="text-[13px] bg-[#FCF9F5] border border-[#E8DDCE] rounded-lg px-3 py-2 flex items-center justify-between gap-3">
                  <span><strong>{m.stream.name || m.stream.code}</strong> · {m.semester.label}{m.isElective ? " · Elective" : ""}<span className="block text-[11.5px] text-[#6B5B51]">{m.curriculumLabel} v{m.curriculumVersion} · {m.curriculumStatus}</span></span>
                  <span className="font-semibold tabular-nums whitespace-nowrap">{m.credits} cr</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#7A1526] mb-1">Assessments and maximum marks</h3>
          <p className="text-[11.5px] text-[#6B5B51] mb-2">Maximum marks are configured per assessment in Examinations, not on the subject.</p>
          {assessErr ? <p role="alert" className="text-xs text-[#B3261E]">{assessErr}</p>
            : assess === null ? <div className="h-16 rounded-lg bg-[#F1E9DD] animate-pulse" />
            : assess.length === 0 ? <p className="text-[12.5px] text-[#6B5B51]">No assessments are configured for this subject.</p>
            : (
              <table className="w-full text-[12.5px]">
                <thead><tr className="text-left text-[11px] uppercase text-[#8C7A6B]"><th className="py-1">Assessment</th><th>Class</th><th className="text-right">Max</th><th className="text-right">Weight</th></tr></thead>
                <tbody>{assess.map((a) => (
                  <tr key={a.id} className="border-t border-[#F0E6D8]"><td className="py-1.5">{a.title}<span className="block text-[11px] text-[#8C7A6B]">{a.examType?.name} · {a.status}</span></td><td>{a.classGroup?.code ?? "—"}</td><td className="text-right tabular-nums">{a.maxMarks ?? "—"}</td><td className="text-right tabular-nums">{a.weightage ?? "—"}</td></tr>
                ))}</tbody>
              </table>
            )}
        </section>
      </div>
    </Overlay>
  );
};

/* ───────────────────────── Workspace ───────────────────────── */

export const SubjectsWorkspace: React.FC<Props> = (p) => {
  const [form, setForm] = useState<{ subject: SubjectItem | null } | null>(null);
  const [view, setView] = useState<SubjectItem | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [text, setText] = useState(p.filters.q ?? "");

  useEffect(() => { setText(p.filters.q ?? ""); }, [p.filters.q]);
  useEffect(() => {
    if (text.trim() === (p.filters.q ?? "")) return;
    const t = setTimeout(() => p.onFilter("q", text.trim()), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);
  useEffect(() => { setSelected(new Set()); }, [p.page, p.pageSize, p.total]);

  const f = p.filters;
  const filtered = !!f.q || [f.streamId, f.semesterId, f.departmentId, f.status, f.mapping].some((v) => v && v !== "ALL");

  // Semesters belong to an academic year, not to a stream, so the list is not stream-dependent.
  const semesterOptions = p.semesters;

  const exportCsv = () => {
    const rows = p.subjects.filter((s) => selected.size === 0 || selected.has(s.id));
    const head = ["Subject Code", "Subject Name", "Department", "Stream", "Semester", "Credits", "Curriculum", "Status"];
    const lines = rows.flatMap((s) => (s.mappings.length ? s.mappings : [null]).map((m) =>
      [s.code, s.name, s.department?.name, m?.stream.name, m?.semester.label, m?.credits, m ? `${m.curriculumLabel} v${m.curriculumVersion}` : "Not mapped", s.status].map(csvCell).join(",")));
    const blob = new Blob(["﻿" + [head.map(csvCell).join(","), ...lines].join("\r\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `nda_subjects_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
  };

  const allChecked = p.subjects.length > 0 && selected.size === p.subjects.length;

  return (
    <section className="rounded-xl border border-[#E8DDCE] bg-white shadow-[0_2px_10px_rgba(61,13,25,0.06)] overflow-hidden">
      <div className="px-4 sm:px-5 pt-4 pb-4 border-b border-[#E8DDCE]">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#FBF3DF] border border-[#E6D3A6] text-[#7A1526] flex items-center justify-center shrink-0"><FileText className="w-5 h-5" /></div>
            <div className="min-w-0">
              <h2 className="font-serif font-bold text-lg text-[#231A17] leading-tight">Subjects &amp; Credits Management</h2>
              <p className="text-[12.5px] text-[#6B5B51]">Manage subjects, credit structure and curriculum placements for all streams.</p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {p.canManage && <button type="button" onClick={() => setForm({ subject: null })} className={primaryBtn}><Plus className="w-4 h-4" strokeWidth={2.4} />Add Subject</button>}
            <button type="button" onClick={p.onImport} className={ghostBtn}><Upload className="w-3.5 h-3.5 text-[#7A1526]" />Import</button>
            <button type="button" onClick={exportCsv} disabled={p.subjects.length === 0} className={ghostBtn} title={selected.size ? "Export selected rows" : "Export rows on this page"}><Download className="w-3.5 h-3.5 text-[#7A1526]" />Export</button>
          </div>
        </div>

        {p.lookupError && <p role="alert" className="mb-2 text-xs text-[#B3261E]">Some filter lists could not be loaded ({p.lookupError}).</p>}

        <div className="grid grid-cols-2 md:grid-cols-3 min-[1500px]:grid-cols-6 gap-3 items-end">
          <FieldLabel label="Stream">
            <select className={inputCls} value={f.streamId ?? "ALL"} onChange={(e) => p.onFilter("streamId", e.target.value)}>
              <option value="ALL">All Streams</option>
              {p.streams.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </FieldLabel>
          <FieldLabel label="Semester">
            <select className={inputCls} value={f.semesterId ?? "ALL"} onChange={(e) => p.onFilter("semesterId", e.target.value)}>
              <option value="ALL">All Semesters</option>
              {semesterOptions.map((s) => <option key={s.id} value={s.id}>{semLabel(s)}</option>)}
            </select>
          </FieldLabel>
          <FieldLabel label="Department">
            <select className={inputCls} value={f.departmentId ?? "ALL"} onChange={(e) => p.onFilter("departmentId", e.target.value)}>
              <option value="ALL">All Departments</option>
              {p.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </FieldLabel>
          <FieldLabel label="Status">
            <select className={inputCls} value={f.status ?? "ALL"} onChange={(e) => p.onFilter("status", e.target.value)}>
              <option value="ALL">All Statuses</option><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option>
            </select>
          </FieldLabel>
          <FieldLabel label="Curriculum">
            <select className={inputCls} value={f.mapping ?? "ALL"} onChange={(e) => p.onFilter("mapping", e.target.value)}>
              <option value="ALL">Mapped &amp; unmapped</option><option value="MAPPED">Mapped only</option><option value="UNMAPPED">Not mapped</option>
            </select>
          </FieldLabel>
          <div className="col-span-2 md:col-span-1 flex gap-2 items-end">
            <div className="relative flex-1 min-w-0">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8C7A6B]" aria-hidden="true" />
              <input type="search" aria-label="Search subject name or code" placeholder="Search subject / code" className={`${inputCls} pl-8`} value={text} onChange={(e) => setText(e.target.value)} />
            </div>
            <button type="button" onClick={p.onReset} aria-label="Reset filters" title="Reset filters" className={`${ghostBtn} !px-2.5`}><RotateCcw className="w-3.5 h-3.5" /></button>
          </div>
        </div>
      </div>

      {notice && (
        <div role="status" className="px-5 py-2 text-[12.5px] bg-[#E6F4EA] text-[#137333] flex items-center justify-between">
          {notice}<button type="button" aria-label="Dismiss" onClick={() => setNotice(null)}><X className="w-3.5 h-3.5" /></button>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px] text-left text-[13px] text-[#231A17] border-collapse">
          <thead>
            <tr className="bg-[#50131E] text-[#FAF6EE] text-[11.5px] uppercase tracking-wider font-semibold">
              <th scope="col" className="py-3 pl-4 pr-2 w-10"><input type="checkbox" aria-label="Select all rows" className="accent-[#C5A059]" checked={allChecked} disabled={!p.subjects.length} onChange={() => setSelected(allChecked ? new Set() : new Set(p.subjects.map((s) => s.id)))} /></th>
              <th scope="col" className="py-3 px-3">Subject Code</th>
              <th scope="col" className="py-3 px-3">Subject Name</th>
              <th scope="col" className="py-3 px-3">Department</th>
              <th scope="col" className="py-3 px-3">Stream</th>
              <th scope="col" className="py-3 px-3">Semester</th>
              <th scope="col" className="py-3 px-3 text-center">Credits</th>
              <th scope="col" className="py-3 px-3">Status</th>
              <th scope="col" className="py-3 px-3 text-center">Actions</th>
            </tr>
          </thead>
          <tbody aria-busy={p.isLoading}>
            {p.isLoading && p.subjects.length === 0 ? (
              Array.from({ length: 6 }).map((_, i) => <tr key={i}><td colSpan={9} className="px-4 py-3"><div className="h-7 rounded bg-[#F1E9DD] animate-pulse" /></td></tr>)
            ) : p.error || p.subjects.length === 0 ? (
              <tr><td colSpan={9}><EmptyState noun="subjects" error={p.error} onRetry={p.onRetry} filtered={filtered} /></td></tr>
            ) : p.subjects.map((s, i) => (
              <tr key={s.id} onClick={() => setView(s)} className={`h-[52px] border-b border-[#F0E6D8] cursor-pointer hover:bg-[#F8F0E2] ${i % 2 ? "bg-[#FCF9F5]" : "bg-white"}`}>
                <td className="pl-4 pr-2" onClick={(e) => e.stopPropagation()}>
                  <input type="checkbox" aria-label={`Select ${s.code}`} className="accent-[#7A1526]" checked={selected.has(s.id)} onChange={() => setSelected((prev) => { const n = new Set(prev); n.has(s.id) ? n.delete(s.id) : n.add(s.id); return n; })} />
                </td>
                <td className="px-3 font-mono font-semibold text-[#7A1526] whitespace-nowrap">{s.code}</td>
                <td className="px-3 font-semibold">{s.name}</td>
                <td className="px-3 text-[#4A3B32] whitespace-nowrap">{s.department?.name ?? <NotConfigured>—</NotConfigured>}</td>
                <td className="px-3"><Primary s={s} pick={(m) => m.stream.name || m.stream.code} /></td>
                <td className="px-3"><Primary s={s} pick={(m) => <span className="inline-block px-2 py-0.5 rounded-md bg-[#FBF3DF] border border-[#E6D3A6] text-[#6B4E12] text-[11.5px] font-semibold">{m.semester.label}</span>} /></td>
                <td className="px-3 text-center tabular-nums font-semibold"><Primary s={s} pick={(m) => m.credits} /></td>
                <td className="px-3"><StatusPill active={s.status === "ACTIVE"} /></td>
                <td className="px-3 text-center whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                  <button type="button" className={iconBtn} title="View" aria-label={`View ${s.code}`} onClick={() => setView(s)}><Eye className="w-4 h-4" /></button>
                  {p.canManage && <button type="button" className={iconBtn} title="Edit" aria-label={`Edit ${s.code}`} onClick={() => setForm({ subject: s })}><Edit2 className="w-4 h-4" /></button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Pager page={p.page} pageSize={p.pageSize} total={p.total} totalPages={p.totalPages} noun="subjects" onPage={p.onPage} onPageSize={p.onPageSize} />

      {form && (
        <SubjectForm
          subject={form.subject} departments={p.departments} curricula={p.curricula} semesters={p.semesters}
          onClose={() => setForm(null)}
          onSaved={(msg) => { setForm(null); setNotice(msg); p.onChanged(); }}
        />
      )}
      {view && !form && (
        <SubjectView
          subject={p.subjects.find((s) => s.id === view.id) ?? view} canManage={p.canManage}
          onClose={() => setView(null)} onEdit={() => { setForm({ subject: p.subjects.find((s) => s.id === view.id) ?? view }); setView(null); }}
        />
      )}
    </section>
  );
};
