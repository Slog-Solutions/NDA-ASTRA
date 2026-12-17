# NDA ASTRA — Demo Readiness Report

Branch `feat/master-frontend-completion` · written after this working session. This report states only what was
actually executed; everything else is listed as **not done**. It is **not** a claim of full completion of the
38-section directive — that scope is larger than one session.

## A. Executive summary
**Recommendation: GO for a demonstration of the core flow on the isolated demo database; NO-GO for any claim of
production readiness or of the items listed under “Not done / blocked”.**

Verified working in a real browser (Chrome, 1920×1080) against `nda_erms_demo`: login → real dashboard → cadet
registry (Devanagari names) → marks entry → **bulk marks import** (template, preview with row errors, commit, grid
reload) → results lifecycle view (one published run, one under review) → reports/documents downloads → cadet portal
(own result only; withheld cadet sees none).

## B. Requirement status (honest)
| Area | Status | Evidence |
|---|---|---|
| Real dashboard data (no fabricated figures) | **VERIFIED** | dashboard now composes `/dashboard/*` aggregate endpoints; browser screenshot; 3 unit tests (zero vs unavailable) |
| Fake notifications removed; real unread list, loading/empty/error/retry | **VERIFIED** (UI) | TopNav; browser shows real badge (5) for instructor. “Mark all read” removed (no persistence exists) |
| Fabricated performance dashboard (7.2) | **VERIFIED** | per-run card from persisted results; provisional flag for unconfirmed policies |
| Fixed-zero result statistics (7.3) | **VERIFIED** | `GET /results` now returns persisted per-run `stats`; UI shows `—` when absent |
| Silent API failures in results hook (7.4) | **VERIFIED** (type-check + unit) | per-section `allSettled`, banner with Retry; same treatment for documents, reports, admin loaders |
| Roles & permissions use live DB data | **IMPLEMENTED** (read-only) | `GET /admin/roles`; browser loaded the admin route; role *editing* UI not built |
| Frontend tests / no `--passWithNoTests` | **VERIFIED** | 13 vitest tests in 3 files |
| Bulk marks import (mandatory) | **VERIFIED** | 7 backend tests + browser run; single shared write path with locks, window, scope, max, concurrency, audit; stale-preview token; formula-injection guard; CSV only (XLSX not supported) |
| Cadet role landed on a staff dashboard | **FIXED** | cadets now land on `/cadet-portal` |
| Demo dataset (isolated, deterministic, via real API) | **VERIFIED** | `pnpm demo:seed` → 60 cadets, 24 assessments, 1 published + 1 under-review run |
| Hindi in documents | **PARTIAL** | Devanagari found in generated transcript and dossier DOCX; PDFs embed fonts; **not visually inspected** |
| Reports/documents download (PDF/XLSX/DOCX/CSV) | **VERIFIED** (headers, sizes, content type, hash header) | pre-existing endpoints exercised on the demo run |
| Static offline check | **VERIFIED** | `pnpm offline:check` passed. **Runtime disconnected-network test was NOT performed** |
| Backend suite | **VERIFIED** | 8 files, **131 tests passed** (was 124 + 7 new) on isolated `nda_erms_claude_dev` |

### Not done in this session (do not claim these)
Grading-policy create/edit/confirm UI (backend exists), allotment rule-management & commit UI, moderation adjustment
proposals and advisory workflow, publication amendment *apply* step, annexure upload/download endpoints, faculty /
subject / schedule bulk import, access-code result retrieval, chart analytics beyond per-run cards, notification
persistence (mark-as-read), role-permission editing UI, backup→restore rehearsal on the current schema, full Playwright
E2E suite (one scripted manual run only; scripts are in the session scratchpad, not committed), 1366×768 checks,
requirements-traceability matrix refresh, `pnpm test` for the packages.

### Policy / hardware blocked (unchanged, by design)
Official grading bands/pass marks, relative grading method, SGPA/CGPA repeat rules, Best-5, Torch List, ADBD,
Certificate Key (HTTP 501, fail-closed), HSM/PKI, biometrics, JNU interfaces, off-LAN publication, official templates.

## C. Source changes
* **API**: `modules/marks.ts` (`saveDraftEntries` shared write path; `/import/template|preview|commit`), `modules/results.ts`
  (per-run `stats`), `modules/dashboard.ts` (fabricated fallbacks removed — note this router is shadowed by
  `dashboardMetrics.ts`, which the UI now uses), `seed/demo-showcase.ts`, `tests/marksImport.test.ts`. No migrations.
* **Web**: dashboard service/components, results hook/service/views, `BulkMarksImportModal`, `RolesPermissionsView`,
  `TopNav` notifications, documents/reports/admin loaders, `LoginForm` (hard-coded demo credential picker removed),
  `rbac.ts`/`App.tsx` (cadet landing), `vite.config.ts` (env-configurable ports), 3 test files.
* **Infra**: `pnpm dev` (all-in-one), `pnpm dev:demo`, `pnpm demo:seed`, `infra/scripts/db-admin.mjs`.
* **Docs**: `docs/demo/DEMO_RUNBOOK.md`, this report.

## D. Verification evidence
* `pnpm --filter @nda/web exec tsc --noEmit` and API `tsc --noEmit`: clean. Web `vitest`: 13/13. API `vitest`: 131/131
  (database `nda_erms_claude_dev`; shared `nda_erms` untouched by tests; demo seed ran only against `nda_erms_demo`).
* Browser (Chrome headless, real stack on :5174/:4100): admin pages, instructor bulk import (bad file → 1 row error,
  Commit disabled; good file → 20 valid, committed, grid shows imported values), cadet portal for `demo-0001`
  (own result, CGPA shown) and withheld `demo-0020` (no results). Only console/network errors observed: the expected
  pre-login `401 /auth/me` and `403` for admin-only network-rules/integrations when logged in as Result Admin.
* Downloads from the demo API: tabulation PDF/DOCX, grades-register XLSX, merit PDF/XLSX, subject-wise CSV,
  transcript PDF/DOCX, dossier DOCX — all `200` with correct MIME types; DOCX contain the “TEMPLATE PENDING NDA
  APPROVAL” notice.
* Known display wart: the cadet portal shows “Term SGPA: —” next to a computed CGPA for the demo cadet — not investigated.

## E. Remaining NDA decisions
Grading policy & bands, relative-grading method, SGPA/CGPA & backlog rules, moderation adjustment limits, Certificate
Key mechanism, document templates, external-access authorisation, integration specifications. None blocks the
fictional-data demonstration; all block production use.

## F. Git
Branch `feat/master-frontend-completion`; commits `33689fe`, the “live role permission matrix” commit, `f29c4e3`, plus
the final docs commit. Not pushed, not merged. **Caveat:** `git add -A apps` in commit `f29c4e3` also included pending
edits by another actor to `results/components/views/{GradingPoliciesView,CompileResultsView,VerificationReconciliationView}.tsx`
(type-check and tests pass with them). `docs/backend/HANDOFF_EXAMPLES.md` shows as modified because the existing
handoff test regenerates it; left uncommitted.

## G. Instructions for tomorrow
See `docs/demo/DEMO_RUNBOOK.md` (`pnpm db:start` → `pnpm dev:demo` → http://localhost:5174; passwords in git-ignored
`.demo-credentials.txt`).
