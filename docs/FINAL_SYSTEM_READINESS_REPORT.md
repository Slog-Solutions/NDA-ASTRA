# NDA ASTRA — System readiness report (Phase II backend completion)

Date: 2026-12-17. Everything below was executed in this repository; items not done are listed under **NOT DONE**. This report does **not** claim production readiness: official NDA decisions and owner acceptance testing are still outstanding.

## 1. Repository and branch state
| Item | State |
|---|---|
| Local branches | `main` only |
| Remote branches | `main`, **`master` (still present)** — `feat/master-frontend-completion` was deleted after verifying it was fully contained in `main` (tip `4695fbd`, ancestor of `origin/main`) |
| GitHub default branch | **still `master` — NOT changed.** Blocker: this machine has no GitHub CLI and no API token, and I did not extract credentials from the Git credential store to call the API. |
| Manual action required | GitHub → repository **Settings → Branches → Default branch → switch to `main`**. Afterwards `git push origin --delete master` (verified: `origin/master` tip `71ecd77` is an ancestor of `origin/main`, i.e. nothing unique) and `git remote prune origin`. |
| History backup | `E:\SLOG PROJECTS\_git-backups\nda-astra-all-refs-20261217.bundle` (verified, preserved; contains the deleted `claude/nda-backend-foundation` branch) |
| Force-push / history rewrite | none |
| Superseded-branch authorization check | The absent lines identified earlier were investigated: `reports.ts` on `main` imports `{ assertCadetInScope, assertRunInScope, cadetScopeWhere }` (a superset of the single absent import); `cadets.ts` / `cadetExtras.ts` / `marks.ts` differences are older variants replaced by `policies/cadetScope.ts` and the refactored write path. Equivalent-or-stronger scoping is **proved by `tests/securityRegression.test.ts`**. |
| Final SHA / remote SHA / working-tree status | recorded in the closing message of the session (they change with every commit) |

### Preventing shared-index accidents
Commit `0261c04` (another actor) had swept in my staged files. New mechanism: `node infra/scripts/git-commit-safe.mjs -m "msg" <explicit paths>` — takes an exclusive lock (`.git/agent-git.lock`), refuses `.`/empty path lists, commits **only the listed paths** (`git commit --only`), then prints exactly which files the commit contains. Used for every commit in this phase; each contained only the intended files. Policy: `CLAUDE.md`, `AGENTS.md`, `docs/development/AGENT_COORDINATION.md`. The mechanism relies on both agents following it; it cannot stop a different tool from running `git add`.

## 2. Database safety statement
- I inserted **no** dummy cadets, faculty, subjects, examinations, marks, results, policies or dashboard numbers into `nda_erms`. The demo seed was never run against it. Automated tests run only against `nda_erms_claude_dev` (enforced: the suite refuses any database not ending `_test`, `_ci` or `_claude_dev`).
- **Owner-entered data is now present in `nda_erms`** (observed at final check; read-only inspection; created through the UI by the `admin` account between 09:11 and 09:26 UTC on 2026-12-17, not by me or by any test): streams `BSC-CS`, `BSC`, `BA`; courses `156`, `157`; academic year `2026-2027`; semesters 1 and 2; squadrons `A`–`D`; plus the six bootstrap role accounts. Nothing was changed or removed.
- One **additive, forward-only migration** (`20261217120000_moderation_amendment_workflow`, nullable/defaulted columns only) was applied to `nda_erms` with `prisma migrate deploy`; row counts before and after were identical. A new bootstrap system setting `moderation.policy_authority` (value null) is created the next time the API starts. The owner's running API process (not started by me) predates this code and must be restarted to use the new endpoints.
- Restore over the live database is now refused unless `--replace-live-database` is passed.

