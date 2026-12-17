import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { BookOpen, Monitor, Star, Plus, Search, RotateCcw, X, Download } from "lucide-react";
import type { ClassAssignment, ClassRole, FacultySnapshot, SubjectAssignment } from "../types/faculty.types";
import { createClassAssignment, createSubjectAssignment, endClassAssignment, endSubjectAssignment, roleLabel } from "../services/faculty.service";
import { errorMessage } from "../../../lib/api";
import { EmptyState, FieldLabel, NotConfigured, Overlay, Pager, StatusPill, downloadCsv, ghostBtn, inputCls, primaryBtn } from "../../../components/NdaUi";
import { RoleBadge } from "./FacultyDirectory";

interface BaseProps {
  snap: FacultySnapshot | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onChanged: () => void;
  canAssign: boolean;
}

const StatusEnded: React.FC<{ ended: boolean }> = ({ ended }) =>
  ended ? <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold border bg-[#F1F1F1] text-[#555] border-[#DDD]"><span className="w-1.5 h-1.5 rounded-full bg-[#888]" />Ended</span> : <StatusPill active />;

/** Generic assignment workspace shell: header, filter row, table body slot, pager. */
function Workspace<T extends { id: string }>({
  icon, title, subtitle, addLabel, canAdd, onAdd, filters, head, rows, renderRow, loading, error, onRetry, filtered, noun, onExport, onReset, text, setText, notice, dismissNotice, colCount,
}: {
  icon: React.ReactNode; title: string; subtitle: string; addLabel: string; canAdd: boolean; onAdd: () => void;
  filters: React.ReactNode; head: string[]; rows: T[]; renderRow: (r: T, i: number) => React.ReactNode;
  loading: boolean; error: string | null; onRetry: () => void; filtered: boolean; noun: string; onExport: () => void; onReset: () => void;
  text: string; setText: (s: string) => void; notice: string | null; dismissNotice: () => void; colCount: number;
}) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const pg = Math.min(page, totalPages);
  useEffect(() => { setPage(1); }, [rows.length]);
  const slice = rows.slice((pg - 1) * pageSize, pg * pageSize);
  return (
    <section className="rounded-xl border border-[#E8DDCE] bg-white shadow-[0_2px_10px_rgba(61,13,25,0.06)] overflow-hidden">
      <div className="px-4 sm:px-5 pt-4 pb-4 border-b border-[#E8DDCE]">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#FBF3DF] border border-[#E6D3A6] text-[#7A1526] flex items-center justify-center shrink-0 [&>svg]:w-5 [&>svg]:h-5">{icon}</div>
            <div><h2 className="font-serif font-bold text-lg text-[#231A17] leading-tight">{title}</h2><p className="text-[12.5px] text-[#6B5B51]">{subtitle}</p></div>
          </div>
          <div className="flex items-center gap-2">
            {canAdd && <button type="button" className={primaryBtn} onClick={onAdd}><Plus className="w-4 h-4" strokeWidth={2.4} />{addLabel}</button>}
            <button type="button" className={ghostBtn} onClick={onExport} disabled={rows.length === 0}><Download className="w-3.5 h-3.5 text-[#7A1526]" />Export</button>
          </div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 min-[1500px]:grid-cols-6 gap-3 items-end">
          {filters}
          <div className="col-span-2 md:col-span-1 flex gap-2 items-end">
            <div className="relative flex-1 min-w-0"><Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8C7A6B]" aria-hidden="true" /><input type="search" aria-label={`Search ${noun}`} placeholder="Search…" className={`${inputCls} pl-8`} value={text} onChange={(e) => setText(e.target.value)} /></div>
            <button type="button" className={`${ghostBtn} !px-2.5`} onClick={onReset} aria-label="Reset filters" title="Reset filters"><RotateCcw className="w-3.5 h-3.5" /></button>
          </div>
        </div>
      </div>
      {notice && <div role="status" className="px-5 py-2 text-[12.5px] bg-[#E6F4EA] text-[#137333] flex justify-between">{notice}<button type="button" aria-label="Dismiss" onClick={dismissNotice}><X className="w-3.5 h-3.5" /></button></div>}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px] text-left text-[13px] text-[#231A17] border-collapse">
          <thead><tr className="bg-[#50131E] text-[#FAF6EE] text-[11.5px] uppercase tracking-wider font-semibold">{head.map((h, i) => <th key={h} className={`py-3 px-3 ${i === 0 ? "pl-5" : ""} ${h === "Actions" ? "text-center" : ""}`}>{h}</th>)}</tr></thead>
          <tbody aria-busy={loading}>
            {loading && rows.length === 0 ? Array.from({ length: 5 }).map((_, i) => <tr key={i}><td colSpan={colCount} className="px-4 py-3"><div className="h-7 rounded bg-[#F1E9DD] animate-pulse" /></td></tr>)
              : error || rows.length === 0 ? <tr><td colSpan={colCount}><EmptyState noun={noun} error={error} onRetry={onRetry} filtered={filtered} /></td></tr>
              : slice.map(renderRow)}
          </tbody>
        </table>
      </div>
      <Pager page={pg} pageSize={pageSize} total={rows.length} totalPages={totalPages} noun={noun} onPage={setPage} onPageSize={(n) => { setPageSize(n); setPage(1); }} />
    </section>
  );
}

