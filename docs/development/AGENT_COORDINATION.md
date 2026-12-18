# Agent coordination (Claude ⇄ Antigravity ⇄ owner)

Two AI coding agents and the owner edit this single working folder and share **one working tree and one `.git/index`**. These rules prevent lost edits and mixed commits.

## Branch policy — `main` only (permanent)
- The only branch is **`main`**, locally and on `origin`; GitHub's default branch is `main`. `origin/HEAD -> origin/main` is a symbolic reference, not a branch.
- All implementation happens directly on `main`; every verified commit is pushed directly to `origin/main`.
- **Never create** feature, per-agent, temporary, `master` or any other branch. If a tool offers to create one, decline.
- No force-push, no history rewrite, no `git reset --hard`, no `git clean -fd`, no `git checkout -- <path>` on files you did not change, no `git stash` of the other agent's work.
- Never use `git add .` or `git add -A`. Stage **explicit paths** only.
- Before pushing: `git fetch origin`, confirm `git merge-base --is-ancestor origin/main main` (fast-forward), then push.
- Back up history before any consolidation: `git bundle create <outside-the-repo>/nda-astra-all-refs-<date>.bundle --all` (the verified bundle lives in `E:\SLOG PROJECTS\_git-backups`).

## Serialised Git operations (shared index)
Both agents share one `.git/index`; a commit made by one includes whatever the other has *staged* at that moment (this happened: staged API files were swept into an Antigravity commit — commit `0261c04`).
1. **Use the lock script for every commit:** `node infra/scripts/git-commit-safe.mjs -m "message" <path> [<path>...]`. It takes an exclusive lock (`.git/agent-git.lock`), refuses empty/`.` path lists, stages only the listed paths, commits with `--only -- <paths>` (so anything else already staged by someone else stays out), and prints the exact files committed.
2. **Inspect before committing:** look at `git status` and `git diff -- <paths>`; commit only changes you made and reviewed. Never commit the other agent's unreviewed changes — if a file you need also contains their edits, coordinate first.
3. Never leave files staged. If `git diff --cached --name-only` shows files that are not yours, unstage them with `git restore --staged <file>` (index only; working files untouched).
4. If `.git/index.lock` exists, wait — never delete it while a git process may be running.
5. **No merge or rebase** while the other agent is actively modifying overlapping files. Check `git status` and file mtimes first.
6. If concurrent modification makes a safe commit impossible: **pause and report the conflict**; do not force it.
The lock only serialises agents that use it; it cannot stop an editor/IDE feature or a tool that runs `git add` directly. Antigravity should commit through the same script.

## Ownership
| Area | Owner |
|---|---|
| Backend (`apps/api`), Prisma schema/migrations, backend tests, backend docs, security, imports, backup/restore, API docs generation, `infra/` | **Claude** |
| Frontend (`apps/web`): AppShell, navigation, pages, shared UI, forms, tables, frontend/browser tests | **Antigravity** |
| Shared: lockfiles, `.env*`, `package.json`, `packages/*`, API contracts (`docs/backend/FRONTEND_INTEGRATION_HANDOFF.md`) | Coordinated — one editor at a time, announced in the commit message |

Never overwrite the other agent's newer changes: check `git status`, mtimes and `git diff` first. If you need a change in the other's area, describe it in the handoff doc or commit message.

## Editor-buffer conflicts
If an editor reports "file is newer on disk", **do not overwrite either side blindly**. Compare, keep both intent, and only then save. Disk content is not automatically correct.

## Database safety
- Normal app DB `nda_erms` holds the **owner's manually entered records** (streams, courses, years, semesters, squadrons, departments, … entered through the UI) plus bootstrap data. Agents never reset, truncate, delete from, seed, or insert dummy rows into it, and never configure institutional policies (grading, moderation authority) in it without explicit owner authorisation.
- Only **additive, forward-only** migrations may be applied to `nda_erms`, after review for compatibility with its current contents; never `migrate reset` or `db push --accept-data-loss` there.
- Demo data lives only in the isolated `nda_erms_demo` (`pnpm dev:demo`, `pnpm demo:seed`), never default or required.
- Tests run only against isolated DBs ending `_test` / `_ci` / `_claude_dev` (enforced by `apps/api/tests/setup-db-guard.ts`). `demo:seed` and `reset-demo` refuse any database not ending `_demo`/`_test`/`_ci`/`_claude_dev` (`apps/api/src/seed/guard.ts`), regardless of `ALLOW_DEMO_SEED`.
- Dropping or resetting any database requires explicit owner authorisation. Scratch databases created by rehearsals are reported, not silently deleted.

## Phase IV hand-off notice (backend → Antigravity)
Backend contracts for **curriculum revision** (revise / edit draft mappings / discard draft / history / diff) and **allotment rule management** (detail, edit, delete draft, revise confirmed, supersede on confirm, history, resolved preview payload) are ready and API-tested. Exact methods, payloads, error codes and allocation behaviour: `docs/backend/FRONTEND_INTEGRATION_HANDOFF.md` §O–§R. Notes: allotment rule bodies are now strict (send `priority` as a number; misnamed fields → 400); no browser workflow is verified yet. Existing screens were not touched by this notice.

## Phase A role-architecture notice (backend → Antigravity)
New role codes `SUPER_ADMIN` and `INSTRUCTOR_ADMIN` exist in `@nda/permissions` (shared package, changed with this notice) and are already registered in the working database (no user holds them yet; **no existing account or grant was changed**). `RESULT_ADMIN`'s *default* matrix is now restricted, but the persisted grants of the existing database are unchanged until the owner runs the controlled migration (`docs/requirements/REQUIREMENTS_MATRIX.md` → "Migrating an existing database"). Frontend work needed (your files, not touched): add the two codes to `apps/web/src/lib/rbac.ts` (`RoleCode`, `ROLE_LANDING_ROUTES`, `ROLE_HIERARCHY`), role labels in `TopNav`, distinct dashboards, and hide academic-master create/edit actions unless the user holds `academic.manage` / `subject.manage` / `cadet.create` / `faculty.manage` (permission-driven, not role-name-driven). New API errors: 422 `INCOMPATIBLE_ROLES` (`details.problems[]`), 409 `LAST_SUPER_ADMIN`, 409 `ROLE_FIXED`.