## 3. Newly implemented backend functionality
| Area | What exists now | Verified by |
|---|---|---|
| Faculty / subject / examination-schedule **CSV bulk import** | spec, template, preview (row errors), HMAC preview token (30 min, user-bound), explicit commit, atomic transaction, audit; no accounts/masters created; never overwrites; formula-injection guard; CSV only | `bulkImports.test.ts` (9) |
| **Marks import** hardening | token is HMAC-signed, expiring, user-bound; authorization before token checks; commit re-validates assignment, assessment state, locks; concurrent/repeated commit; rollback; audit consistency | `marksImport.test.ts` (16, +9 new) |
| **Moderation adjustments** | propose (originals captured, annexure evidence), SoD review, withdraw, apply **through the engine** (band lookup, SGPA/CGPA recomputed with the same functions), duplicate/concurrent-apply prevention, history; request outcome `ADJUSTED`; policy gate `PUT/GET /moderation/policy` | `moderationFlow.test.ts` (11) |
| **Amendment of published results** | request (originals captured) / decide (SoD) / apply by linking a newer PUBLISHED version; never overwrites | `moderationFlow.test.ts` (negative paths and SoD) |
| **Annexure storage** | local disk, random server names, type + magic-byte validation, 10 MB cap, SHA-256, versions, scoped authorized download with integrity check, audit, orphan-file cleanup, no path exposure | `moderationFlow.test.ts` |
| **Hindi/Devanagari PDF defects fixed** | per-script font runs (Devanagari / Latin), bold Devanagari, blank-footer page removed, HTML embeds the font | `render.test.ts` (8) + visual inspection (§5) |
| API error mapping | body-parser errors (e.g. oversize upload) return 4xx with codes instead of 500 | moderationFlow |
| Backup | `rehearse:backup` CLI; live-restore guard | rehearsal (§6) |
| SGPA correction (retained) | snapshot of `sgpa/cgpa/incomplete`; legacy fallback; null stays null; CGPA never substituted; deterministic overall CGPA | `workflow.test.ts` |

