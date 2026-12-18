import { z } from "zod";

/** Institutional time zone (NDA, Pune). Pending official confirmation but used as the default per brief. */
export const INSTITUTION_TZ = "Asia/Kolkata";
/** IST has no DST and is a fixed UTC+05:30, so a fixed offset is exact. */
const IST_OFFSET = "+05:30";

const HAS_ZONE = /(Z|[+-]\d{2}:?\d{2})$/i;

/**
 * Deadline interpretation rule: an ISO date/time WITHOUT a zone designator is read as Asia/Kolkata local time;
 * one WITH a designator (Z or ±hh:mm) is honoured exactly. Everything is stored as UTC instants.
 */
export function parseInstitutional(input: string): Date | null {
  const s = input.trim();
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(s);
  const iso = dateOnly ? `${s}T00:00:00${IST_OFFSET}` : HAS_ZONE.test(s) ? s : `${s}${IST_OFFSET}`;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Zod type for request dates: accepts Date, epoch ms, or ISO strings with the IST-default rule above. */
export const instDate = z.preprocess((v) => {
  if (v instanceof Date) return v;
  if (typeof v === "number") return new Date(v);
  if (typeof v === "string") return parseInstitutional(v) ?? new Date(NaN);
  return v;
}, z.date({ invalid_type_error: "Invalid date/time" }).refine((d) => !Number.isNaN(d.getTime()), "Invalid date/time"));

/** One display format everywhere: "18 Dec 2026, 21:53:19 IST" (Asia/Kolkata, 24-hour, seconds included). */
const fmt = new Intl.DateTimeFormat("en-GB", { timeZone: INSTITUTION_TZ, day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
export const formatIst = (d: Date | string | null | undefined): string | null => (d ? `${fmt.format(new Date(d)).replace(" at ", ", ")} IST` : null);

/** Adds `<key>Ist` display strings next to UTC instants so UIs never guess the zone. */
export function withIst<T extends Record<string, any>>(o: T, keys: string[]): T & Record<string, string | null> {
  const out: Record<string, any> = { ...o };
  for (const k of keys) if (k in o) out[`${k}Ist`] = formatIst(o[k]);
  return out as T & Record<string, string | null>;
}
