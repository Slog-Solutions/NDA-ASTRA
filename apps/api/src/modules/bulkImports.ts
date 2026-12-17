import { Router } from "express";
import { prisma } from "../db.js";
import { buildImportRouter, type ImportSpec, type ParsedRow } from "../services/csvImport.js";
import { parseInstitutional } from "../utils/time.js";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CODE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,29}$/;
const dupes = <T>(vals: T[]) => { const seen = new Set<T>(); const d = new Set<T>(); for (const v of vals) { if (seen.has(v)) d.add(v); seen.add(v); } return d; };

// ───────────────────────── Faculty ─────────────────────────
interface FacultyRow { employeeNo: string; fullName: string; rank: string; designation: string; email: string; phone: string; qualifications: string; specialization: string; departmentCodes: string[] }

const facultySpec: ImportSpec<FacultyRow> = {
  kind: "faculty",
  entityType: "Faculty",
  permission: "faculty.manage",
  headers: ["employeeNo", "fullName", "rank", "designation", "email", "phone", "qualifications", "specialization", "departmentCodes"],
  required: ["employeeNo", "fullName"],
  columnHelp: {
    employeeNo: "Required, unique. Existing employee numbers are never overwritten.", fullName: "Required.", rank: "Optional.", designation: "Optional.",
    email: "Optional; must be a valid address.", phone: "Optional.", qualifications: "Optional.", specialization: "Optional.",
    departmentCodes: "Optional; existing department codes separated by ';'. Departments are never created by an import.",
  },
  async validate(recs) {
    const nos = recs.map((r) => r.employeeNo ?? "");
    const existing = new Set((await prisma.faculty.findMany({ where: { employeeNo: { in: nos.filter(Boolean) } }, select: { employeeNo: true } })).map((f) => f.employeeNo));
    const depts = new Map((await prisma.department.findMany({ select: { code: true, active: true } })).map((d) => [d.code, d.active]));
    const dupNo = dupes(nos.filter(Boolean));
    const dupEmail = dupes(recs.map((r) => (r.email ?? "").toLowerCase()).filter(Boolean));
    const rows: ParsedRow<FacultyRow>[] = recs.map((r, i) => {
      const errors: string[] = [];
      const d: FacultyRow = { employeeNo: r.employeeNo ?? "", fullName: r.fullName ?? "", rank: r.rank ?? "", designation: r.designation ?? "", email: r.email ?? "", phone: r.phone ?? "", qualifications: r.qualifications ?? "", specialization: r.specialization ?? "", departmentCodes: (r.departmentCodes ?? "").split(";").map((s) => s.trim()).filter(Boolean) };
      if (!d.employeeNo) errors.push("employeeNo is required"); else if (d.employeeNo.length > 40) errors.push("employeeNo: at most 40 characters");
      if (!d.fullName) errors.push("fullName is required"); else if (d.fullName.length > 160) errors.push("fullName: at most 160 characters");
      if (d.employeeNo && existing.has(d.employeeNo)) errors.push("employeeNo already exists (existing records are never overwritten)");
      if (d.employeeNo && dupNo.has(d.employeeNo)) errors.push("duplicate employeeNo within this file");
      if (d.email && !EMAIL.test(d.email)) errors.push("email: not a valid address");
      if (d.email && dupEmail.has(d.email.toLowerCase())) errors.push("duplicate email within this file");
      for (const f of ["rank", "designation"] as const) if (d[f].length > 80) errors.push(`${f}: at most 80 characters`);
      for (const code of d.departmentCodes) { if (!depts.has(code)) errors.push(`departmentCodes: "${code}" not found`); else if (!depts.get(code)) errors.push(`departmentCodes: "${code}" is inactive`); }
      if (new Set(d.departmentCodes).size !== d.departmentCodes.length) errors.push("departmentCodes: repeated code");
      return { line: i + 2, data: d, errors };
    });
    return { rows, fingerprint: { existing: [...existing].sort(), depts: [...depts].sort() } };
  },
  async commit(tx, rows) {
    const depts = new Map((await tx.department.findMany()).map((d) => [d.code, d.id]));
    for (const r of rows) {
      await tx.faculty.create({ data: { employeeNo: r.employeeNo, fullName: r.fullName, rank: r.rank || null, designation: r.designation || null, email: r.email || null, phone: r.phone || null, qualifications: r.qualifications || null, specialization: r.specialization || null, departments: { create: r.departmentCodes.map((c) => ({ departmentId: depts.get(c)! })) } } });
    }
    return { created: rows.length, userAccountsCreated: 0 };
  },
};

// ───────────────────────── Subjects (+ optional curriculum mapping) ─────────────────────────
interface SubjectRow { code: string; name: string; departmentCode: string; streamCode: string; curriculumVersion: string; semesterLabel: string; credits: string; isElective: boolean }

