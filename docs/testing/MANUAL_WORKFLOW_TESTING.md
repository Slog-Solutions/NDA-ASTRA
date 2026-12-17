# Manual workflow testing — owner runbook (empty database)

Start from the normal database `nda_erms`, which contains **only bootstrap data** (roles, permissions, system settings, initial accounts).
Nothing below is pre-loaded: **you** enter every record. Use your own test values; do not use real cadet personal data on a development machine.

Start: `pnpm dev` (web `http://localhost:5173`, API `:4000`). Never run `pnpm demo:seed` against `nda_erms` (it refuses non-`_demo` databases).

| # | Role | Action | Expected |
|---|---|---|---|
| 1 | Admin (`RESULT_ADMIN`) | Sign in with your initial credentials; change the password if forced | Dashboard loads; KPIs show "—"/0 honestly, no fabricated numbers |
| 2 | Admin | Administration → Roles & Permissions | Live matrix from the API (63 permissions, 9 roles) |
| 3 | Admin | Academic Setup → create Academic Year | Appears in list; audit event written |
| 4 | Admin | Create Semester under the year | Listed |
| 5 | Admin | Create Stream, then Course | Listed |
| 6 | Admin | Create Squadrons | Listed (used by allotment and filters) |
| 7 | Admin | Create Class Groups (course + semester) | Listed |
| 8 | Admin | Create Subjects, then a Curriculum with credits | Credits visible; no auto-created subjects |
| 9 | Admin | Create Departments | Listed |
| 10 | Admin | Cadet Registry → add a cadet (Academy No., name, DOB; Hindi/Devanagari name optional) | Saved; Devanagari renders correctly |
| 11 | Admin | Bulk-import cadets (CSV) → preview → commit | Preview shows valid/invalid rows; commit only after explicit click |
| 12 | Admin | Allot cadets to classes (rule preview → commit, or manual) | Preview before commit; history recorded |
| 13 | Admin | Faculty → create faculty + login account | Temporary password shown once |
| 14 | Admin | Assign faculty to subject/class | Listed under faculty |
| 15 | Exam admin | Examinations → create examination type, schedule | Listed |
| 16 | Exam admin | Create Assessment (max marks, weight) and open it | Status OPEN |
| 17 | Instructor | Marks → select own assessment → enter marks | Autosave/draft; only assigned assessments visible |
| 18 | Instructor | Bulk Upload (CSV) → download template → fill → preview → commit | Bad rows block commit; commit is atomic |
| 19 | Instructor | Submit marks | Locked for editing |
| 20 | Instructor B (unassigned) | Try opening that assessment | 403 / not listed |
| 21 | Exam admin | Review / verify submitted marks | State advances |
| 22 | Exam admin | Marks correction (with reason) | Audit trail shows old/new |
| 23 | Admin | Results → Grading Policies → create DRAFT policy **from the NDA-approved document** | Saved as DRAFT only; nothing auto-inserted |
| 24 | Admin | Confirm policy (reason required) | CONFIRMED; bands become immutable once used |
| 25 | Admin | Assign policy to scope | Assignment listed |
| 26 | Result compiler | Validate, then Compile a run | Run COMPILED; incomplete/withheld flagged |
| 27 | Result compiler | Reconciliation / review | Differences explained, no silent fixes |
| 28 | Result compiler | Withhold a cadet with reason | Cadet excluded from publication |
| 29 | Moderation officer | Moderation → Queue → decision (NO_CHANGE / REFER_BACK / REJECT_REQUEST) | Decision stored; Certificate Key stays **501 fail-closed** |
| 30 | Approver (≠ compiler) | Approve run | Compiler cannot approve own run (403/409) |
| 31 | Approver | Publish run | Immutable version created |
| 32 | Admin | Compile again after changing a mark | Old run marked stale; must recompile |
| 33 | Admin | Reports → generate each available report, all formats | Correct MIME; policy-blocked ones show a machine-readable "blocked" reason |
| 34 | Admin | Documents → Tabulation / Marks Register / Transcript | Provisional-template notice present; `X-Document-Sha256` header |
| 35 | Admin | Verify Devanagari in a generated PDF (open it) | Glyphs render, not boxes |
| 36 | Admin | Cadet portal account → provision | Forced password change on first login |
| 37 | Cadet | Sign in → Result portal | Only own published result; **Term SGPA and CGPA both shown when available; "—" only if truly absent** |
| 38 | Cadet | Try staff URLs | 403 |
| 39 | Admin | Administration → Backup now, then verify | Encrypted, hash verified |
| 40 | Tech admin | Restore **only into a scratch database** | Original DB untouched |

Record failures with the step number, role, URL, and the API error `code` shown in the toast.
