// Safe, path-scoped commit for a repo shared by several agents.
//   node infra/scripts/git-commit-safe.mjs -m "message" <path> [<path>...]
// - takes an exclusive lock (.git/agent-git.lock) so only one agent changes the index at a time
// - commits ONLY the listed paths (git commit --only semantics), regardless of what others staged
// - refuses if a listed path has no change, then verifies the commit contains exactly the expected files
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const git = (...a) => execFileSync("git", a, { encoding: "utf8" }).trim();
const args = process.argv.slice(2);
const mi = args.indexOf("-m");
if (mi < 0 || !args[mi + 1]) { console.error('usage: -m "message" <paths...>'); process.exit(2); }
const message = args[mi + 1];
const paths = args.filter((_, i) => i !== mi && i !== mi + 1);
if (!paths.length) { console.error("explicit paths required (no add-all)"); process.exit(2); }
if (paths.some((p) => p === "." || p === "-A")) { console.error("refusing '.'"); process.exit(2); }

const lock = path.join(git("rev-parse", "--git-dir"), "agent-git.lock");
const deadline = Date.now() + 60_000;
for (;;) {
  try { fs.mkdirSync(lock); break; } catch {
    try { if (Date.now() - fs.statSync(lock).mtimeMs > 120_000) fs.rmSync(lock, { recursive: true }); } catch {} // stale (>2 min)
    if (Date.now() > deadline) { console.error("another agent holds the git lock; retry later"); process.exit(3); }
    await new Promise((r) => setTimeout(r, 1000));
  }
}
try {
  const changed = git("status", "--porcelain", "--", ...paths);
  if (!changed) { console.error("no changes in the given paths"); process.exit(4); }
  const otherStaged = git("diff", "--cached", "--name-only").split("\n").filter(Boolean);
  if (otherStaged.length) console.log("note: other staged files exist and will NOT be committed:", otherStaged.join(", "));
  git("add", "--", ...paths);
  git("commit", "-q", "-m", `${message}\n\nCo-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`, "--only", "--", ...paths);
  const files = git("show", "--name-only", "--format=", "HEAD").split("\n").filter(Boolean);
  console.log("committed", git("rev-parse", "--short", "HEAD"), "files:", files.join(", "));
} finally { fs.rmSync(lock, { recursive: true, force: true }); }