const rowCls = (i: number) => `h-[52px] border-b border-[#F0E6D8] hover:bg-[#F8F0E2] ${i % 2 ? "bg-[#FCF9F5]" : "bg-white"}`;

const ConfirmEnd: React.FC<{ what: string; onClose: () => void; onConfirm: () => Promise<void> }> = ({ what, onClose, onConfirm }) => {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <Overlay title="End assignment" subtitle={what} onClose={onClose}
      footer={<><button type="button" className={ghostBtn} onClick={onClose}>Cancel</button><button type="button" disabled={busy} className={primaryBtn} onClick={async () => { setBusy(true); setErr(null); try { await onConfirm(); } catch (e) { setErr(errorMessage(e, "Could not end the assignment")); setBusy(false); } }}>{busy ? "Ending…" : "End assignment"}</button></>}>
      {err && <div role="alert" className="mb-3 p-3 rounded-lg bg-[#FCE8E6] text-xs text-[#B3261E]">{err}</div>}
      <p className="text-[13px]">The assignment is closed as of now and kept in the history. The person loses the access this assignment grants, such as marks entry for this class.</p>
    </Overlay>
  );
};

/* ───────────────────────── Subject assignments ───────────────────────── */
export const SubjectAssignmentsView: React.FC<BaseProps> = ({ snap, loading, error, onRetry, onChanged, canAssign }) => {
  const [params] = useSearchParams();
  const [f, setF] = useState({ faculty: params.get("faculty") ?? "ALL", stream: "ALL", course: "ALL", semester: "ALL", subject: "ALL", status: "ACTIVE" });
  const [text, setText] = useState("");
  const [adding, setAdding] = useState(false);
  const [ending, setEnding] = useState<SubjectAssignment | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLSelectElement>) => setF((p) => ({ ...p, [k]: e.target.value }));

  const rows = useMemo(() => {
    if (!snap) return [];
    const n = text.trim().toLowerCase();
    const cls = new Map(snap.classes.map((c) => [c.id, c]));
    return snap.subjectAssignments.filter((a) => {
      const c = cls.get(a.classGroupId);
      if (f.faculty !== "ALL" && a.facultyId !== f.faculty) return false;
      if (f.stream !== "ALL" && c?.streamId !== f.stream) return false;
      if (f.course !== "ALL" && c?.courseId !== f.course) return false;
      if (f.semester !== "ALL" && a.semesterLabel !== f.semester) return false;
      if (f.subject !== "ALL" && a.subjectId !== f.subject) return false;
      if (f.status === "ACTIVE" && a.endedAt) return false;
      if (f.status === "ENDED" && !a.endedAt) return false;
      if (n && !`${a.facultyName} ${a.employeeNo ?? ""} ${a.subjectCode} ${a.subjectName}`.toLowerCase().includes(n)) return false;
      return true;
    });
  }, [snap, f, text]);
  const semesters = useMemo(() => [...new Set(snap?.classes.map((c) => c.semesterLabel).filter(Boolean) as string[])], [snap]);
  const reset = () => { setF({ faculty: "ALL", stream: "ALL", course: "ALL", semester: "ALL", subject: "ALL", status: "ACTIVE" }); setText(""); };

  return (
    <>
      <Workspace<SubjectAssignment>
        icon={<BookOpen />} title="Subject Assignments" subtitle="Allocate subjects to faculty members for the class groups they teach."
        addLabel="Assign Subject" canAdd={canAssign && !!snap} onAdd={() => setAdding(true)}
        head={["Instructor", "Emp ID", "Subject", "Code", "Class", "Stream", "Course", "Semester", "Status", "Actions"]} colCount={10}
        rows={rows} loading={loading} error={error} onRetry={onRetry} filtered={f.status !== "ACTIVE" || Object.entries(f).some(([k, v]) => k !== "status" && v !== "ALL") || !!text} noun="subject assignments"
        onReset={reset} text={text} setText={setText} notice={notice} dismissNotice={() => setNotice(null)}
        onExport={() => downloadCsv("nda_subject_assignments", ["Instructor", "Employee ID", "Subject", "Code", "Class", "Stream", "Course", "Semester", "From", "Status"], rows.map((a) => [a.facultyName, a.employeeNo, a.subjectName, a.subjectCode, a.classCode, a.streamName, a.courseCode, a.semesterLabel, a.fromDate, a.endedAt ? "Ended" : "Active"]))}
        filters={<>
          <FieldLabel label="Instructor"><select className={inputCls} value={f.faculty} onChange={set("faculty")}><option value="ALL">All instructors</option>{snap?.faculty.map((x) => <option key={x.id} value={x.id}>{x.fullName}</option>)}</select></FieldLabel>
          <FieldLabel label="Stream"><select className={inputCls} value={f.stream} onChange={set("stream")}><option value="ALL">All streams</option>{snap?.streams.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></FieldLabel>
          <FieldLabel label="Course"><select className={inputCls} value={f.course} onChange={set("course")}><option value="ALL">All courses</option>{snap?.courses.filter((c) => f.stream === "ALL" || c.streamId === f.stream).map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}</select></FieldLabel>
          <FieldLabel label="Semester"><select className={inputCls} value={f.semester} onChange={set("semester")}><option value="ALL">All semesters</option>{semesters.map((s) => <option key={s}>{s}</option>)}</select></FieldLabel>
          <FieldLabel label="Subject"><select className={inputCls} value={f.subject} onChange={set("subject")}><option value="ALL">All subjects</option>{snap?.subjects.map((s) => <option key={s.id} value={s.id}>{s.code}</option>)}</select></FieldLabel>
        </>}
        renderRow={(a, i) => (
          <tr key={a.id} className={rowCls(i)}>
            <td className="px-3 pl-5 font-semibold whitespace-nowrap">{a.facultyName}</td>
            <td className="px-3 font-mono whitespace-nowrap">{a.employeeNo ?? <NotConfigured>—</NotConfigured>}</td>
            <td className="px-3">{a.subjectName}</td>
            <td className="px-3 font-mono font-semibold text-[#7A1526] whitespace-nowrap">{a.subjectCode}</td>
            <td className="px-3 whitespace-nowrap"><span className="inline-block px-2 py-0.5 rounded-md bg-[#FBF3DF] border border-[#E6D3A6] text-[#6B4E12] text-[11.5px] font-semibold">{a.classCode}</span></td>
            <td className="px-3 whitespace-nowrap">{a.streamName ?? <NotConfigured>—</NotConfigured>}</td>
            <td className="px-3 whitespace-nowrap">{a.courseCode ?? <NotConfigured>—</NotConfigured>}</td>
            <td className="px-3 whitespace-nowrap">{a.semesterLabel ?? <NotConfigured>—</NotConfigured>}</td>
            <td className="px-3"><StatusEnded ended={!!a.endedAt} /></td>
            <td className="px-3 text-center">{canAssign && !a.endedAt ? <button type="button" className={`${ghostBtn} !h-7 !px-2.5`} onClick={() => setEnding(a)}>End</button> : <span className="text-[#8C7A6B]">—</span>}</td>
          </tr>
        )}
      />
      {adding && snap && <AddSubject snap={snap} onClose={() => setAdding(false)} onSaved={() => { setAdding(false); setNotice("Subject assignment created."); onChanged(); }} />}
      {ending && <ConfirmEnd what={`${ending.facultyName} · ${ending.subjectCode} · ${ending.classCode}`} onClose={() => setEnding(null)} onConfirm={async () => { await endSubjectAssignment(ending.id); setEnding(null); setNotice("Assignment ended."); onChanged(); }} />}
    </>
  );
};

