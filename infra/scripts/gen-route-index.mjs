#!/usr/bin/env node
/**
 * Generates docs/backend/ROUTE_INDEX.md by reading the route source: HTTP method, URL, required permission(s)
 * and the Zod request schema exactly as written in code. Run: node infra/scripts/gen-route-index.mjs
 */
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "../..");
const mod = (f) => fs.readFileSync(path.join(root, "apps/api/src/modules", f), "utf8");
const app = fs.readFileSync(path.join(root, "apps/api/src/app.ts"), "utf8");

// routerVar -> mount prefix, and routerVar -> source file (from app.ts)
const prefix = {};
for (const m of app.matchAll(/mount\("([^"]+)",\s*([^)]+)\)/g)) for (const r of m[2].split(",").map((s) => s.trim())) prefix[r] = m[1];
const fileOf = {};
for (const m of app.matchAll(/import \{([^}]+)\} from "\.\/modules\/([\w]+)\.js"/g)) for (const r of m[1].split(",").map((s) => s.trim())) fileOf[r] = m[2] + ".ts";

const rows = [];
const squash = (s) => s.replace(/\s+/g, " ").trim();

for (const [routerVar, file] of Object.entries(fileOf)) {
  if (!prefix[routerVar]) continue;
  const src = mod(file);
  const re = new RegExp(`\\b${routerVar}\\.(get|post|put|patch|delete)\\(\\s*"([^"]*)"`, "g");
  const hits = [...src.matchAll(re)];
  const any = [...src.matchAll(/\b\w+Router\.(?:get|post|put|patch|delete)\(\s*"/g)].map((m) => m.index).sort((a, b) => a - b);
  for (const h of hits) {
    const end = any.find((i) => i > h.index) ?? src.length;
    const block = src.slice(h.index, end);
    const all = [...block.matchAll(/requirePermission\(([^)]*)\)/g)].map((m) => squash(m[1]).replace(/"/g, "`")).filter(Boolean);
    const anyOf = [...block.matchAll(/requireAnyPermission\(([^)]*)\)/g)].map((m) => squash(m[1]).replace(/"/g, "`"));
    const perm = [...all.map((p) => `all of: ${p}`), ...anyOf.map((p) => `any of: ${p}`)].join("; ") || (prefix[routerVar] === "/auth" ? "public / session (see handler)" : "authenticated (scope enforced in handler)");
    // resolve `parse(someConst, req.body)` to the const's Zod source (same file)
    const inline = (expr) => {
      const name = expr.trim();
      if (!/^\w+$/.test(name)) return squash(expr);
      const at = src.indexOf(`const ${name} =`);
      if (at < 0) return name;
      const lines = src.slice(at).split("\n");
      const take = [];
      for (let i = 0; i < lines.length; i++) { take.push(lines[i]); if (/;\s*$/.test(lines[i]) && (lines[i + 1] === undefined || lines[i + 1].trim() === "" || !/^\s/.test(lines[i + 1]))) break; }
      return squash(take.join(" ").replace(/^const \w+ =\s*/, "").replace(/;\s*$/, ""));
    };
    const body = [...block.matchAll(/parse\(([\s\S]*?),\s*req\.(body|query)\)/g)].map((m) => `${m[2]}: ${inline(m[1])}`);
    const sub = h[2] === "/" ? "" : h[2];
    rows.push({ method: h[1].toUpperCase(), url: `/api/v1${prefix[routerVar]}${sub}`, perm, body, file });
  }
}

// generic master-data CRUD
const masters = mod("masters.ts");
for (const m of masters.matchAll(/mastersRouter\.use\(\s*"(\/[^"]+)",\s*masterRouter\(\{([\s\S]*?)\}\),?\s*\)/g)) {
  const read = m[2].match(/read:\s*"([^"]+)"/)?.[1], manage = m[2].match(/manage:\s*"([^"]+)"/)?.[1];
  const create = squash(m[2].match(/create:\s*(z\.object\(\{[\s\S]*?\}\)),\s*searchFields/)?.[1] ?? "");
  const u = `/api/v1/masters${m[1]}`;
  rows.push({ method: "GET", url: u, perm: `all of: \`${read}\``, body: ["query: page, pageSize, q, active"], file: "masters.ts" });
  rows.push({ method: "GET", url: `${u}/:id`, perm: `all of: \`${read}\``, body: [], file: "masters.ts" });
  rows.push({ method: "POST", url: u, perm: `all of: \`${manage}\``, body: [`body: ${create}`], file: "masters.ts" });
  rows.push({ method: "PATCH", url: `${u}/:id`, perm: `all of: \`${manage}\``, body: ["body: any subset of the create fields"], file: "masters.ts" });
}

rows.sort((a, b) => a.url.localeCompare(b.url) || a.method.localeCompare(b.method));
let md = `# Route index (generated)\n\nGenerated from source by \`infra/scripts/gen-route-index.mjs\` — **${rows.length} endpoints**. Every route also requires an authenticated session without a pending forced password change (except \`/auth/*\`) and, for POST/PUT/PATCH/DELETE, the \`X-CSRF-Token\` header. Each URL is also served under the \`/api\` alias. "Scope enforced in handler" means record-level checks (assignment, lock, publication, cadet scope) apply on top of the permission. Request schemas are the Zod source verbatim.\n\n`;
let last = "";
for (const r of rows) {
  const g = r.url.split("/")[3] ?? "";
  if (g !== last) { md += `\n## /${g}\n\n`; last = g; }
  md += `### \`${r.method} ${r.url}\`\n- **Permission:** ${r.perm}\n- **Source:** \`modules/${r.file}\`\n`;
  for (const b of r.body) md += `- **Request** — \`${b.length > 700 ? b.slice(0, 700) + " …" : b}\`\n`;
  md += "\n";
}
fs.mkdirSync(path.join(root, "docs/backend"), { recursive: true });
fs.writeFileSync(path.join(root, "docs/backend/ROUTE_INDEX.md"), md);
console.log(`wrote docs/backend/ROUTE_INDEX.md (${rows.length} endpoints)`);
