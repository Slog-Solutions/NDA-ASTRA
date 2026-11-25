# Integration handoff — backend branch → frontend (Antigravity)

## 1–2. Branch and worktree
- Branch **`claude/nda-backend-foundation`** (base commit `a048cc1` on `master`).
- Worktree **`E:\SLOG PROJECTS\nda-erms-claude-backend`** (sibling of the main working directory). Nothing in the main directory was edited, reset, stashed or committed. Not merged, not pushed.

## 3. Files created / modified on this branch (relative to `a048cc1`)
Modified (backend only): `apps/api/src/app.ts` (mount new routers), `modules/auth.ts` (login by username **or** employee ID), `modules/cadets.ts` (scope, sort, filters, stats, history, audit, compat routes), `modules/cadetExtras.ts` (photo scope), `modules/examinations.ts` (master/semester/lock validation), `modules/reports.ts` (cadet scope), `modules/results.ts` (credits from CONFIRMED curriculum), `docs/permissions/PERMISSION_MATRIX.md` (regenerated), `infra/scripts/offline-check.mjs`.
Created: `src/policies/cadetScope.ts`, `src/modules/dashboardMetrics.ts`, `src/modules/academicExtras.ts`, `tests/spec.test.ts`, `infra/scripts/{gen-route-index,gen-erd,capture-examples}.mjs`, `docs/backend/*`, `docs/database/*`.
**No file under `apps/web/` is touched. No new migration, no new dependency, no change to root manifests.** (The earlier foundation commits `204b5ff`…`a048cc1` are already on `master`.)

## 4. Database
71 models / 66 FKs — see [`../database/DATABASE.md`](../database/DATABASE.md) and generated [`ERD.md`](../database/ERD.md). Migrations: `…_init`, `…_cadet_portal_user` (both already on `master`). This branch adds none, so **merging requires no migration**.