const AddSubject: React.FC<{ snap: FacultySnapshot; onClose: () => void; onSaved: () => void }> = ({ snap, onClose, onSaved }) => {
  const [v, setV] = useState({ facultyId: "", classGroupId: "", subjectId: "" });
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const instructorClasses = useMemo(() => {
    if (!v.facultyId) return [];
    const seen = new Set<string>();
    return snap.classAssignments
      .filter((a) => a.facultyId === v.facultyId && !a.endedAt)
      .filter((a) => {
        if (seen.has(a.classGroupId)) return false;
        seen.add(a.classGroupId);
        return true;
      })
      .map((a) => snap.classes.find((c) => c.id === a.classGroupId))
      .filter((c): c is NonNullable<typeof c> => Boolean(c && c.active));
  }, [snap.classAssignments, snap.classes, v.facultyId]);

  useEffect(() => {
    if (!v.facultyId) {
      if (v.classGroupId) setV((p) => ({ ...p, classGroupId: "" }));
      return;
    }
    if (instructorClasses.length === 1) {
      const onlyId = instructorClasses[0]!.id;
      if (v.classGroupId !== onlyId) setV((p) => ({ ...p, classGroupId: onlyId }));
    } else if (!instructorClasses.some((c) => c.id === v.classGroupId)) {
      setV((p) => ({ ...p, classGroupId: "" }));
    }
  }, [v.facultyId, instructorClasses, v.classGroupId]);

  const cls = snap.classes.find((c) => c.id === v.classGroupId);
  return (
    <Overlay title="Assign subject" subtitle="Select instructor and subject (class is resolved from Class Assignments)" onClose={onClose}
      footer={<><button type="button" className={ghostBtn} onClick={onClose}>Cancel</button><button type="button" className={primaryBtn} disabled={busy || !v.facultyId || !v.classGroupId || !v.subjectId} onClick={async () => { setBusy(true); setErr(null); try { await createSubjectAssignment(v); onSaved(); } catch (e) { setErr(errorMessage(e, "Could not create the assignment")); setBusy(false); } }}>{busy ? "Saving…" : "Assign"}</button></>}>
      <div className="space-y-3">
        {err && <div role="alert" className="p-3 rounded-lg bg-[#FCE8E6] text-xs text-[#B3261E]">{err}</div>}
        <FieldLabel label="Instructor *">
          <select className={inputCls} value={v.facultyId} onChange={(e) => setV({ ...v, facultyId: e.target.value })}>
            <option value="">Select…</option>
            {snap.faculty.filter((f) => f.active).map((f) => (
              <option key={f.id} value={f.id}>{f.fullName}{f.employeeNo ? ` (${f.employeeNo})` : ""}</option>
            ))}
          </select>
        </FieldLabel>

        {v.facultyId && (
          instructorClasses.length === 0 ? (
            <div className="p-3 rounded-lg bg-[#FEF7E0] border border-[#FEEFC3] text-xs text-[#8A5300]">
              This instructor has no active Class Assignment. Assign their class in the <strong>Class Assignments</strong> tab first.
            </div>
          ) : instructorClasses.length === 1 && cls ? (
            <div className="p-3 rounded-lg bg-[#FAF7F2] border border-[#E8DDCE] text-xs">
              <span className="text-[11px] uppercase tracking-wider font-semibold text-[#6B5B51] block">Class (from Class Assignments)</span>
              <strong className="text-[#231A17]">{cls.code} · {cls.name}</strong>
              <span className="block text-[11px] text-[#6B5B51] mt-0.5">
                {cls.courseCode ?? "No course"} · {cls.streamName ?? "No stream"} · {cls.semesterLabel ?? "No semester"}
              </span>
            </div>
          ) : (
            <FieldLabel
              label="Class (from Instructor's Class Assignments) *"
              hint={cls ? `${cls.courseCode ?? "No course"} · ${cls.streamName ?? "No stream"} · ${cls.semesterLabel ?? "No semester"}` : undefined}
            >
              <select className={inputCls} value={v.classGroupId} onChange={(e) => setV({ ...v, classGroupId: e.target.value })}>
                <option value="">Select assigned class…</option>
                {instructorClasses.map((c) => <option key={c.id} value={c.id}>{c.code} · {c.name}</option>)}
              </select>
            </FieldLabel>
          )
        )}

        <FieldLabel label="Subject *">
          <select className={inputCls} value={v.subjectId} onChange={(e) => setV({ ...v, subjectId: e.target.value })}>
            <option value="">Select…</option>
            {snap.subjects.filter((s) => s.active).map((s) => (
              <option key={s.id} value={s.id}>{s.code} · {s.name}</option>
            ))}
          </select>
        </FieldLabel>
        <p className="text-[11.5px] text-[#6B5B51]">Class is linked from the instructor&apos;s Class Assignments so you only configure it in one place.</p>
      </div>
    </Overlay>
  );
};

