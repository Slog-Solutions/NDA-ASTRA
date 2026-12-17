# NDA ASTRA — System readiness report (backend completion & repository consolidation)

Date: 2026-12-17. This report states only what was executed and verified. Items not done are listed as **NOT DONE**.

## 1. Repository consolidation
- Single branch **`main`**; policy recorded in `CLAUDE.md`, `AGENTS.md`, `docs/development/AGENT_COORDINATION.md`.
- History backed up before any branch operation: git bundle of all refs (verified with `git bundle verify`) stored outside the repo in `E:\SLOG PROJECTS\_git-backups\`.
- `main` pushed to `origin/main` as a **fast-forward** (no force). Remote `origin/main` contained the other actor's commits; mine were added on top.
- Redundant branches: `master`, `feat/master-frontend-completion`, `claude/merged-backend-and-services`, `claude/p0-service-integrity` are fully merged into `main` (ancestors). `claude/nda-backend-foundation` is **superseded**: main contains all its files/migrations; the only differing lines are older variants of code main later refactored (older cadet filters, inline marks save, pre-snapshot portal payload). Its 5 stray screenshot PNGs were intentionally not carried over. Branch deletion status: see §9.
- Concurrent-edit incident: a commit by the other agent (`0261c04`) swept in my *staged* API files because both agents share one git index. Content is intact in history; the rule to stage-and-commit atomically is now documented.
- `docs/backend/HANDOFF_EXAMPLES.md`: the diff was 262/262 lines of random UUID/timestamp noise (no contract change). Restored from HEAD; the generating test now writes to a temp file unless `HANDOFF_REGENERATE=1`. Working tree is clean after test runs.

## 2. Database safety (no dummy data)
Read-only record counts (no personal data):
- `nda_erms` (normal app DB): bootstrap only — 9 roles, 63 permissions, 143 role-permissions, 11 system settings, 6 role accounts (`admin`, `dcci`, `examadmin`, `instructor1`, `principal`, `techadmin`), plus operational logs (sessions, login attempts, security/audit events). **0 cadets, faculty, subjects, courses, semesters, classes, exams, marks, results, policies, moderation or reports.** No cleanup proposal needed.
- `nda_erms_claude_dev`: isolated test DB; contains accumulated `ITEST*` fixtures by design.
- `nda_erms_demo`: isolated demo DB; not default and not a prerequisite for anything.
- Nothing was inserted into `nda_erms`; `pnpm demo:seed` was not run against it (it refuses any DB not ending `_demo`).
- **New hard guard:** `apps/api/tests/setup-db-guard.ts` makes the whole suite refuse to run unless `DATABASE_URL` is a local DB ending `_test`, `_ci` or `_claude_dev`. Verified: running against `nda_erms` fails immediately.
- Helper: `node --env-file=.env infra/scripts/db-admin.mjs counts <db>` (read-only).

## 3. Backend changes in this phase
- **Cadet portal "Term SGPA: —" fixed.** Root cause: `ResultPublicationVersion.payload` stored only `{subjects, runVersion}`; the portal had no SGPA field while CGPA came from `CumulativeResult`. Publication now snapshots `sgpa`, `cgpa`, `incomplete`; older publications fall back to the same run's `SemesterResult`; missing stays `null` (no zero, no CGPA substitution). Top-level CGPA is now deterministic (latest current published) instead of "last row of an unordered query".
- Regression coverage (in `workflow.test.ts`): new-format snapshot, legacy payload fallback, missing SGPA stays null and differs from CGPA, cadet-only isolation, withheld cadet sees nothing.
- Earlier in this program (already on main): bulk marks import (preview/token/commit, CSV only), persisted result stats, live role matrix, real dashboard composition, isolated demo stack.

## 4. Verification actually run
| Check | Result |
|---|---|
| API tests (isolated `nda_erms_claude_dev`) | **8 files, 131 passed, 0 failed, 0 skipped** |
| API `tsc --noEmit` | clean |
| Web `tsc --noEmit` | clean |
| Web vitest | 4 files, 16 passed |
| Backup + encrypted verify + tamper detection + restore into scratch DB | passed (test in `workflow.test.ts`; restore target is a scratch DB, never the normal DB) |
| `pnpm offline:check` (static) | passed earlier in this program |

## 5. NOT DONE in this phase (honest list)
- Grading-policy contract hardening beyond what exists (version/immutability/band validation already implemented and tested earlier; no additional work this phase).
- Allotment rule configuration/preview/commit/history: exists from earlier phases; no new work this phase.
- **Moderation adjustments and result-amendment apply** — schema exists, workflow endpoints **not implemented**. Certificate Key / HSM remains fail-closed (501).
- **Faculty, subject and schedule bulk import** — **not implemented** (only cadet and marks CSV imports exist).
- **Annexure storage** (secure local storage, checksum, authorised retrieval) — **not implemented**.
- Marks-import hardening items (expired token, concurrency, permission/lock revalidation at commit, repeated commit) — partially covered by the existing 7 tests; the full list was **not** audited here.
- Hindi/Devanagari PDF **visual** inspection with bundled fonts — **not performed** (DOCX text contains Devanagari; PDF embeds fonts; glyph rendering unverified).
- Runtime offline/LAN test — **not performed** (static check only).
- Backup/restore rehearsal as a separate manual drill — covered only by the automated scratch-DB restore test.
- Security regression audit — **not performed** this phase.
- Browser checks at 1920×1080 / 1600×900 / 1366×768 — only 1920×1080 was run earlier; the frontend belongs to Antigravity.
- `docs/requirements/REQUIREMENTS_TRACEABILITY.md` refresh — **not updated**.

## 6. Remaining NDA dependencies (not invented by engineering)
Approved grading bands/authority, SGPA/CGPA formula confirmation, class-allotment rule details, moderation adjustment rules, Certificate Key/HSM arrangements, official document templates (currently carry a "provisional template" notice).

## 7. New documents
`docs/development/AGENT_COORDINATION.md`, `docs/testing/MANUAL_WORKFLOW_TESTING.md` (40 steps, empty-DB, no fictional records), `docs/backend/FRONTEND_INTEGRATION_HANDOFF.md`.

## 8. Startup without demo data
`pnpm dev` → normal app on `nda_erms` with bootstrap data only. Demo (`pnpm dev:demo`) is a separate opt-in stack on `nda_erms_demo`.

## 9. Final git state
Recorded in the closing message of the session (SHAs, branch list, working-tree status) rather than here, since they change with every commit.
