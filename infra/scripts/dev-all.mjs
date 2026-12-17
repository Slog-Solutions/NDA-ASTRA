// One command to run the whole stack: database -> API -> web. Ctrl+C stops all three.
import { spawn, spawnSync } from "node:child_process";
import net from "node:net";

const colours = { db: "\x1b[35m", api: "\x1b[36m", web: "\x1b[33m" };
const reset = "\x1b[0m";
const children = [];
let stopping = false;

let dbReady;
const dbReadyPromise = new Promise((r) => (dbReady = r));

function run(name, script) {
  const child = spawn("pnpm", [script], { shell: true, stdio: ["ignore", "pipe", "pipe"] });
  const tag = `${colours[name]}[${name}]${reset} `;
  const pipe = (stream, out) => {
    let buf = "";
    stream.on("data", (d) => {
      buf += d.toString();
      const lines = buf.split(/\r?\n/);
      buf = lines.pop() ?? "";
      for (const l of lines) {
        if (!l.trim()) continue;
        out.write(tag + l + "\n");
        if (name === "db" && /PostgreSQL ready on|ready to accept connections/.test(l)) dbReady();
      }
    });
  };
  pipe(child.stdout, process.stdout);
  pipe(child.stderr, process.stderr);
  child.on("exit", (code) => {
    if (!stopping) {
      console.error(`${tag}exited with code ${code}. Stopping everything.`);
      stop(1);
    }
  });
  children.push(child);
  return child;
}

function waitForPort(port, label, timeoutMs = 120_000) {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const attempt = () => {
      const s = net.connect({ port, host: "127.0.0.1" });
      s.once("connect", () => { s.destroy(); resolve(); });
      s.once("error", () => {
        s.destroy();
        if (Date.now() - started > timeoutMs) reject(new Error(`${label} did not come up on port ${port}`));
        else setTimeout(attempt, 800);
      });
    };
    attempt();
  });
}

function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const c of children) {
    if (c.pid === undefined) continue;
    // kill the whole process tree (pnpm spawns children of its own)
    if (process.platform === "win32") spawnSync("taskkill", ["/pid", String(c.pid), "/T", "/F"], { stdio: "ignore" });
    else c.kill("SIGTERM");
  }
  setTimeout(() => process.exit(code), 500);
}
process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));

console.log("Starting NDA ASTRA: database, API, web ...");
run("db", "db:start");
try {
  await Promise.race([dbReadyPromise, new Promise((_, rej) => setTimeout(() => rej(new Error("Database did not become ready in 5 minutes")), 300_000))]);
  console.log("Database is up.");
  run("api", "dev:api");
  await waitForPort(4000, "API");
  console.log("API is up on http://localhost:4000");
  run("web", "dev:web");
  console.log("Web is starting; the URL is printed by Vite below (usually http://localhost:5173).");
} catch (e) {
  console.error(String(e.message ?? e));
  stop(1);
}
