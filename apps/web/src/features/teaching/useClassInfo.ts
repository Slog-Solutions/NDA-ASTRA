import { useEffect, useState } from "react";
import { api } from "./kit";
import type { ClassInfo } from "./AllocationParts";

/** Class → course/stream identity from the master data. Failure to load simply leaves names out (never invented). */
export function useClassInfo(): Map<string, ClassInfo> {
  const [m, setM] = useState<Map<string, ClassInfo>>(new Map());
  useEffect(() => {
    Promise.all([
      api<{ items: { id: string; code: string; name: string; courseId?: string; course?: { code: string } }[] }>("/api/v1/masters/classes?pageSize=200"),
      api<{ items: { id: string; code: string; name: string; stream?: { code: string; name: string } | null }[] }>("/api/v1/masters/courses?pageSize=200").catch(() => ({ items: [] as { id: string; code: string; name: string; stream?: { code: string; name: string } | null }[] })),
    ]).then(([cl, co]) => {
      const cm = new Map(co.items.map((c) => [c.id, c]));
      setM(new Map(cl.items.map((c) => { const course = c.courseId ? cm.get(c.courseId) : undefined; return [c.id, { id: c.id, code: c.code, name: c.name, courseId: c.courseId ?? null, courseCode: course?.code ?? c.course?.code ?? null, courseName: course?.name ?? null, stream: course?.stream?.name ?? null }] as [string, ClassInfo]; })));
    }).catch(() => undefined);
  }, []);
  return m;
}

/** Recurring (undated) unavailable day/period cells for one instructor, plus the number of dated absences. Reasons are never loaded into the UI. */
export function useUnavailability(facultyId: string | null, days: number[], periodNos: number[]) {
  const [state, setState] = useState<{ cells: Set<string>; dated: number }>({ cells: new Set(), dated: 0 });
  useEffect(() => {
    if (!facultyId) { setState({ cells: new Set(), dated: 0 }); return; }
    let live = true;
    api<{ items: { dayOfWeek: number | null; periodNo: number | null; fromDate: string | null; toDate: string | null }[] }>(`/api/v1/teaching/availability/${facultyId}`)
      .then((r) => {
        if (!live) return;
        const cells = new Set<string>(); let dated = 0;
        for (const u of r.items) {
          if (u.fromDate) { dated++; continue; }
          for (const d of days) for (const p of periodNos) if ((u.dayOfWeek === null || u.dayOfWeek === d) && (u.periodNo === null || u.periodNo === p)) cells.add(`${d}|${p}`);
        }
        setState({ cells, dated });
      }).catch(() => live && setState({ cells: new Set(), dated: 0 }));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facultyId, days.join(","), periodNos.join(",")]);
  return state;
}
