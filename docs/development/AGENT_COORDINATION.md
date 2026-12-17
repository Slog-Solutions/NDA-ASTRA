# Agent coordination (Claude ⇄ Antigravity ⇄ owner)

Two AI coding agents and the owner edit this single working folder. These rules prevent lost edits.

## Branch policy — `main` only
- The only long-lived branch is **`main`** (local and `origin`). Do not create feature branches, `master`, or per-agent branches.
- No force-push, no `git reset --hard`, no `git clean -fd`, no `git add .` / `git add -A` at repo root.
- Stage **explicit files only**, inspect `git diff --cached --stat` before committing, and check `git status` and the remote before pushing.
- Back up history before any consolidation: `git bundle create <outside-the-repo>/nda-astra-all-refs-<date>.bundle --all`.

## Shared-index hazard (observed)
Both agents share one `.git/index`. A commit made by one agent includes whatever the other has *staged* at that moment
(this happened: Claude's staged API files were swept into an Antigravity commit). Therefore:
1. Stage and commit in a **single command** (`git add <files> && git commit`), never leave files staged.
2. Before committing run `git diff --cached --name-only`; unstage anything that is not yours with `git restore --staged <file>`.
3. If `.git/index.lock` exists, wait — do **not** delete it while a git process is running.

## Ownership
| Area | Owner |
|---|---|
| Backend (`apps/api`), Prisma schema/migrations, business logic, security, imports, backup/restore, API tests, API docs generation, `infra/` | **Claude** |
| Frontend (`apps/web`): AppShell, sidebar/navigation, pages, shared UI, forms, tables, browser tests | **Antigravity** |
| Shared: lockfiles, `.env*`, `package.json`, `packages/*`, API contracts (`docs/backend/FRONTEND_INTEGRATION_HANDOFF.md`) | Coordinated — one editor at a time, announced in the commit message |

If you need a change in the other's area, describe it in the handoff doc or commit message; do not edit files the other is actively modifying (check mtimes / `git status`).

## Editor-buffer conflicts
If an editor reports "file is newer on disk", **do not overwrite either side blindly**. Compare, keep both intent, and only then save. Disk content is not automatically correct.

## Database safety
- Normal app DB `nda_erms`: bootstrap data only (roles, permissions, system settings, initial accounts). **No fictional academic records, ever.**
- Demo data lives only in the isolated `nda_erms_demo` (`pnpm dev:demo`, `pnpm demo:seed`), never default or required.
- Tests run only against isolated DBs ending `_test` / `_ci` / `_claude_dev` (enforced by `apps/api/tests/setup-db-guard.ts`).
- Wiping or resetting a shared DB requires explicit owner authorisation.