const subjectSpec: ImportSpec<SubjectRow> = {
  kind: "subjects",
  entityType: "Subject",
  permission: "subject.manage",
  headers: ["code", "name", "departmentCode", "streamCode", "curriculumVersion", "semesterLabel", "credits", "isElective"],
  required: ["code", "name"],
  columnHelp: {
    code: "Required, unique (letters, digits, . _ -).", name: "Required.", departmentCode: "Optional; an existing department code.",
    streamCode: "Mapping (all of streamCode, curriculumVersion, semesterLabel, credits or none): existing stream.",
    curriculumVersion: "Mapping: version number of an existing DRAFT curriculum of that stream (confirmed/retired curricula are never altered).",
    semesterLabel: "Mapping: label of an existing semester.", credits: "Mapping: > 0 and ≤ 30, at most 2 decimals.",
    isElective: "Mapping: yes/no (default no).",
  },
  async validate(recs) {
    const codes = recs.map((r) => r.code ?? "");
    const existing = new Map((await prisma.subject.findMany({ where: { code: { in: codes.filter(Boolean) } }, select: { id: true, code: true, name: true } })).map((s) => [s.code, s]));
    const depts = new Set((await prisma.department.findMany({ where: { active: true }, select: { code: true } })).map((d) => d.code));
    const streams = new Map((await prisma.academicStream.findMany({ select: { id: true, code: true } })).map((s) => [s.code, s.id]));
    const curricula = await prisma.curriculumVersion.findMany({ select: { id: true, streamId: true, version: true, status: true } });
    const sems = await prisma.semester.findMany({ select: { id: true, label: true } });
    const mapped = new Set((await prisma.curriculumSubject.findMany({ select: { curriculumId: true, semesterId: true, subjectId: true } })).map((m) => `${m.curriculumId}|${m.semesterId}|${m.subjectId}`));
    const dupCode = dupes(codes.filter(Boolean));
    const keys: string[] = [];
    const rows: ParsedRow<SubjectRow>[] = recs.map((r, i) => {
      const errors: string[] = [];
      const d: SubjectRow = { code: r.code ?? "", name: r.name ?? "", departmentCode: r.departmentCode ?? "", streamCode: r.streamCode ?? "", curriculumVersion: r.curriculumVersion ?? "", semesterLabel: r.semesterLabel ?? "", credits: r.credits ?? "", isElective: /^(yes|true|1)$/i.test(r.isElective ?? "") };
      if (!d.code) errors.push("code is required"); else if (!CODE.test(d.code)) errors.push("code: letters, digits, . _ - only (max 30)");
      if (!d.name) errors.push("name is required"); else if (d.name.length > 160) errors.push("name: at most 160 characters");
      if (r.isElective && !/^(yes|no|true|false|1|0)$/i.test(r.isElective)) errors.push("isElective: yes/no");
      if (d.departmentCode && !depts.has(d.departmentCode)) errors.push(`departmentCode "${d.departmentCode}" not found or inactive`);
      if (d.code && dupCode.has(d.code)) errors.push("duplicate code within this file");
      const ex = existing.get(d.code);
      const mapCols = [d.streamCode, d.curriculumVersion, d.semesterLabel, d.credits];
      const wantsMap = mapCols.some(Boolean);
      if (wantsMap && !mapCols.every(Boolean)) errors.push("curriculum mapping needs streamCode, curriculumVersion, semesterLabel and credits together");
      if (ex) {
        if (!wantsMap) errors.push("code already exists (existing subjects are never overwritten)");
        else if (ex.name !== d.name) errors.push(`code exists with a different name ("${ex.name}"); an import never renames subjects`);
      }
      if (wantsMap && mapCols.every(Boolean)) {
        const sid = streams.get(d.streamCode);
        if (!sid) errors.push(`streamCode "${d.streamCode}" not found`);
        const ver = Number(d.curriculumVersion);
        const cur = sid && Number.isInteger(ver) ? curricula.find((c) => c.streamId === sid && c.version === ver) : undefined;
        if (sid && !cur) errors.push(`curriculum version ${d.curriculumVersion} of stream "${d.streamCode}" not found`);
        else if (cur && cur.status !== "DRAFT") errors.push(`curriculum is ${cur.status}; mappings of non-DRAFT curricula are not changed by import`);
        const sm = sems.filter((s) => s.label === d.semesterLabel);
        if (sm.length === 0) errors.push(`semesterLabel "${d.semesterLabel}" not found`);
        else if (sm.length > 1) errors.push(`semesterLabel "${d.semesterLabel}" is ambiguous (${sm.length} semesters share it)`);
        if (!/^\d{1,2}(\.\d{1,2})?$/.test(d.credits) || Number(d.credits) <= 0 || Number(d.credits) > 30) errors.push("credits: a number > 0 and ≤ 30 with at most 2 decimals");
        if (cur && sm.length === 1) {
          const key = `${cur.id}|${sm[0]!.id}|${d.code}`;
          if (ex && mapped.has(`${cur.id}|${sm[0]!.id}|${ex.id}`)) errors.push("this subject is already mapped to that curriculum and semester");
          if (keys.includes(key)) errors.push("duplicate mapping within this file");
          keys.push(key);
        }
      }
      return { line: i + 2, data: d, errors };
    });
    return { rows, fingerprint: { existing: [...existing.keys()].sort(), mapped: mapped.size, curricula: curricula.map((c) => `${c.id}:${c.status}`).sort(), sems: sems.length, depts: [...depts].sort() } };
  },
  async commit(tx, rows) {
    const depts = new Map((await tx.department.findMany()).map((d) => [d.code, d.id]));
    const streams = new Map((await tx.academicStream.findMany()).map((s) => [s.code, s.id]));
    let subjects = 0, mappings = 0;
    for (const r of rows) {
      let subject = await tx.subject.findUnique({ where: { code: r.code } });
      if (!subject) { subject = await tx.subject.create({ data: { code: r.code, name: r.name, departmentId: r.departmentCode ? depts.get(r.departmentCode)! : null } }); subjects++; }
      if (r.streamCode) {
        const cur = await tx.curriculumVersion.findFirstOrThrow({ where: { streamId: streams.get(r.streamCode)!, version: Number(r.curriculumVersion), status: "DRAFT" } });
        const sem = await tx.semester.findFirstOrThrow({ where: { label: r.semesterLabel } });
        await tx.curriculumSubject.create({ data: { curriculumId: cur.id, semesterId: sem.id, subjectId: subject.id, credits: r.credits, isElective: r.isElective } });
        mappings++;
      }
    }
    return { subjectsCreated: subjects, curriculumMappingsCreated: mappings };
  },
};

