/**
 * Starts the app against the ISOLATED demo database (nda_erms_demo) on separate ports, so it can run next to the
 * normal dev stack:  API http://localhost:4100  ·  Web http://localhost:5174
 * Requires the embedded PostgreSQL to be running (`pnpm db:start` or `pnpm dev`) and the demo DB seeded
 * (`pnpm demo:setup`). Ctrl+C stops both processes.
 */
import { spawn } from "node:child_process";
const base = process.env.DATABASE_URL ?? "postgresql://nda:nda_dev_password@localhost:54329/nda_erms?schema=public";
const DATABASE_URL = base.replace(/\/[^/?]+\?/, "/nda_erms_demo?");
const env = { ...process.env, DATABASE_URL, PORT: "4100", APP_ORIGIN: "http://localhost:5174", API_PORT: "4100", WEB_PORT: "5174" };
const run = (name, args) => {
  const p = spawn("pnpm", args, { env, shell: true, stdio: ["ignore", "pipe", "pipe"] });
  const tag = (d) => String(d).split(/\r?\n/).filter(Boolean).forEach((l) => console.log(`[${name}] ${l}`));
  p.stdout.on("data", tag); p.stderr.on("data", tag);
  p.on("exit", (c) => { console.log(`[${name}] exited (${c})`); stop(); });
  return p;
};
const kids = [run("api", ["dev:api"]), run("web", ["dev:web"])];
let stopping = false;
function stop() {
  if (stopping) return; stopping = true;
  for (const k of kids) if (k.pid) spawn("taskkill", ["/pid", String(k.pid), "/T", "/F"], { shell: true, stdio: "ignore" });
  setTimeout(() => process.exit(0), 500);
}
process.on("SIGINT", stop); process.on("SIGTERM", stop);
console.log("Demo stack: web http://localhost:5174  api http://localhost:4100  database nda_erms_demo");
