import { hash, verify } from "@node-rs/argon2";
import crypto from "node:crypto";

// Argon2id (algorithm: 2). Parameters follow OWASP guidance for interactive logins.
const OPTS = { algorithm: 2, memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;

export const hashPassword = (pw: string) => hash(pw, OPTS);
export const verifyPassword = (hashed: string, pw: string) => verify(hashed, pw).catch(() => false);

// Used to equalise timing when the username does not exist.
let dummy: Promise<string> | undefined;
export const dummyVerify = async (pw: string) => {
  dummy ??= hashPassword("timing-equaliser-not-a-credential");
  await verifyPassword(await dummy, pw);
};

export function passwordProblems(pw: string): string[] {
  const p: string[] = [];
  if (pw.length < 12) p.push("at least 12 characters");
  if (!/[a-z]/.test(pw)) p.push("a lowercase letter");
  if (!/[A-Z]/.test(pw)) p.push("an uppercase letter");
  if (!/[0-9]/.test(pw)) p.push("a digit");
  if (!/[^A-Za-z0-9]/.test(pw)) p.push("a symbol");
  return p;
}

export function generateTemporaryPassword(): string {
  const sets = ["ABCDEFGHJKLMNPQRSTUVWXYZ", "abcdefghijkmnopqrstuvwxyz", "23456789", "!@#$%*-_"];
  const all = sets.join("");
  const pick = (s: string) => s[crypto.randomInt(s.length)]!;
  const chars = [...sets.map(pick), ...Array.from({ length: 12 }, () => pick(all))];
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j]!, chars[i]!];
  }
  return chars.join("");
}