// ───────────────────────── Examination schedules ─────────────────────────
interface ScheduleRow { examTypeCode: string; title: string; startsAt: Date | null; endsAt: Date | null; venue: string; notes: string; subjectCode: string; classCode: string; semesterLabel: string; assessmentTitle: string }

const scheduleSpec: ImportSpec<ScheduleRow> = {
  kind: "examination-schedules",
  entityType: "ExaminationSchedule",
  permission: "examination.schedule",
  headers: ["examTypeCode", "title", "startsAt", "endsAt", "venue", "notes", "subjectCode", "classCode", "semesterLabel", "assessmentTitle"],
  required: ["examTypeCode", "title", "startsAt", "endsAt"],
  columnHelp: {
    examTypeCode: "Required; an active examination type code.", title: "Required.",
    startsAt: "Required, ISO date-time. Without a zone designator it is read as Asia/Kolkata (IST).", endsAt: "Required, after startsAt.",
    venue: "Optional.", notes: "Optional.", subjectCode: "Optional; existing subject.", classCode: "Optional; existing class group. A class cannot have two overlapping schedules.",
    semesterLabel: "Optional; must match the class's semester when both are given.",
    assessmentTitle: "Optional; needs subjectCode and classCode; must name an existing assessment of that exam type.",
  },
  async validate(recs) {
    const types = new Map((await prisma.examinationType.findMany({ select: { id: true, code: true, active: true } })).map((t) => [t.code, t]));
    const subjects = new Map((await prisma.subject.findMany({ select: { id: true, code: true } })).map((s) => [s.code, s.id]));
    const classes = new Map((await prisma.classGroup.findMany({ select: { id: true, code: true, semesterId: true } })).map((c) => [c.code, c]));
    const sems = await prisma.semester.findMany({ select: { id: true, label: true } });
    const classIds = [...classes.values()].map((c) => c.id);
    const existingSched = await prisma.examinationSchedule.findMany({ where: { classGroupId: { in: classIds } }, select: { id: true, classGroupId: true, startsAt: true, endsAt: true, title: true, examTypeId: true } });
    const assessments = await prisma.assessment.findMany({ select: { id: true, title: true, subjectId: true, classGroupId: true, examTypeId: true } });
    const inFile: { classId: string; s: Date; e: Date }[] = [];
    const seen = new Set<string>();
    const rows: ParsedRow<ScheduleRow>[] = recs.map((r, i) => {
      const errors: string[] = [];
      const s = r.startsAt ? parseInstitutional(r.startsAt) : null, e = r.endsAt ? parseInstitutional(r.endsAt) : null;
      const d: ScheduleRow = { examTypeCode: r.examTypeCode ?? "", title: r.title ?? "", startsAt: s, endsAt: e, venue: r.venue ?? "", notes: r.notes ?? "", subjectCode: r.subjectCode ?? "", classCode: r.classCode ?? "", semesterLabel: r.semesterLabel ?? "", assessmentTitle: r.assessmentTitle ?? "" };
      const et = types.get(d.examTypeCode);
      if (!d.examTypeCode) errors.push("examTypeCode is required"); else if (!et) errors.push(`examTypeCode "${d.examTypeCode}" not found`); else if (!et.active) errors.push(`examination type "${d.examTypeCode}" is inactive`);
      if (!d.title) errors.push("title is required"); else if (d.title.length > 160) errors.push("title: at most 160 characters");
      if (!r.startsAt || !s) errors.push("startsAt: required, ISO date-time (e.g. 2030-03-01T09:00)");
      if (!r.endsAt || !e) errors.push("endsAt: required, ISO date-time");
      if (s && e && s >= e) errors.push("endsAt must be after startsAt");
      const subjectId = d.subjectCode ? subjects.get(d.subjectCode) : undefined;
      if (d.subjectCode && !subjectId) errors.push(`subjectCode "${d.subjectCode}" not found`);
      const cls = d.classCode ? classes.get(d.classCode) : undefined;
      if (d.classCode && !cls) errors.push(`classCode "${d.classCode}" not found`);
      if (d.semesterLabel) {
        const m = sems.filter((x) => x.label === d.semesterLabel);
        if (m.length === 0) errors.push(`semesterLabel "${d.semesterLabel}" not found`);
        else if (m.length > 1) errors.push(`semesterLabel "${d.semesterLabel}" is ambiguous`);
        else if (cls && cls.semesterId && cls.semesterId !== m[0]!.id) errors.push("semesterLabel does not match the class's semester");
      }
      if (d.assessmentTitle) {
        if (!subjectId || !cls || !et) errors.push("assessmentTitle needs valid subjectCode, classCode and examTypeCode");
        else if (!assessments.some((a) => a.title === d.assessmentTitle && a.subjectId === subjectId && a.classGroupId === cls.id && a.examTypeId === et.id)) errors.push(`no assessment "${d.assessmentTitle}" exists for that subject, class and examination type`);
      }
      if (cls && s && e) {
        const clash = existingSched.find((x) => x.classGroupId === cls.id && x.startsAt < e && x.endsAt > s);
        if (clash) errors.push(`class already has "${clash.title}" scheduled in that period`);
        if (inFile.some((x) => x.classId === cls.id && x.s < e && x.e > s)) errors.push("overlaps another row for the same class in this file");
        inFile.push({ classId: cls.id, s, e });
      }
      const dupKey = `${d.examTypeCode}|${d.title}|${s?.toISOString()}|${d.classCode}|${d.subjectCode}`;
      if (seen.has(dupKey)) errors.push("duplicate schedule row within this file"); seen.add(dupKey);
      if (cls && et && existingSched.some((x) => x.classGroupId === cls.id && x.examTypeId === et.id && x.title === d.title && s && x.startsAt.getTime() === s.getTime())) errors.push("this schedule already exists");
      return { line: i + 2, data: d, errors };
    });
    return { rows, fingerprint: { sched: existingSched.map((x) => `${x.id}:${x.startsAt.getTime()}`).sort(), types: [...types.keys()].sort(), assessments: assessments.length } };
  },
  async commit(tx, rows, req) {
    for (const r of rows) {
      const et = await tx.examinationType.findUniqueOrThrow({ where: { code: r.examTypeCode } });
      const subject = r.subjectCode ? await tx.subject.findUniqueOrThrow({ where: { code: r.subjectCode } }) : null;
      const cls = r.classCode ? await tx.classGroup.findUniqueOrThrow({ where: { code: r.classCode } }) : null;
      const assessment = r.assessmentTitle ? await tx.assessment.findFirstOrThrow({ where: { title: r.assessmentTitle, subjectId: subject!.id, classGroupId: cls!.id, examTypeId: et.id } }) : null;
      await tx.examinationSchedule.create({ data: { examTypeId: et.id, title: r.title, startsAt: r.startsAt!, endsAt: r.endsAt!, venue: r.venue || null, notes: r.notes || null, subjectId: subject?.id ?? null, classGroupId: cls?.id ?? null, semesterId: cls?.semesterId ?? null, assessmentId: assessment?.id ?? null, createdById: req.auth!.userId, published: false } });
    }
    return { created: rows.length, published: 0 };
  },
};

export const facultyImportRouter = buildImportRouter(facultySpec, Router());
export const subjectImportRouter = buildImportRouter(subjectSpec, Router());
export const scheduleImportRouter = buildImportRouter(scheduleSpec, Router());