### Audited and found already complete (no new code; evidence = existing tests)
- **Grading policies** (`phase2.test.ts`): band validation (overlap/gaps/duplicates/zero band), sequential versions, confirm one-way, confirmed/retired immutable, per-subject assignments with effective dates and clash refusal, compilation records the exact policy version, DEMO never confirmable, no policy ⇒ structured refusal. **No NDA policy ships; none is auto-created.**
- **Class allotment** (`integration.test.ts`): rules (draft cannot commit; confirmed commits atomically once), preview, stale-preview rejection, exception reporting, history, manual allocation with required reason and cross-course rejection, instructors refused. **No rule ships (#6/#37); with none confirmed the engine is policy-blocked.**

### New / changed endpoints
196 endpoints in `docs/backend/ROUTE_INDEX.md` (+16 vs before). New: `/annexures` (4), `/moderation/policy` (2), `/moderation/requests/:id/adjustments`, `/moderation/adjustments*` (5), `/results/corrections` list/apply (+2, decide/create changed). Factory-generated (not in the index; documented in the handoff): `/faculty/import/*`, `/masters/subjects/import/*`, `/examination-schedules/import/*` (4 each). Full request/response/error contracts: **`docs/backend/FRONTEND_INTEGRATION_HANDOFF.md`**.

## 4. Security regression results
`tests/securityRegression.test.ts` (12 tests, all pass) plus the existing auth/RBAC/scope tests in `api`, `spec`, `workflow`: authentication, expiry, revocation, lockout, CSRF (including every new mutating endpoint), RBAC, instructor class-scope for cadets / marks / reports / documents / annexures, cadet-to-cadet isolation, cadet barred from every staff and import endpoint, unpublished runs invisible to the portal, withheld results protected, tech-admin excluded from academic functions, backup endpoints restricted, SoD (requester≠decider≠applier; compiler≠approver).
Documented separately, not testable in software: MAC/terminal binding (#44), HSM/Certificate Key (#8/#45), backup hardware (#46), password-reset channel (#47), IP rules depend on the deployment network.

## 5. Hindi / Devanagari PDF visual verification (executed)
Method: rendered PDFs with the real renderer (PDFKit + fontkit, locally bundled Noto Sans Devanagari + Inter from `node_modules`, no network), rasterized with PyMuPDF and **viewed the pages**. Test strings: conjuncts (क्षत्रिय, ज्ञान, श्रीमान्, द्वारा), matras, numerals (१२३४५), mixed English+Hindi cells, punctuation/em dash, long text.
- **Before the fix (defects found):** Hindi in title, subtitle, notice, meta and column headers rendered as "no glyph" boxes; every mixed English/Hindi cell lost its Latin letters, digits and punctuation; a spurious blank second page.
- **After the fix:** all of the above render correctly; conjuncts and vowel signs are correctly shaped and ordered; fonts embedded (`Inter-Regular/Bold`, `NotoSansDevanagari-Regular/Bold`); single page. Real documents from the isolated demo DB (transcript with Hindi name in the subtitle, tabulation, merit) were also generated and the transcript page was viewed: the Hindi name renders and the "TEMPLATE PENDING NDA APPROVAL" notice is intact. The same documents were regenerated from the **restored** database (§6).
- Limits: very long cell text is truncated with an ellipsis (no multi-line wrapping), cut points avoid splitting a conjunct. DOCX/XLSX/CSV carry the text correctly but their on-screen rendering depends on Word/Excel fonts and was **not** visually verified. The dossier is HTML/DOCX only and was not visually inspected. Tabulation has no Hindi columns.

## 6. Backup and restore rehearsal (executed)
`DATABASE_URL=<source> pnpm --filter @nda/api rehearse:backup` on the isolated demo DB: encrypted backup (167 815 bytes) → integrity verification **OK (86 tables, 2 275 rows)** → scratch DB `nda_erms_demo_rehearsal_20261217093250` created → all 10 migrations applied from empty → restore (counts verified against the manifest) → **0 mismatching tables** → all foreign-key constraints present and validated → **application booted against the restored DB**, logged in with the original credentials and generated tabulation, transcript and merit PDFs (200). The normal DB was never a source or target. Verified: software recovery. **Not verified:** production hardware (controllers, NAS/tape, off-site) — pending #46. The `pg_dump` engine path remains untested.

## 7. Runtime offline verification (executed)
Chrome (1920×1080) was launched with `--host-resolver-rules="MAP * ~NOTFOUND , EXCLUDE localhost , EXCLUDE 127.0.0.1"` and direct proxy, so every non-local host fails to resolve **at the browser**; the owner's network was untouched. The isolated demo stack (web :5174 / API :4100) was driven through login and 18 routes across all modules, plus tabulation PDF, merit XLSX and tabulation DOCX generation from the live API.
- **3 283 requests, one host: `localhost:5174`; 0 external attempts; 0 failed requests.** Console errors: only the expected pre-login 401 and permission 403.
- Fonts loaded locally (Inter Variable, Playfair Display, Noto Sans Devanagari); PDF/XLSX/DOCX responses valid.
- Server side: the API process's only connections were to local PostgreSQL (`::1:54329`); no non-local socket. Static `pnpm offline:check` passed.
- Limits: marks entry and result compilation through the *browser UI* were not driven in this run (they are covered by API tests); this verified the application does not need the internet, not that every screen was exercised offline.

## 8. Test and build results
| Check | Result |
|---|---|
| API tests (`nda_erms_claude_dev`) | **11 files, 175 passed, 0 failed, 0 skipped** (was 131) |
| Web tests | **4 files, 16 passed, 0 failed, 0 skipped** |
| `academic-domain` / `permissions` package tests | 31 passed / 4 passed |
| API typecheck, web typecheck | clean, clean |
| Production builds (API `build.mjs`, web `tsc && vite build`) | both succeeded |
| Migration validation | `prisma validate` OK; `migrate status`: 10 migrations, up to date; `migrate diff` against the migrated test DB: **no drift**; all migrations also applied from an empty DB (rehearsal) |
| Static offline check | passed |
| Runtime offline check | passed (§7) |

## 9. NOT DONE (honest list)
- **GitHub default branch not switched / `origin/master` not deleted** (§1 blocker).
- **Amendment apply positive path** (linking a genuinely newer published version) has no automated test; only its guards (not approved, not newer, SoD) are tested.
- **None of the new endpoints has a frontend yet** (imports, adjustments, amendments, annexures, moderation policy). Antigravity integration pending.
- Moderation adjustment **application is blocked by design** until NDA decisions #7/#39 are supplied; relative-graded subjects cannot be moderated at all (#3/#32).
- No automated test drives the full marks-entry or compile flow through the browser; browser checks at 1600×900 and 1366×768 for the new work were not run (no new UI).
- Hindi in DOCX/XLSX and the dossier was not visually verified (§5). Multi-line wrapping in PDF cells is not implemented.
- The `pg_dump` backup engine and production backup hardware are unverified.
- Faculty import creates no login accounts (by design); linking faculty to users remains a separate step.

## 10. Remaining genuine NDA policy dependencies
Grading bands/authority (#2) · relative grading (#3/#32) · SGPA/CGPA official formula and repeat rules (#4/#33/#38) · absent/ATC treatment (#5/#24/#25) · class-allotment rules (#6/#37) · moderation procedure and limits (#7/#39) · Certificate Key (#8/#45) · ADBD/Torch/Best-5 (#9–#11) · withholding policy (#13) · official document templates (#16) · external portal (#17/#40) · session policy (#20) · annexure categories/retention (#52) · amendment approvers (#53).
## 11. Remaining external integration / hardware dependencies
E-Dossier, Reception and legacy DB interfaces (#18/#48) · HSM/PKI (#45) · terminal/MAC binding (#44) · backup hardware (#46) · JNU degree registry and biometric terminals (#48).

## 12. Recommendations (future, not done)
Switch the default branch and delete `origin/master`; have Antigravity integrate §A–§F of the handoff; automate the amendment apply positive path once a recompile-after-publication fixture exists; add multi-line wrapping to PDF tables; run the owner acceptance runbook (`docs/testing/MANUAL_WORKFLOW_TESTING.md`) before any production claim.
