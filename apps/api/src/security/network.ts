import { prisma } from "../db.js";

function ipv4ToInt(ip: string): number | null {
  const m = ip.replace(/^::ffff:/, "").match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return null;
  const o = m.slice(1).map(Number) as number[];
  if (o.some((x) => x > 255)) return null;
  return ((o[0]! << 24) | (o[1]! << 16) | (o[2]! << 8) | o[3]!) >>> 0;
}

export function ipInCidr(ip: string, cidr: string): boolean {
  if (ip === "::1" && (cidr === "::1/128" || cidr === "127.0.0.1/32")) return true;
  const [base, bitsStr = "32"] = cidr.split("/");
  const a = ipv4ToInt(ip === "::1" ? "127.0.0.1" : ip);
  const b = ipv4ToInt(base ?? "");
  const bits = Number(bitsStr);
  if (a === null || b === null || !(bits >= 0 && bits <= 32)) return false;
  const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
  return (a & mask) === (b & mask);
}

/** If any active network rule exists, the client IP must match one. With no rules, all LAN clients are allowed. */
export async function isNetworkAllowed(ip: string | undefined): Promise<boolean> {
  const rules = await prisma.trustedNetworkRule.findMany({ where: { active: true } });
  if (rules.length === 0) return true;
  if (!ip) return false;
  return rules.some((r) => ipInCidr(ip, r.cidr));
}