## 5–8. API, contracts, permissions, examples
151 endpoints → [`ROUTE_INDEX.md`](ROUTE_INDEX.md) (generated from code) · conventions/auth/errors → [`API_CONTRACTS.md`](API_CONTRACTS.md) · real responses → [`EXAMPLES.md`](EXAMPLES.md) · matrix → [`../permissions/PERMISSION_MATRIX.md`](../permissions/PERMISSION_MATRIX.md).
Endpoints added/changed here for the three screens Antigravity is building:
- **Login:** `POST /auth/login` (username *or* employee ID), `GET /auth/me`, `POST /auth/logout`, `POST /auth/change-password`.
- **Dashboard:** `GET /dashboard/overview | performance | compilation-status | upcoming-examinations | recent-activities`.
- **Cadet registry:** `GET /cadets` (search `q` over name, Academy No., Hindi name, father's name; filters `status squadronId courseId streamId semesterId classGroupId`; `sortBy/sortDir`; paging; each row has `currentClass`), `GET /cadets/stats`, `GET /cadets/:id`, `GET /cadets/:id/academic-history`, `GET /cadets/:id/audit`, `POST /cadets`, `PATCH /cadets/:id`, `POST|GET /cadets/:id/photo`, `PATCH /cadets/:id/class-allocation`, `PATCH /cadets/:id/academic-status`, bulk import preview/commit.

## 9. Environment variables
`DATABASE_URL`, `FIELD_ENCRYPTION_KEY` (64 hex, **required**), `PORT`, `APP_ORIGIN` (must equal the browser origin — CSRF), `COOKIE_SECURE` (true in prod), `SESSION_IDLE_MINUTES`, `SESSION_ABSOLUTE_HOURS`, `LOGIN_MAX_FAILURES`, `LOGIN_LOCK_MINUTES`, `STORAGE_DIR`, `ALLOW_DEMO_SEED` (dev only), optional `BACKUP_ENCRYPTION_KEY`, `PG_DUMP_PATH`. See `.env.example`.

## 10. Run the isolated backend (what was used here)
```bash
# PostgreSQL already running (embedded dev server on :54329); isolated DB: nda_erms_claude_dev (UTF-8)
cd ../nda-erms-claude-backend
# .env (git-ignored): PORT=4100, APP_ORIGIN=http://localhost:5273, DATABASE_URL=…/nda_erms_claude_dev, own FIELD_ENCRYPTION_KEY
pnpm install --frozen-lockfile
pnpm --filter @nda/api prisma:generate && pnpm --filter @nda/api db:migrate
pnpm --filter @nda/api reset-demo        # FICTIONAL data; prints logins once (also .demo-credentials.txt, git-ignored)
pnpm --filter @nda/api dev               # http://localhost:4100/api/v1
pnpm --filter @nda/api test              # 72 tests
```
To point the web dev server at it without touching `apps/web`: run Vite with its proxy target pointed at `:4100` (needs a one-line change in `apps/web/vite.config.ts` — **owned by Antigravity**, not done here), or merge first.

## 11. Verification run (this worktree, isolated DB)
| Check | Result |
|---|---|
| `tsc --noEmit` (api) | 0 errors |
| API tests (4 files) | **72 / 72 pass** — auth, sessions, RBAC, scope, cadets, masters, curricula, assignments, exam validation, marks, locks, corrections, audit, policy versioning, compile safeguards, e2e publish, reports/exports, portal, import, photos, backup+restore, dashboard |
| `@nda/academic-domain` / `@nda/permissions` | 13 / 4 pass |
| `pnpm offline:check` | passed (static) |
Not run: browser E2E (UI is Antigravity's); `pg_dump` backup engine; penetration test; load test.

## 12. Known limitations
- `UserRoleAssignment.scopeType/scopeId` are stored but not enforced; record scope comes from faculty assignments.
- HoF/Course-OIC *class* assignments grant cadet visibility only; they do not grant marks entry (marks entry needs a subject assignment).
- Result-based reports/dashboards on **published** runs are visible to any `reports.view` holder for all cadets in that run (published = academy-wide); unpublished ones need `results.read_unpublished`.
- Reports/documents are generated synchronously (job row recorded; no queue). Documents carry "TEMPLATE PENDING NDA APPROVAL".
- Generated PDFs with Devanagari were checked for validity, not visually.
- Dashboard "performance" is only as official as the policy: runs on non-CONFIRMED policies are flagged `provisional`.

## 13. Unconfirmed NDA policies
Unchanged — [`../academic-policies/PENDING_NDA_DECISIONS.md`](../academic-policies/PENDING_NDA_DECISIONS.md) (23 items: grading bands, relative grading, Absent/ATC treatment, moderation + Certificate Key, class-allotment, Best-5, Torch List, ADBD, templates, external portal, integrations, permission matrix, password policy, …). The two missing source pages of NDA requirements still need to be supplied to finish traceability.

## 14. Files that WILL conflict at merge (corrected after re-checking the main directory)
Antigravity has also started editing the **backend** in the main working directory (uncommitted at the time of checking):
| Path | Situation | Resolution |
|---|---|---|
| `apps/api/src/app.ts` | edited on both sides (new router imports/mounts; Antigravity mounts its `dashboardRouter` at `/dashboard`, `/notifications`, `/search`) | merge by hand; keep BOTH sets of mounts, keep the `requireAuth` gate and the `mount()` helper |
| `apps/api/src/modules/dashboard.ts` | **Antigravity created this path**. This branch originally used the same name; it was **renamed here to `dashboardMetrics.ts`** so the files no longer collide | none needed for the file; see route overlap below |
| `/dashboard/overview` (route overlap) | both implementations serve it; whichever router is mounted first wins (this branch mounts `dashboardMetricsRouter` first) | **decide one owner** — see the warning below |
| `apps/web/**`, screenshots | untouched by this branch | none |
Other semantic checks: (a) any `/api/…` path used by the web client must exist in `ROUTE_INDEX.md`; (b) after merging, run `pnpm install` to refresh the lockfile; (c) `apps/web/dist` is tracked in the base commit — consider ignoring it.

> **⚠ Data-integrity warning about the frontend-side dashboard module.** The uncommitted `apps/api/src/modules/dashboard.ts` in the main directory returns **hardcoded fallback numbers when the database is empty or a query fails** (e.g. `totalCadets = 2476 // institutional standard fallback for display`, fixed stream names `B.Sc., B.Tech., …`). The brief requires dashboard values to come only from database queries and to "handle empty records correctly". Those fallbacks would present invented figures as real. This branch's `/dashboard/*` endpoints (`modules/dashboardMetrics.ts`) return zeros / empty arrays instead and are covered by tests. Recommended: remove the fallbacks (or keep only the extra routes such as `/notifications`, `/search` that this branch does not provide) before integration.

## 15. Recommended integration steps (not performed)
1. Antigravity commits its UI work on its own branch (`git switch -c ui/…` in the main directory; commit only `apps/web/**`; leave screenshots out).
2. From the main directory: `git merge --no-ff claude/nda-backend-foundation` (expect the `app.ts` conflict described in §14). If `master` advanced, rebase the backend branch first inside the worktree.
3. `pnpm install` (refreshes the lockfile), `pnpm --filter @nda/api db:migrate`, `pnpm --filter @nda/api test`.
4. Point the web client at `/api/v1` and add the **CSRF header** to all mutating calls, a **forced-password-change** screen (`PASSWORD_CHANGE_REQUIRED`), and handling of `ROW_ERRORS`, `LOCKED`, `POLICY_BLOCKED` (see `API_CONTRACTS.md`).
5. Run both the API tests and the UI against a **freshly seeded** isolated DB first; only then use the shared `nda_erms` DB.
6. Remove the worktree after merging: `git worktree remove ../nda-erms-claude-backend`; drop `nda_erms_claude_dev` when no longer needed.

---

# Phase 2 handoff — examinations, marks, grading, result engine

**Branch** `claude/nda-backend-foundation` · **worktree** `E:\SLOG PROJECTS\nda-erms-claude-backend` · base for this phase: `a956bad`. Not merged, not pushed. **No file under `apps/web/` was modified** (verified with `git diff --name-only`).

## Database (4 new migrations — all additive, applied to an empty DB and checked for drift)
| Migration | Content |
|---|---|
| `20261125090000_phase2_enums` | new `CompilationState` values (PENDING, VALIDATING, VALIDATION_FAILED, COMPILING, COMPILED, MODERATION_PENDING, SUPERSEDED) and `LockScope` values (ACADEMIC_YEAR, COURSE, SEMESTER, SUBJECT, CLASS) — separate file because Postgres cannot use a new enum value in the transaction that adds it |
| `20261125090100_phase2_exam_marks_results` | `AssessmentAmendment`, `GradingPolicyAssignment`, `ResultStateTransition`, `MarksAuditLog`; columns on Assessment (version, category, policyVersionId), ExaminationSchedule (publish state, links), MarksLock (scope ids, approval refs), AbsenteeRecord (resolution), PolicyVersion (effective dates), GradeBand (maxPercent), ResultCompilationRun (version, scopeKey, progress, validation report…), SubjectResult (policyVersionId, explanation); **data migration** of legacy states (`PRELIMINARY→COMPILED`, `MODERATED→UNDER_REVIEW`); **append-only triggers** on `AuditEvent`, `MarksAuditLog`, `ResultStateTransition`, `AssessmentAmendment` |
| `20261125090200_lock_effective_from` | scheduled locks |
| `20261125090300_run_optional_policy` | run's default policy optional; `allPoliciesConfirmed` |

Legacy enum values (`PRELIMINARY`, `MODERATED`, …) remain in the type for history but are unused. 75 models, 74 foreign keys.

## What was built (`apps/api`, `packages/academic-domain`, `packages/permissions`, `prisma`, `docs`, `infra/scripts`)
* **Domain package rewritten on exact decimals** (decimal.js): `AssessmentCalculationService`, `GradingPolicyService`, `SubjectResultService`, `SemesterResultService`, `CumulativeResultService`, band validation, relative-grading strategy registry, central lifecycle table, absence-treatment support. 31 tests.
* **Result engine services** `services/resultEngine/{policies,validation,compile,lifecycle}.ts`; thin HTTP in `modules/{results,policies,moderation}.ts`.
* **Marks**: tamper-evident audit (`services/marksAudit.ts`), 9 lock scopes + scheduled locks + advisory-lock race guard (`policies/marks.ts`), absentee resolution, work queue (`modules/marksWork.ts`), atomic version check.
* **Examinations**: amendments with history, schedule publication/clash detection, academic filters, curriculum rule, IST handling (`utils/time.ts`).
* **RBAC upgrade path**: `syncRbac` now grants a permission introduced by a new release to default roles **once** (tracker `rbac.offered_permissions`); administrator removals are never reverted. New permission: `marks.resolve_absentee` (Result Admin).
* **Config**: `LOGIN_RATE_LIMIT` (per-IP login throttle; default 50 / 15 min). New settings defaults are created by `syncRbac`.

## Verification actually run (isolated DB `nda_erms_claude_dev`)
| Check | Result |
|---|---|
| `pnpm -r typecheck` | 0 errors (api, domain, permissions; web = untouched snapshot) |
| API tests (5 files) | **108 / 108 pass** — 36 new in Phase 2 + 72 earlier (api 24, workflow 19, spec 24, renderer 5; 3 earlier tests were updated to the intentionally changed behaviour) |
| `@nda/academic-domain` / `@nda/permissions` | 31 / 31 · 4 / 4 |
| Migrations | 6 applied to a brand-new empty DB; `migrate diff` = no drift; 76 tables, 4 append-only triggers |
| `pnpm --filter @nda/api build` (production bundle) | builds. The bundled `dist/server.js` was **not** re-started after Phase 2; the dev server (tsx) was booted and served all captured examples |
| Demo seed (`reset-demo`) | works against the new schema |
| `pnpm offline:check` | not re-run this phase (no new external references introduced) |

Not run: browser E2E, load/performance testing, penetration testing, a restore rehearsal of a *Phase 2* database (the earlier rehearsal test still passes).

## Test coverage map (requirement → where)
* Examination: valid create / invalid max / invalid weightage / invalid mapping / unauthorized change / historical configuration → `phase2` "examination management" (+ `spec`).
* Marks: authorized entry, > max, negative, duplicates, unauthorized faculty, submit, locks, date locks, audited corrections, concurrent overwrite → `phase2` / `spec` / `api`.
* Grading: band validation, overlap, credits, weightages, deterministic rounding, missing policy, policy version captured → `phase2` "grading policy configuration" + domain tests.
* Compilation: complete marks, missing marks, unresolved absentees, invalid compilation, duplicate writes, snapshots, unauthorized compile, preserved published results → `phase2` "compilation…" / "publication keeps history".

## Known limitations / honest gaps
* **Policy-blocked, by design**: relative grading (no method), absence/ATC treatment (no codes), SGPA/CGPA formulas and repeat rules, moderation algorithm, Certificate Key, pass/fail beyond band flags. See `PENDING_NDA_DECISIONS.md` (#1–36).
* Compilation runs in-process (async via `setImmediate` with DB-persisted progress); a crash mid-run is recovered at next start by marking it `FAILED`, not resumed. No external queue (offline requirement).
* Relative grading can only compare within one class; wider comparison groups are rejected as `RELATIVE_NOT_READY`.
* `UserRoleAssignment` scopes are still not enforced (record scope comes from faculty assignments).
* Hindi in generated PDFs still not visually verified; reports/documents remain synchronous.
* `MarksAuditLog` / `AuditEvent` grow without bound; an archival policy is an NDA/ops decision.

## Merge / integration notes (not performed)
1. **File-level conflicts with Antigravity's tree: none** (this phase touches no `apps/web` path). The semantic conflict noted in §14 above (`apps/api/src/modules/dashboard.ts` / `app.ts` in the main directory) still applies.
2. After merging: `pnpm install` (lockfile gains `decimal.js`), `pnpm --filter @nda/api db:migrate` (4 migrations), then start the API once so `syncRbac` registers `marks.resolve_absentee` and the new settings.
3. Result runs compiled before Phase 2 have no `validationReport` / `snapshot.inputHash`: they are treated as **stale** and must be recompiled before approval (intended).
4. The frontend must adopt the response/status changes listed in `FRONTEND_HANDOFF.md` ("Changes from Phase 1") — the compile response shape and run states changed.
5. Test runs need `LOGIN_RATE_LIMIT` high (set in `apps/api/vitest.config.ts`); production keeps the default.

## Recommended next backend phase
Principal Moderation & DCCI Advisory Board (consumes `MODERATION_PENDING`, `GET /moderation/eligible`, run snapshots) **once NDA supplies the procedure and the Certificate Key scheme**; in parallel the cadet-portal publication boundary and report/document templates.
