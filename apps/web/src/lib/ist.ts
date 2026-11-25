/** Institutional time (Asia/Kolkata) formatting. The server stores instants; every screen shows IST. */
const TZ = "Asia/Kolkata";
const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: TZ, ...o });
export const istDate = (iso: string) => fmt({ day: "2-digit", month: "short", year: "numeric" }).format(new Date(iso));
export const istTime = (iso: string) => fmt({ hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));
export const istDateTime = (iso: string) => `${istDate(iso)}, ${istTime(iso)}`;
/** "YYYY-MM-DDTHH:mm" in IST, for a datetime-local input. */
export const istInput = (iso: string) => {
  const p = Object.fromEntries(fmt({ year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour === "24" ? "00" : p.hour}:${p.minute}`;
};
