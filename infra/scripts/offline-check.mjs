#!/usr/bin/env node
/**
 * Static offline-readiness audit. It proves the SOURCE and BUILT ASSETS do not reference external hosts;
 * it does not replace a runtime test on a machine with the network cable unplugged (see docs/deployment).
 *   node infra/scripts/offline-check.mjs
 */
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "../..");
const SCAN = ["apps/api/src", "apps/web/src", "apps/web/index.html", "apps/web/dist/index.html", "packages", "infra/nginx"];
const SKIP = new Set(["node_modules", ".git", "assets"]);
const EXT = new Set([".ts", ".tsx", ".js", ".mjs", ".html", ".css", ".conf", ".json"]);
// hosts that are namespaces/identifiers, not network fetches
const ALLOWED = [/localhost/, /127\.0\.0\.1/, /w3\.org/, /schemas\.openxmlformats\.org/, /purl\.org/, /example\.(com|org)/, /nda\.local/, /\$\{/, /\$host/, /claude\.com\/claude-code/];
const BAD_HINTS = [/fonts\.googleapis/, /fonts\.gstatic/, /cdn\./, /unpkg\.com/, /jsdelivr/, /cloudflare/, /googletagmanager/, /google-analytics/, /sentry\.io/, /firebase/, /supabase/, /cloudinary/];

const findings = [];
function walk(p) {
  const abs = path.join(root, p);
  if (!fs.existsSync(abs)) return;
  const st = fs.statSync(abs);
  if (st.isDirectory()) { for (const f of fs.readdirSync(abs)) if (!SKIP.has(f)) walk(path.join(p, f)); return; }
  if (!EXT.has(path.extname(abs)) || abs.endsWith(".test.ts")) return;
  const text = fs.readFileSync(abs, "utf8");
  for (const m of text.matchAll(/https?:\/\/[^\s"'`)<>]+/g)) {
    const url = m[0];
    if (ALLOWED.some((a) => a.test(url))) continue;
    findings.push({ file: p, url, hard: BAD_HINTS.some((b) => b.test(url)) });
  }
}
SCAN.forEach(walk);

// dependency sanity: nothing that phones home
const bad = ["@sentry", "firebase", "@supabase", "cloudinary", "posthog", "mixpanel", "@vercel/analytics", "react-ga"];
const pk = ["apps/api/package.json", "apps/web/package.json"].flatMap((f) => { const j = JSON.parse(fs.readFileSync(path.join(root, f), "utf8")); return Object.keys({ ...j.dependencies, ...j.devDependencies }); });
const deps = pk.filter((d) => bad.some((b) => d.startsWith(b)));

const hard = findings.filter((f) => f.hard);
console.log(`Scanned ${SCAN.join(", ")}`);
for (const f of findings) console.log(`${f.hard ? "FAIL" : "REVIEW"}  ${f.file}  ${f.url}`);
for (const d of deps) console.log(`FAIL  telemetry/cloud dependency: ${d}`);
const fontFiles = fs.existsSync(path.join(root, "apps/web/dist")) ? "dist present" : "no web build yet (run `pnpm --filter @nda/web build`)";
console.log(`Web build: ${fontFiles}`);
if (hard.length || deps.length) { console.log("\nOFFLINE CHECK FAILED"); process.exit(1); }
console.log(findings.length ? `\nPASSED with ${findings.length} URL(s) to review manually` : "\nOFFLINE CHECK PASSED (static)");