/* ───────────────────────── Class assignments / HoF & Course OIC ───────────────────────── */
export const ClassAssignmentsView: React.FC<BaseProps & { mode: "all" | "supervisors" }> = ({ snap, loading, error, onRetry, onChanged, canAssign, mode }) => {
  const sup = mode === "supervisors";
  const [f, setF] = useState({ faculty: "ALL", course: "ALL", semester: "ALL", role: "ALL", status: "ACTIVE" });
  const [text, setText] = useState("");
  const [adding, setAdding] = useState(false);
  const [ending, setEnding] = useState<ClassAssignment | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLSelectElement>) => setF((p) => ({ ...p, [k]: e.target.value }));

  const rows = useMemo(() => {
    if (!snap) return [];
    const n = text.trim().toLowerCase();
    const cls = new Map(snap.classes.map((c) => [c.id, c]));
    return snap.classAssignments.filter((a) => {
      if (sup && a.role === "INSTRUCTOR") return false;
      if (f.faculty !== "ALL" && a.facultyId !== f.faculty) return false;
      if (f.course !== "ALL" && cls.get(a.classGroupId)?.courseId !== f.course) return false;
      if (f.semester !== "ALL" && a.semesterLabel !== f.semester) return false;
      if (f.role !== "ALL" && a.role !== f.role) return false;
      if (f.status === "ACTIVE" && a.endedAt) return false;
      if (f.status === "ENDED" && !a.endedAt) return false;
      if (n && !`${a.facultyName} ${a.employeeNo ?? ""} ${a.classCode} ${a.className}`.toLowerCase().includes(n)) return false;
      return true;
    });
  }, [snap, f, text, sup]);
  const semesters = useMemo(() => [...new Set(snap?.classes.map((c) => c.semesterLabel).filter(Boolean) as string[])], [snap]);
  const reset = () => { setF({ faculty: "ALL", course: "ALL", semester: "ALL", role: "ALL", status: "ACTIVE" }); setText(""); };
  const noun = sup ? "HoF and Course OIC assignments" : "class assignments";

  return (
    <>
      <Workspace<ClassAssignment>
        icon={sup ? <Star /> : <Monitor />} title={sup ? "HoF & Course OIC" : "Class Assignments"}
        subtitle={sup ? "Head of Faculty and Course Officer-in-Charge responsibilities for class groups." : "Manage faculty responsibilities for class groups. This is separate from subject assignments and from cadet class allotment."}
        addLabel={sup ? "Assign Responsibility" : "Assign Class"} canAdd={canAssign && !!snap} onAdd={() => setAdding(true)}
        head={["Class", "Course", "Stream", "Semester", "Instructor", "Emp ID", "Role", "Status", "Actions"]} colCount={9}
        rows={rows} loading={loading} error={error} onRetry={onRetry} filtered={f.status !== "ACTIVE" || Object.entries(f).some(([k, v]) => k !== "status" && v !== "ALL") || !!text} noun={noun}
        onReset={reset} text={text} setText={setText} notice={notice} dismissNotice={() => setNotice(null)}
        onExport={() => downloadCsv(sup ? "nda_hof_oic" : "nda_class_assignments", ["Class", "Course", "Stream", "Semester", "Instructor", "Employee ID", "Role", "From", "Status"], rows.map((a) => [a.classCode, a.courseCode, a.streamName, a.semesterLabel, a.facultyName, a.employeeNo, roleLabel(a.role), a.fromDate, a.endedAt ? "Ended" : "Active"]))}
        filters={<>
          <FieldLabel label="Instructor"><select className={inputCls} value={f.faculty} onChange={set("faculty")}><option value="ALL">All instructors</option>{snap?.faculty.map((x) => <option key={x.id} value={x.id}>{x.fullName}</option>)}</select></FieldLabel>
          <FieldLabel label="Course"><select className={inputCls} value={f.course} onChange={set("course")}><option value="ALL">All courses</option>{snap?.courses.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}</select></FieldLabel>
          <FieldLabel label="Semester"><select className={inputCls} value={f.semester} onChange={set("semester")}><option value="ALL">All semesters</option>{semesters.map((s) => <option key={s}>{s}</option>)}</select></FieldLabel>
          <FieldLabel label="Role"><select className={inputCls} value={f.role} onChange={set("role")}><option value="ALL">All roles</option>{!sup && <option value="INSTRUCTOR">Instructor</option>}<option value="COURSE_OIC">Course OIC</option><option value="HOF">HoF</option></select></FieldLabel>
          <FieldLabel label="Status"><select className={inputCls} value={f.status} onChange={set("status")}><option value="ACTIVE">Active</option><option value="ENDED">Ended</option><option value="ALL">All</option></select></FieldLabel>
        </>}
        renderRow={(a, i) => (
          <tr key={a.id} className={rowCls(i)}>
            <td className="px-3 pl-5 whitespace-nowrap"><span className="inline-block px-2 py-0.5 rounded-md bg-[#FBF3DF] border border-[#E6D3A6] text-[#6B4E12] text-[11.5px] font-semibold">{a.classCode}</span> <span className="text-[#6B5B51]">{a.className}</span></td>
            <td className="px-3 whitespace-nowrap">{a.courseCode ?? <NotConfigured>—</NotConfigured>}</td>
            <td className="px-3 whitespace-nowrap">{a.streamName ?? <NotConfigured>—</NotConfigured>}</td>
            <td className="px-3 whitespace-nowrap">{a.semesterLabel ?? <NotConfigured>—</NotConfigured>}</td>
            <td className="px-3 font-semibold whitespace-nowrap">{a.facultyName}</td>
            <td className="px-3 font-mono whitespace-nowrap">{a.employeeNo ?? <NotConfigured>—</NotConfigured>}</td>
            <td className="px-3"><RoleBadge role={roleLabel(a.role)} /></td>
            <td className="px-3"><StatusEnded ended={!!a.endedAt} /></td>
            <td className="px-3 text-center">{canAssign && !a.endedAt ? <button type="button" className={`${ghostBtn} !h-7 !px-2.5`} onClick={() => setEnding(a)}>End</button> : <span className="text-[#8C7A6B]">—</span>}</td>
          </tr>
        )}
      />
      {adding && snap && <AddClass snap={snap} sup={sup} onClose={() => setAdding(false)} onSaved={() => { setAdding(false); setNotice("Assignment created."); onChanged(); }} />}
      {ending && <ConfirmEnd what={`${ending.facultyName} · ${roleLabel(ending.role)} · ${ending.classCode}`} onClose={() => setEnding(null)} onConfirm={async () => { await endClassAssignment(ending.id); setEnding(null); setNotice("Assignment ended."); onChanged(); }} />}
    </>
  );
};

