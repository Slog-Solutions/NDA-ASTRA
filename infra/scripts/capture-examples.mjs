#!/usr/bin/env node
/**
 * Captures REAL request/response pairs from a running API seeded with the fictional demo data and writes
 * docs/backend/EXAMPLES.md. Usage: API=http://localhost:4100 node infra/scripts/capture-examples.mjs
 */
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "../..");
const API = (process.env.API ?? "http://localhost:4100") + "/api/v1";
const creds = Object.fromEntries(fs.readFileSync(path.join(root, ".demo-credentials.txt"), "utf8").split("\n").filter((l) => l.startsWith("demo.")).map((l) => { const [u, p] = l.trim().split(/\s+/); return [u, p]; }));

async function session(user) {
  const r = await fetch(`${API}/auth/login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username: user, password: creds[user] }) });
  const cookie = r.headers.get("set-cookie").split(";")[0];
  const me = await (await fetch(`${API}/auth/me`, { headers: { cookie } })).json();
  return { cookie, csrf: me.csrfToken };
}
const trim = (v, depth = 0) => {
  if (Array.isArray(v)) return v.slice(0, 2).map((x) => trim(x, depth + 1));
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).slice(0, 18).map(([k, x]) => [k, trim(x, depth + 1)]));
  return v;
};
const out = ["# Real API examples", "", "> Captured from a running server seeded with **fictional demo data** (`pnpm db:seed`). Lists are trimmed to 2 items. Regenerate: `node infra/scripts/capture-examples.mjs`.", ""];
async function call(title, who, method, url, body) {
  const s = who ? await session(who) : null;
  const headers = { "content-type": "application/json", ...(s ? { cookie: s.cookie } : {}), ...(s && method !== "GET" ? { "x-csrf-token": s.csrf } : {}) };
  const r = await fetch(API + url, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const ct = r.headers.get("content-type") ?? "";
  const data = ct.includes("json") ? trim(await r.json()) : `<${ct} body>`;
  out.push(`## ${title}`, `**${method} /api/v1${url}** · as \`${who ?? "anonymous"}\``, body ? "```json\n// request\n" + JSON.stringify(body, null, 2) + "\n```" : "", `**→ ${r.status}**`, "```json\n" + JSON.stringify(data, null, 2) + "\n```", "");
  return data;
}

await call("Login (success sets an HttpOnly cookie; body carries no token)", null, "POST", "/auth/login", { username: "demo.resultadmin", password: creds["demo.resultadmin"] });
await call("Login (failure — identical for unknown user and wrong password)", null, "POST", "/auth/login", { username: "nobody", password: "wrong-password-1" });
await call("Current user, permissions and CSRF token", "demo.resultadmin", "GET", "/auth/me");
await call("Unauthenticated request", null, "GET", "/cadets");
await call("Cadet list (search, filter, sort, paginate)", "demo.resultadmin", "GET", "/cadets?q=Demo&sortBy=academyNumber&sortDir=desc&pageSize=2");
await call("Cadet list as an instructor — only cadets of assigned classes", "demo.instructor1", "GET", "/cadets?pageSize=2");
await call("Cadet list as an unassigned-class instructor", "demo.instructor2", "GET", "/cadets?pageSize=2");
await call("Cadet statistics", "demo.resultadmin", "GET", "/cadets/stats");
await call("Create cadet — validation error", "demo.resultadmin", "POST", "/cadets", { academyNumber: "", fullName: "x" });
await call("Dashboard overview (administrator)", "demo.resultadmin", "GET", "/dashboard/overview");
await call("Dashboard overview (instructor, scoped)", "demo.instructor1", "GET", "/dashboard/overview");
await call("Dashboard performance (no runs yet → empty, honest)", "demo.resultadmin", "GET", "/dashboard/performance");
await call("Dashboard compilation status", "demo.resultadmin", "GET", "/dashboard/compilation-status");
await call("Dashboard upcoming examinations", "demo.resultadmin", "GET", "/dashboard/upcoming-examinations");
await call("Dashboard recent activities", "demo.resultadmin", "GET", "/dashboard/recent-activities?limit=3");
const mine = await call("Assessments visible to an instructor", "demo.instructor1", "GET", "/marks/assessments");
const id = mine.items?.[0]?.id;
if (id) {
  const roster = await call("Marks roster", "demo.instructor1", "GET", `/marks/assessments/${id}/roster`);
  await call("Marks save — row error (nothing is written)", "demo.instructor1", "PUT", `/marks/assessments/${id}/entries`, { entries: [{ cadetId: roster.rows[0].cadet.id, marks: 9999 }] });
  await call("Marks roster for an unassigned instructor", "demo.instructor2", "GET", `/marks/assessments/${id}/roster`);
}
// ── Phase 2: examinations, marks work queue, validation report, compilation ──
const pols = await call("Policy versions (the fictional DEMO policy is flagged and can never be confirmed)", "demo.resultadmin", "GET", "/policies/versions");
const demoPolicy = pols.items?.[0]?.id;
const cls = await call("Classes", "demo.resultadmin", "GET", "/masters/classes");
const classA = cls.items?.find((c) => c.code === "DEMO-CLS-A")?.id;
await call("Assessments with their full academic context", "demo.examadmin", "GET", "/examinations/assessments?pageSize=2");
await call("Assessment weightages per subject", "demo.examadmin", "GET", "/assessment-weightages?classGroupId=" + classA);
await call("Instructor work queue (built only from the caller's own assignments)", "demo.instructor1", "GET", "/faculty/marks-work");
if (classA && demoPolicy) {
  await call("Pre-compilation validation report (classified issues; nothing is written)", "demo.resultadmin", "POST", "/results/validate", { classGroupId: classA, policyVersionId: demoPolicy });
  const run = await call("Compile (synchronous) - a preview under the DEMO policy", "demo.resultadmin", "POST", "/results", { classGroupId: classA, policyVersionId: demoPolicy, idempotencyKey: "doc-example-" + Date.now() });
  const rid = run.runs?.[0]?.id;
  if (rid) {
    await call("Run status / progress", "demo.resultadmin", "GET", "/results/" + rid + "/status");
    await call("Why approval is refused for this run", "demo.principal", "POST", "/results/" + rid + "/advance", { to: "APPROVED" });
    await call("Illegal transition (a step cannot be skipped)", "demo.principal", "POST", "/results/" + rid + "/advance", { to: "PUBLISHED" });
    await call("State history", "demo.resultadmin", "GET", "/results/" + rid + "/transitions");
  }
  await call("Duplicate active run for the same scope", "demo.resultadmin", "POST", "/results", { classGroupId: classA, policyVersionId: demoPolicy, idempotencyKey: "doc-example-dup-" + Date.now() });
}
await call("Relative grading: what is required (no method ships - NDA formula unknown)", "demo.resultadmin", "GET", "/grading-policies/relative-methods");
await call("Reports catalog", "demo.resultadmin", "GET", "/reports");
await call("Blocked report (policy undecided)", "demo.resultadmin", "GET", "/reports/best-5");
await call("Policy versions (demo policy is not usable for final results)", "demo.resultadmin", "GET", "/policies/versions");
await call("Technical admin cannot touch marks", "demo.techadmin", "GET", "/marks/assessments");
await call("Certificate Key (undefined mechanism)", "demo.principal", "POST", "/moderation/certificate-key/verify", {});

fs.mkdirSync(path.join(root, "docs/backend"), { recursive: true });
fs.writeFileSync(path.join(root, "docs/backend/EXAMPLES.md"), out.join("\n"));
console.log("wrote docs/backend/EXAMPLES.md");
