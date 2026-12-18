# Implementation checkpoint — master directive (updated 2026-12-18)

Continue from here; do not repeat the initial audit. Companion: `docs/requirements/REQUIREMENTS_MATRIX.md` (status per requirement).

## Repository / database state
- Branch `main` only; last pushed commits: `64b5670` (roles), `78d3c60` (scoped permissions, revocation), `f3d212f` (role dashboards/UI). Phase IV backend: `7097b97`, `2c27b98`, `7c0234d`.
- Migrations applied to `nda_erms`: all up to `20261218090000_curriculum_and_allotment_revision` (additive). **No new migration since.** Next migration (Phase C) must be additive and preceded by a verified backup (`POST /admin/backups` + `/verify`; last verified: `47ffd455…`, 86 tables / 611 rows, 2026-12-18 12:41 IST scheduled run — note an orphaned RUNNING backup row blocks new manual backups for 30 minutes).
- Test DB for suites: `nda_erms_claude_dev` (`DATABASE_URL=postgresql://nda:nda_dev_password@localhost:54329/nda_erms_claude_dev?schema=public`). Extra DBs left: `nda_erms_audit`, `nda_erms_demo`.
- Owner data in `nda_erms` preserved (2 cadets, 7 assessments, 14 submitted marks entries, locks as set by the owner; no dummy rows added).

