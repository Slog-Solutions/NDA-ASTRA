# NDA ASTRA — System readiness report (Phase III)

Date: 2026-12-17. Everything below was executed in this repository on this machine; anything not done is listed under **NOT DONE**. This report does **not** claim production readiness: official NDA decisions, frontend integration of the new endpoints and owner acceptance testing are outstanding.

## 1. Repository state
| Item | Initial (start of Phase III) | Final |
|---|---|---|
| Local branches | `main` | **`main` only** |
| Remote branches | `main` (the owner had already switched the GitHub default and `origin/master` was gone) | **`origin/main` only** (`git ls-remote --heads origin` → one ref) |
| GitHub default branch | `main` (`git remote show origin` → `HEAD branch: main`) | `main` |
| `origin/HEAD` | dangling (pointed at deleted `origin/master`) | repaired with `git remote set-head origin -a` → `origin/HEAD -> origin/main` (symbolic ref, not a branch) |
| Ancestry check | `origin/master` was already deleted, so `merge-base --is-ancestor` could not be re-run; in Phase II I had verified its tip `71ecd77` was contained in `main`. The verified bundle `E:\SLOG PROJECTS\_git-backups\nda-astra-all-refs-20261217.bundle` is preserved | – |
| Antigravity work | `main` had moved (`1425ae0`, then `0c217a8`: Departments tab, allotment-rule and curriculum screens); preserved and contained in `main` | – |
| Force-push / reset / new branch | none | none |
| Latest code commit | | `4242ffd`, pushed to `origin/main` (a final report-only commit follows it and is named in the closing message) |

Permanent policy (`CLAUDE.md`, `AGENTS.md`, `docs/development/AGENT_COORDINATION.md`) now states: main-only and direct push, no extra branches, ownership split, shared-file coordination, never overwrite or commit another agent's unreviewed changes, **serialised commits through `infra/scripts/git-commit-safe.mjs`** (exclusive lock, explicit paths, `commit --only`, prints committed files), no stash/rebase of others' work, pause and report on conflict. Limitation: the lock only helps agents that use it.

