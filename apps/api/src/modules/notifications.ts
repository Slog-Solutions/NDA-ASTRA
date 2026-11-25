import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { asyncHandler, parse } from "../http.js";
import { cadetScopeWhere } from "../policies/cadetScope.js";

/**
 * Work-item notifications and global search. Everything is computed from live records and the caller's
 * permissions — nothing is stored, nothing is invented, and an empty system returns empty lists.
 */
export const notificationsRouter = Router();
export const searchRouter = Router();

type Severity = "info" | "warning" | "success" | "danger";
interface Item { id: string; title: string; message: string; timeAgo: string; read: boolean; severity: Severity; link?: string }

function ago(d: Date | null | undefined): string {
  if (!d) return "";
  const mins = Math.floor((Date.now() - d.getTime()) / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min${mins > 1 ? "s" : ""} ago`;
  const h = Math.floor(mins / 60);
  if (h < 24) return `${h} hour${h > 1 ? "s" : ""} ago`;
  const days = Math.floor(h / 24);
  return `${days} day${days > 1 ? "s" : ""} ago`;
}

notificationsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const can = (p: string) => req.auth!.permissions.has(p);
    const items: Item[] = [];
    const push = (id: string, title: string, message: string, severity: Severity, at: Date | null, link?: string) =>
      items.push({ id, title, message, timeAgo: ago(at), read: false, severity, link });

    if (can("marks.correct_approve")) {
      const n = await prisma.marksCorrection.count({ where: { status: "PENDING" } });
      if (n > 0) push("corrections-pending", "Marks corrections awaiting decision", `${n} correction request${n > 1 ? "s" : ""} pending.`, "warning", null, "/dashboard/marks/corrections");
    }
    if (can("marks.resolve_absentee")) {
      const n = await prisma.absenteeRecord.count({ where: { resolutionStatus: "PENDING" } });
      if (n > 0) push("absentees-pending", "Absentee / ATC cases unresolved", `${n} case${n > 1 ? "s" : ""} need a treatment before compilation.`, "warning", null);
    }
    const stateWork: [string, string, string, string][] = [
      ["results.review", "COMPILED", "Compiled results awaiting review", "/results/review"],
      ["results.approve", "UNDER_REVIEW", "Results under review awaiting approval", "/results/approval"],
      ["results.publish", "APPROVED", "Approved results ready to publish", "/results/publication"],
    ];
    for (const [perm, state, title, link] of stateWork) {
      if (!can(perm)) continue;
      const runs = await prisma.resultCompilationRun.findMany({ where: { state: state as never }, select: { id: true, scopeLabel: true, startedAt: true }, orderBy: { startedAt: "desc" }, take: 5 });
      for (const r of runs) push(`run-${state}-${r.id}`, title, r.scopeLabel, "info", r.startedAt, link);
    }
    if (can("results.moderate")) {
      const n = await prisma.moderationRequest.count({ where: { status: { in: ["REQUESTED", "UNDER_REVIEW"] } } });
      if (n > 0) push("moderation-open", "Moderation requests open", `${n} request${n > 1 ? "s" : ""} awaiting a decision.`, "warning", null, "/moderation/requests");
    }
    if (can("marks.enter") && req.auth!.facultyId) {
      const asg = await prisma.facultySubjectAssignment.findMany({ where: { facultyId: req.auth!.facultyId, endedAt: null }, select: { subjectId: true, classGroupId: true } });
      if (asg.length) {
        const open = await prisma.assessment.findMany({ where: { status: "OPEN", OR: asg }, select: { id: true, title: true, entryClosesAt: true }, orderBy: { entryClosesAt: "asc" }, take: 5 });
        for (const a of open) {
          const soon = a.entryClosesAt && a.entryClosesAt.getTime() - Date.now() < 3 * 86400000;
          push(`assessment-${a.id}`, "Marks entry open", a.title, soon ? "warning" : "info", null, "/dashboard/marks");
        }
      }
    }
    res.json({ notifications: items, unreadCount: items.length });
  }),
);

searchRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const { q } = parse(z.object({ q: z.string().trim().min(2).max(80) }), req.query);
    const can = (p: string) => req.auth!.permissions.has(p);
    const ci = { contains: q, mode: "insensitive" as const };
    const results: { category: string; title: string; subtitle: string; link: string }[] = [];

    if (can("cadet.read")) {
      const scope = await cadetScopeWhere(req.auth!); // an instructor only finds cadets of their own classes
      const cadets = await prisma.cadet.findMany({
        where: { AND: [{ OR: [{ academyNumber: ci }, { fullName: ci }, { fullNameHindi: ci }] }, ...(scope ? [scope] : [])] },
        select: { id: true, academyNumber: true, fullName: true, status: true }, take: 5, orderBy: { academyNumber: "asc" },
      });
      for (const c of cadets) results.push({ category: "Cadets", title: c.fullName, subtitle: `${c.academyNumber} · ${c.status}`, link: `/dashboard/cadets/${c.id}` });
    }
    if (can("faculty.read")) {
      const f = await prisma.faculty.findMany({ where: { OR: [{ fullName: ci }, { employeeNo: ci }] }, select: { id: true, fullName: true, employeeNo: true, rank: true }, take: 5 });
      for (const x of f) results.push({ category: "Faculty", title: x.fullName, subtitle: [x.employeeNo, x.rank].filter(Boolean).join(" · "), link: `/dashboard/faculty/${x.id}` });
    }
    if (can("subject.read")) {
      const s = await prisma.subject.findMany({ where: { OR: [{ code: ci }, { name: ci }] }, select: { code: true, name: true }, take: 5 });
      for (const x of s) results.push({ category: "Subjects", title: x.name, subtitle: x.code, link: "/dashboard/academics" });
    }
    res.json({ results });
  }),
);