## Accounts (nda_erms) — done 2026-12-18
- `admin`: SUPER_ADMIN (RESULT_ADMIN assignment revoked, history kept; password untouched).
- `instructoradmin` (INSTRUCTOR_ADMIN) and `resultadmin` (RESULT_ADMIN) created through `POST /admin/users`; **temporary one-time passwords were written to a local scratch file (not committed, not printed) and the owner must retrieve them, log in and set permanent passwords.** Positive API/browser verification of these two live accounts is therefore **pending first login**; the same permission sets were verified on isolated test accounts (API tests + Playwright, 1920×1080, no external hosts requested).
- RESULT_ADMIN persisted grants reduced 54 → 34 (no academic/cadet/faculty/allocation/account/backup powers; no `settings.manage`/`audit.read`; has `settings.results`, `audit.read_results`).
- Owner decisions applied (#56–59): Aadhaar reveal = SUPER_ADMIN only; manual reallocation = SUPER_ADMIN, INSTRUCTOR_ADMIN, EXAM_ADMIN; `reports.academic` for Instructor Admin; role-combination rules unchanged.

## Completed this directive (tested)
- Roles/permissions package, controlled migration CLI (`pnpm --filter @nda/api rbac:migrate`; `--grant`, `--revoke`, `--role`, dry-run default, `--apply --yes`), role guards, incompatible combinations, last-Super-Admin protection.
- Scoped audit/settings/report permissions with backend enforcement; role dashboards (`/dashboard/academic-ops`, `/dashboard/result-ops`), React workspaces, landing routes, sidebar sub-item gating, Import buttons gated.
- Tests: API 17 files / 219+ tests passing at last full run (before the dashboard commit; `rbacRoles`, `phase2`, `workflow` re-run after: 74 passed); web 17; permissions 4; academic-domain 31.

## Known gaps found (not yet fixed)
1. Result Admin has no scoped Audit/Settings screens: `AdministrationPage` loads users/roles/sessions together, so it would error for partial permissions. Backend endpoints exist (`/admin/audit-events`, `/admin/settings` scoped). Plan: separate "Result Audit" and "Result Settings" views under Results/Marks navigation.
2. `GET /dashboard/overview` legacy handler in `dashboard.ts` is shadowed by `dashboardMetrics.ts`; its dead search/overview code should be deleted.
3. Grading Policies page is read-only (no create/edit/confirm/assign UI) — see the earlier analysis; API contracts: `POST /grading-policies/versions`, `PATCH`, `…/validate`, `…/confirm`, `…/retire`, `POST /grading-policies/assignments`.
4. Orphaned RUNNING backup rows block manual backups for 30 min after an API restart mid-backup; should be marked FAILED at startup (like compilation runs).
5. `instructoradmin`/`resultadmin` live verification pending password change.

## Remaining work in dependency order (nothing below is started)
- **Phase B (rest):** Hindi export verification (PDF/DOCX/XLSX/HTML/CSV) + offline phonetic helper; curriculum revision/history UI; allotment rule revise/delete/preview-detail UI (contracts: handoff §O–§R); bulk-import UIs check; grading-policy UI (gap 3).
- **Phase C:** additive migration for faculty eligibility/availability/workload limits, teaching requirements, allocation runs; constraint-aware allocation engine (capacity-aware matching / min-cost flow or bounded search), preview/commit/stale/concurrency; frontend; test 20 class groups × multiple instructors; never grant marks authorization from eligibility.
- **Phase D:** calendar, periods, rooms, availability, timetable generator + validator + editor + publication + exports + exam-schedule conflict integration.
- **Phase E–H:** per master directive §30 (moderation split queues, Certificate Key adapter blocked, result access-key issuance/redemption, cadet portal expansion, reports/documents, historical migration tooling, adapters, offline runtime browser verification, manuals, UAT checklist, final readiness report).

## Decisions still needed from the owner
Temporary-password handover and first logins; whether Result Admin should get scoped Audit/Settings screens now; any NDA input listed in `PENDING_NDA_DECISIONS.md` (grading bands, pass rules, relative formula, Certificate Key, official templates, etc.).

## Role-isolation directive — Priority 0 delivered (2026-12-18, commit a55753e + docs)
- **Login:** exactly four portals (Super Admin, Instructor Admin, Result Admin, Cadet). `DEMO_ACCOUNTS`/demo selector/hardcoded credentials deleted from source; `apps/web/dist` rebuilt (0 occurrences). Faculty/exam/authority accounts use a small "Faculty, examination or authority sign-in" link (`portal: STAFF`), not a fifth portal. Server rejects a mismatched portal with `PORTAL_MISMATCH` and **creates no session**; cadet accounts are refused on the staff form.
- **Cadet auth:** `POST /auth/cadet-login` — Academy Number (trimmed/uppercased, leading zeros kept) + DOB (DD-MM-YYYY or ISO, strict calendar parse, no timezone), generic error, lockout per Academy Number, DOB never stored/echoed. Only cadets with an admin-provisioned portal account can sign in (`POST /cadets/:id/portal-account`, now without temp password). Cadet-only sessions can reach `/portal/*` only (`CADET_BOUNDARY`).
- **Result access keys:** `POST/GET /result-access/keys`, `POST /result-access/keys/:id/revoke` (permission `results.issue_access_code`); keys hashed (SHA-256), single-use, expiring, reissue withdraws earlier unused keys, batch up to 500, plaintext shown once; cadet redeems via `POST /portal/redeem` (atomic, throttled). `GET /portal/results` returns 403 `ACCESS_KEY_REQUIRED` until the session is unlocked (`Session.resultsUnlockedAt`). **No Result Admin UI to issue keys yet** (API only) — next UI item.
- **Reference permissions:** `academic.lookup`, `cadet.roster_lookup`, `faculty.lookup`. Result Admin now holds these instead of `cadet.read/academic.read/subject.read/faculty.read` (minimal projections; no profile/Aadhaar). Instructor Admin no longer holds `examination.read`.
- **Web:** role-bound `ProtectedRoute` (`roles`), `/dashboard` resolves to own landing, preview routes removed, `/cadet-portal` cadet-only, per-role sidebar, distinct dashboards (Super unified / Instructor Admin academic ops only / Result Admin result ops only), Result Audit + Result Settings pages, cadet self-service shell (Home, My Profile, My Subjects*, My Timetable*, Examination Schedule*, My Results, Result History; *show "not yet published" — no backend data yet), logout purges client state and reloads.
- **Backup liveness:** additive migration `20261218160000_backup_heartbeat`; abandoned RUNNING rows are marked FAILED (history kept) on scheduler tick / before a manual backup; live backups are respected.
- **Live `nda_erms` (2026-12-18):** migrations `20261218150000`, `20261218160000` applied (additive); fresh verified backup `e6240f5e` taken; stale RUNNING backup `415997e7` reconciled to FAILED; `rbac:migrate` applied (RESULT_ADMIN 37→33, INSTRUCTOR_ADMIN 16→15). Owner data unchanged (2 cadets, 7 assessments, 14 marks entries).
- **Security finding:** `admin`, `dcci`, `techadmin`, `instructor1`, `principal`, `examadmin` were still using the retired hard-coded demo password. Forced change at next sign-in was set for the five specialised accounts (passwords NOT reset, audited). **`admin` was left untouched per instruction — the owner must change that password now** (Change Password page).
- **Browser acceptance (Playwright, real Chrome, isolated stack on `nda_erms_claude_dev`): 114/114 checks** — four login experiences, per-portal nav (exact allow/deny lists), landing routes, cross-role URL denial, cross-portal credential rejection (no session), cadet key flow, staff API refusal for cadets, logout state purge, no external hosts. Screenshots at 1920×1080 / 1366×768 / 390×844 in the session scratchpad `shots/`.
- Tests: API 18 files / 228 passing; web 17; permissions 4.
- Remaining (not started): grading-policy UI, Result Admin key-issuing UI, Hindi/PDF-DOCX-XLSX verification, curriculum/allotment revision UI, CSV import UIs, faculty allocation (Phase C), timetable (Phase D), cadet subjects/timetable/schedule data, moderation split queues, reports/documents, migration tooling, integrations.