## 2. Database safety — the owner's records
- **Preserved, untouched.** Read-only inspection of `nda_erms` near the end of this phase: 3 streams, 2 courses, 1 academic year, 2 semesters, 4 squadrons, **8 departments, 6 subjects, 1 curriculum (6 credit rows), 2 allotment rules**, 6 users. These were entered by the owner through the UI (the data grew during this phase). I inserted, changed or deleted **nothing** in `nda_erms`; rows flagged `isDemo` there: 0. `moderation.policy_authority` is still `null`; grading policy versions: 0 (nothing was auto-configured).
- Migration state of `nda_erms`: 10 migrations, "Database schema is up to date" (Phase II's additive migration `20261217120000_moderation_amendment_workflow` was applied then; **no new migration in Phase III**).
- **New protection (a real hazard was found):** the local `.env` has `ALLOW_DEMO_SEED=true` and `DATABASE_URL=nda_erms`, so `pnpm db:reset-demo` would have **truncated every table of the working database** (`reset-demo` had no database-name guard; `seedDemo` only checked the flag). Both now refuse any database whose name does not end `_demo`, `_test`, `_ci` or `_claude_dev` (`apps/api/src/seed/guard.ts`, checked before any statement; unit-tested in `seedGuard.test.ts`). I deliberately did not run the wipe script against `nda_erms` to prove it; the unit test does.
- Test-database guard retained (`tests/setup-db-guard.ts`). All fixtures live in `nda_erms_claude_dev`; demo data in `nda_erms_demo`.

## 3. Backend work completed in Phase III
| Area | Result | Evidence |
|---|---|---|
| **Positive amendment-apply path** (was untested) | recompile → approve → publish v2 → apply; v1 snapshot byte-identical; double application refused; two concurrent applies → exactly one wins; audit event written | `moderationFlow.test.ts` (12) |
| Moderation adjustments lifecycle | covered since Phase II (proposal, mandatory reason, originals preserved, bounds, SoD, policy gate, engine recalculation, duplicate/concurrent apply, publication-state restrictions, RBAC). The policy authority was exercised **only inside the test database** with a fictional value | `moderationFlow.test.ts` |
| Master-data contracts | list filters (`subjects?departmentId=`, `courses?streamId=`, `classes?courseId=&semesterId=`, `semesters?academicYearId=`); department rows carry `_count{subjects,faculty}`; subject rows carry `_count{curricula}` (no fake zero credits); duplicate code → 409; deactivate-not-delete; audit; RBAC | `academicMasters.test.ts` (3) |
| Annexure files in backups | database dumps did **not** contain annexure files (they live on disk). Each backup now writes an encrypted companion archive; `verify` reports it; restore is hash-checked and refuses the live directory; tampering is detected | `backupAnnexures.test.ts` (2), rehearsal (§6) |
| **XLSX defects** found by opening files in Microsoft Excel | export dropped `subtitle`/`meta` (a transcript workbook had no cadet identity line); columns spilled across pages when printed; long values clipped → now written, wrapped, landscape fit-to-width | `render.test.ts` (10), re-inspected |
| **PDF defect** found by viewing the dossier | "→" rendered as a missing-glyph box (Inter latin subset) → `latinSafe()` substitutes ASCII for unsupported symbols, never a box | `render.test.ts`, re-inspected |
| Marks decimal precision | verified: more than 2 decimals is refused (preview, commit, manual entry) and never silently rounded by `Decimal(6,2)`; regression test added | `marksImport.test.ts` (17) |
| Seed/reset guard | see §2 | `seedGuard.test.ts` (2) |

### Audited and found already implemented (no new code)
- **Departments**: create/list/edit/deactivate, unique code, subject and faculty associations, department filtering (new), RBAC, audit. One `Department` model; no duplicate was created.
- **Subjects / curriculum**: subject master carries no credits; curriculum versions per stream (DRAFT → CONFIRMED, frozen, duplicate/credit validation, empty curriculum refused); credits live only on the curriculum row; runs snapshot the credits they used. A subject may appear in several curricula.
- **Theory/practical**: represented as **several assessments per subject/class/semester** (each with its own max marks, weightage and optional `category`; weightage sum ≤ 100) and one credit value per curriculum row. There are no separate pass thresholds per component; if NDA requires them that is a **new decision** and nothing was invented. Documented in handoff §I.
- **Course ↔ stream**: `AcademyCourse.streamId` is **one optional stream**. Whether an intake may span several streams is NDA decision #1 (pending); if confirmed, a join table and an additive migration will be needed, preserving existing records. Not changed.
- **Class allotment**: rules (draft → confirm with cited authority, author ≠ confirmer, immutable after), preview, per-rule capacity, squadron/ordering criteria, stale-plan rejection, atomic commit, history, manual override with reason and course/year validation (`integration.test.ts`). No rule ships (#6/#37).
- **Grading policies**: band validation, versions, one-way confirm, assignments, no policy → structured refusal (`phase2.test.ts`). No NDA policy ships.
- **Lifecycle chain** (§10 of the directive) is covered stage by stage by `workflow`, `phase2`, `spec`, `integration` and `securityRegression`: incomplete results are flagged, missing or invalid policy is refused, a run keeps its policy/credit snapshot, SGPA/CGPA are snapshotted and retrievable, compiler ≠ approver, withheld cadets excluded, unpublished/withheld results never reach the portal, a cadet sees only their own results, illegal transitions are refused (`ILLEGAL_TRANSITION`), published marks cannot be edited directly, a newer publication supersedes without altering the old one, report/document authorization, dashboard aggregation.

### Contracts for Antigravity
`docs/backend/FRONTEND_INTEGRATION_HANDOFF.md` holds Phase II (§A–§G: CSV importers, marks import, moderation, adjustments, amendments, annexures) and **Phase III (§H–§N)**: masters incl. departments/subjects/classes, curriculum, theory/practical, grading policies, class allotment, result lifecycle and publication, backup management, and the contract review. For each: method, path, body, permissions, error codes, states/transitions, empty and policy-blocked states. **Contract review:** all 67 distinct API paths used by `apps/web` were matched against the backend (route index + factory-generated routes): **no mismatch**. **No frontend screen calls the Phase II endpoints yet.** `ROUTE_INDEX.md` regenerated: 196 endpoints (unchanged); the factory-generated import and allotment confirm/retire routes are documented in the handoff, not the index. **XLSX import is not offered** (CSV only).

## 4. Security audit
Verified by automated tests (`securityRegression` 12 plus `api`, `spec`, `workflow`, `marksImport`, `bulkImports`, `moderationFlow`) and code inspection.
| Severity | Finding | Status |
|---|---|---|
| **High** | `pnpm db:reset-demo` / seed could wipe or pollute the normal DB while `ALLOW_DEMO_SEED=true` (the current `.env`) | **Fixed** (name guard + test). Recommended: set `ALLOW_DEMO_SEED=false` in `.env`; I did not edit your `.env`. |
| Medium | Backups omitted annexure files, so evidence would be lost on restore | **Fixed** (encrypted companion, verified, tested) |
| Info | No interpolated raw SQL is reachable from request handlers (only fixed-identifier queries in backup/CLI tooling); `passwordHash` never appears in responses and log redaction is configured; CSRF is required on every mutating endpoint added in Phases II–III (tested); instructor/cadet record scope, report/document scope (the earlier `cadetScopeWhere` concern) and technical-admin separation are tested | verified |

Verified: authentication, lockout, session expiry/revocation, RBAC, object-level scope, cadet isolation, SoD (requester ≠ decider ≠ applier; compiler ≠ approver), upload validation (magic bytes, size, random names, no path exposure), export authorization, audit trail, backup access restriction. The tests call the API directly as the wrong role, so frontend restrictions are backed by the server. **Not claimed:** MAC/terminal binding (#44), HSM/Certificate Key (#8/#45), backup hardware (#46), network-level controls, password-reset channel (#47) — pending external specifications. No network penetration test or fuzzing of a deployed system was performed.

## 5. Document rendering — visual verification
Method: real documents were generated from the isolated demo database (transcript, dossier, tabulation, marks register, grades register) in **PDF, DOCX, XLSX, HTML, CSV** (25 files), plus one synthetic table with Devanagari names, mixed English+Hindi cells, Hindi headings, a very long name, numeric marks, SGPA/CGPA and `AB`. PDFs were rasterized (PyMuPDF) and **viewed**; DOCX and XLSX were opened in the **installed Microsoft Word and Excel**, exported to PDF and **viewed**; embedded fonts were listed from the files.
- **PDF**: Hindi titles, headers, meta, conjuncts (क्षत्रिय, ज्ञान, श्रीमान्), mixed cells and numerals render; fonts embedded (Inter, Noto Sans Devanagari; bundled locally, no network). Long text is truncated with an ellipsis (no multi-line wrapping — known limitation).
- **DOCX** (Word): Hindi renders in headings and cells (Word substitutes the machine's Devanagari font, Kokila); no boxes, Latin and numbers intact. Hindi cell text looks smaller than the Latin text — cosmetic, readable.
- **XLSX** (Excel): Hindi renders (Mangal / Nirmala UI); two defects found and fixed (§3); re-inspected: one page, subtitle present, long text wrapped, values correct.
- **HTML**: embeds the Devanagari font (base64); loaded in Chrome during the offline run. **CSV**: UTF-8 BOM for Excel (unit-tested; not opened in Excel).
- Not verified: viewers other than Word/Excel/Chrome (LibreOffice, Google Docs, …) and machines without a Devanagari system font for DOCX/XLSX. All official-template content still carries "TEMPLATE PENDING NDA APPROVAL".

## 6. Backup and restore
- The Phase II rehearsal on the demo DB passed. **Extended in Phase III** and run on the test database, which holds moderation adjustments, amendments, annexures, publications and audit events: encrypted backup 2,454,367 bytes → verification `OK: 86 tables, 32,910 rows; annexure files: 12` → scratch database created, migrations applied from empty → restore of 32,910 rows / 86 tables → **0 mismatching tables**. Key tables were identical source→restored (ModerationAdjustment 12→12, ResultCorrectionRequest 5→5, AnnexureFile 15→15, ResultPublication 43→43, MarksEntry 724→724, CurriculumSubject 478→478, ExaminationSchedule 20→20, AuditEvent 2401→2401, User 2528→2528, Role 9→9) → all foreign keys validated.
- The annexure-file step (restore to a temp dir and compare hashes) correctly **reported FAILED** on that database: 3 of 15 referenced files were already corrupt **before** the backup (my annexure test deliberately tampers with files on disk); the 12 restorable files matched their hashes. This is the intended behaviour — a backup never hides lost evidence. A clean pass of the file step rests on `backupAnnexures.test.ts`, not on that rehearsal run.
- Never restored over `nda_erms`; restoring over the live database is refused without `--replace-live-database`. Software recovery only; production hardware and the `pg_dump` engine path are unverified (#46).
- **Scratch databases** (not deleted — deletion needs your authorisation): `nda_erms_demo_rehearsal_20261217093250` (14 MB, **0 connections**, referenced by no code, `.env` or process) and the new `nda_erms_claude_dev_rehearsal_20261217103133` (28 MB, 0 connections). Both are **eligible for cleanup**.

## 7. Runtime offline verification
Chrome was launched with `--host-resolver-rules="MAP * ~NOTFOUND , EXCLUDE localhost , EXCLUDE 127.0.0.1"` and a direct proxy, so every non-local host fails at the browser; your network was untouched. Isolated stacks only (demo DB for admin/cadet, test DB for the instructor fixture).
- Driven in the browser: login (instructor, admin, cadet); **instructor marks entry (manual) → Save Draft → Submit Marks → status "Submitted"**; **CSV marks import: template download → preview (3 valid) → commit**; 18 admin screens (dashboard, departments, subjects, classes, cadets, faculty, examinations, schedules, marks status/locking/audit, results, grading, approval, moderation, reports, documents, admin); document and report exports (tabulation PDF/XLSX/DOCX, transcript, dossier, marks register, merit XLSX — all HTTP 200 with correct file signatures); cadet portal.
- **4,358 requests; hosts only `localhost:5174` and `localhost:5175`; 0 external attempts.** Fonts loaded locally (Inter, Playfair Display, Noto Sans Devanagari). Non-2xx responses were role-appropriate 403s (instructor on a compilation widget; admin on network-rules and integrations) and a cancelled navigation (`ERR_ABORTED`). The static `pnpm offline:check` also passed and is reported separately, not as an equivalent.
- **Not driven in the browser:** result validation/compilation, marks verification and locking, moderation and publication clicks. They are covered by API tests but were not clicked through offline.

## 8. Test and build results (final)
| Check | Result |
|---|---|
| API tests (`nda_erms_claude_dev`) | **14 files, 186 passed, 0 failed, 0 skipped** (was 11 files / 175) |
| Web tests | **4 files, 17 passed**, 0 failed, 0 skipped |
| `academic-domain` / `permissions` | 31 passed / 4 passed |
| API typecheck / web typecheck | clean / clean |
| Production builds (API `build.mjs`, web `tsc && vite build`) | both succeeded |
| Migrations | `prisma validate` OK; `migrate status`: 10 migrations, up to date; `migrate diff` against the test DB: **No difference detected** |
| Static offline check | passed |
| Runtime offline check | passed (§7) |
| Backup rehearsals | demo DB passed; test-DB extended run described in §6 |
| Browser verification at 1920×1080 / 1366×768 / small viewport | 1920×1080 used in the runs above. **1366×768 and a smaller viewport were NOT run**: no new UI was built in Phase III and screen verification belongs to Antigravity (`docs/FRONTEND_VERIFICATION_MATRIX.md`). Reported as **pending**. |

## 9. Restart and API instance
The API on :4000 was started by `pnpm dev` (`infra/scripts/dev-all.mjs`) from this repository under `tsx watch`; it was **already serving the new routes** (`moderation/policy`, `annexures`, `faculty/import/spec`, `results/corrections` all answer 401 unauthenticated, not 404). The Phase II note about PID 3100 is obsolete: the owner had restarted the stack and it hot-reloads. One API instance per port, none conflicting; the web dev server on :5173 is the owner's. I stopped only the processes I started (demo and fixture stacks, Word automation instances). Exact start/restart/migrate commands are in the runbook §F.

## 10. NOT DONE (honest list)
- Result validation/compilation, verification, locking, moderation and publication were not clicked through in the browser offline run (API-tested only).
- No frontend yet for the three CSV importers, moderation adjustments, amendments, annexures or the moderation policy; the contracts are ready (Antigravity).
- Hindi in viewers other than Word/Excel/Chrome, and on machines without Devanagari fonts (DOCX/XLSX), is not verified; PDF cells do not wrap.
- 1366×768 and small-viewport browser checks are pending (§8).
- Backup: production hardware and the `pg_dump` path are unverified; the extended rehearsal's file step is "FAILED" on that database only because of deliberately tampered test files (§6).
- Moderation adjustment **application** stays policy-blocked until NDA decisions #7/#39 exist; relative grading, Certificate Key, Torch/ADBD/Migration documents and external publication remain blocked.
- I did not edit your `.env` (`ALLOW_DEMO_SEED=true`) and did not delete any database.

## 11. Remaining NDA policy decisions
Grading bands/authority (#2) · relative grading (#3/#32) · SGPA/CGPA official formula and repeat rules (#4/#33/#38) · absent/ATC treatment (#5/#24/#25) · allotment rules (#6/#37) · moderation procedure and limits (#7/#39) · Certificate Key (#8/#45) · ADBD/Torch/Best-5 (#9–#11) · withholding (#13) · official templates (#16) · external portal (#17/#40) · session policy (#20) · **course↔stream cardinality (#1)** · **per-component pass rules for theory/practical (new; not yet in the decision list)** · annexure categories/retention (#52) · amendment approvers (#53).

## 12. External / hardware dependencies
E-Dossier, Reception and legacy DB interfaces (#18/#48) · HSM/PKI (#45) · terminal/MAC binding (#44) · backup hardware (#46) · JNU degree registry and biometric terminals (#48).

## 13. Manual acceptance readiness
The backend and contracts are ready for owner acceptance testing of everything that already has a screen: masters, departments, subjects, curriculum, allotment rules, cadets, faculty, examinations, marks entry and CSV import, results, reports, documents, cadet portal and backup. Follow `docs/testing/MANUAL_WORKFLOW_TESTING.md` (dependency-ordered, with prerequisites, negative tests and restart commands). The system must **not** be called production-ready until the policy decisions above, frontend integration of the Phase II endpoints and owner acceptance testing are complete.

## 14. Confirmations
- All manually entered records in `nda_erms` were preserved; no dummy or demo data was inserted into it; no grading policy or moderation authority was configured there.
- No branch was created; `main` is the only local and remote branch; no force-push or history rewrite occurred.
- No credentials were committed (`.demo-credentials.txt` is git-ignored and is not reproduced here).

## Phase IV addendum — academic lifecycle backend (not a production-readiness declaration)
- **Added (backend, API-tested only; no browser workflow verified):** curriculum revision (atomic clone to next DRAFT with lineage/reason/actor), draft mapping edit/remove, draft discard, history/diff, frozen confirmed versions; allotment rule detail/edit/delete-draft/history/revise/supersede-on-confirm, strict rule bodies (priority regression), resolved preview payload. Contracts: `docs/backend/FRONTEND_INTEGRATION_HANDOFF.md` §O–§R.
- **Fix:** result-engine credit lookup is now restricted to the class's stream.
- **Migration:** `20261218090000_curriculum_and_allotment_revision` (additive columns + one FK), applied to `nda_erms` and the test DB.
- **Still pending owner/NDA decisions (nothing configured in any database):** course↔stream cardinality, official allotment policy, theory/practical pass rules, official grading policies, moderation authority, official curriculum credits.
- **Housekeeping:** local `.env` `ALLOW_DEMO_SEED=false`; the two authorised rehearsal scratch databases were dropped; a new isolated rehearsal source/target pair (`nda_erms_claude_dev_cleanrehearsal*`) existed from the clean backup rehearsal and were dropped after owner authorisation.