const AddClass: React.FC<{ snap: FacultySnapshot; sup: boolean; onClose: () => void; onSaved: () => void }> = ({ snap, sup, onClose, onSaved }) => {
  const [v, setV] = useState<{ facultyId: string; classGroupId: string; role: ClassRole }>({ facultyId: "", classGroupId: "", role: sup ? "COURSE_OIC" : "INSTRUCTOR" });
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <Overlay title={sup ? "Assign HoF / Course OIC" : "Assign class"} subtitle="Faculty · class group · role" onClose={onClose}
      footer={<><button type="button" className={ghostBtn} onClick={onClose}>Cancel</button><button type="button" className={primaryBtn} disabled={busy || !v.facultyId || !v.classGroupId} onClick={async () => { setBusy(true); setErr(null); try { await createClassAssignment(v); onSaved(); } catch (e) { setErr(errorMessage(e, "Could not create the assignment")); setBusy(false); } }}>{busy ? "Saving…" : "Assign"}</button></>}>
      <div className="space-y-3">
        {err && <div role="alert" className="p-3 rounded-lg bg-[#FCE8E6] text-xs text-[#B3261E]">{err}</div>}
        <FieldLabel label="Instructor *"><select className={inputCls} value={v.facultyId} onChange={(e) => setV({ ...v, facultyId: e.target.value })}><option value="">Select…</option>{snap.faculty.filter((f) => f.active).map((f) => <option key={f.id} value={f.id}>{f.fullName}{f.employeeNo ? ` (${f.employeeNo})` : ""}</option>)}</select></FieldLabel>
        <FieldLabel label="Class *"><select className={inputCls} value={v.classGroupId} onChange={(e) => setV({ ...v, classGroupId: e.target.value })}><option value="">Select…</option>{snap.classes.filter((c) => c.active).map((c) => <option key={c.id} value={c.id}>{c.code} · {c.name}</option>)}</select></FieldLabel>
        <FieldLabel label="Role *"><select className={inputCls} value={v.role} onChange={(e) => setV({ ...v, role: e.target.value as ClassRole })}>{!sup && <option value="INSTRUCTOR">Instructor</option>}<option value="COURSE_OIC">Course OIC</option><option value="HOF">HoF</option></select></FieldLabel>
        <p className="text-[11.5px] text-[#6B5B51]">A duplicate active assignment is rejected by the server.</p>
      </div>
    </Overlay>
  );
};
