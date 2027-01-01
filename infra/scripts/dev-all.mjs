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

function isPortOpenOnHost(port, host, timeoutMs = 400) {
  return new Promise((resolve) => {
    const s = net.connect({ port, host });
    const done = (ok) => { s.removeAllListeners(); s.destroy(); resolve(ok); };
    s.setTimeout(timeoutMs, () => done(false));
    s.once("connect", () => done(true));
    s.once("error", () => done(false));
  });
}

async function isPortOpen(port, timeoutMs = 400) {
  return (await isPortOpenOnHost(port, "127.0.0.1", timeoutMs)) || (await isPortOpenOnHost(port, "::1", timeoutMs));
}

function freePort(port) {
  if (process.platform !== "win32") return;
  const out = spawnSync("netstat", ["-ano", "-p", "TCP"], { encoding: "utf8" });
  if (out.status !== 0 || !out.stdout) return;
  const pids = new Set();
  for (const line of out.stdout.split(/\r?\n/)) {
    if (!line.includes("LISTENING")) continue;
    const parts = line.trim().split(/\s+/);
    if (parts.length < 5) continue;
    const localAddr = parts[1] ?? "";
    const pid = parts[4];
    if ((localAddr.endsWith(`:${port}`)) && pid && pid !== "0") pids.add(pid);
  }
  for (const pid of pids) {
    console.log(`Stopping stale process PID ${pid} on port ${port}...`);
    spawnSync("taskkill", ["/pid", pid, "/T", "/F"], { stdio: "ignore" });
  }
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
try {
  if (await isPortOpen(54329)) {
    console.log("Database is already running on localhost:54329; reusing existing instance.");
  } else {
    run("db", "db:start");
    await Promise.race([dbReadyPromise, new Promise((_, rej) => setTimeout(() => rej(new Error("Database did not become ready in 5 minutes")), 300_000))]);
    console.log("Database is up.");
  }
  if (await isPortOpen(4000)) freePort(4000);
  run("api", "dev:api");
  await waitForPort(4000, "API");
  console.log("API is up on http://localhost:4000");
  if (await isPortOpen(5173)) freePort(5173);
  run("web", "dev:web");
  console.log("Web is starting; the URL is printed by Vite below (usually http://localhost:5173).");
} catch (e) {
  console.error(String(e.message ?? e));
  stop(1);
}
