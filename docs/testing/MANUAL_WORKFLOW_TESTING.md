# Manual workflow testing — owner runbook (empty database)

The normal database `nda_erms` holds **only bootstrap data**: roles, permissions, system settings and six role accounts (`admin`, `dcci`, `examadmin`, `instructor1`, `principal`, `techadmin`). Nothing below is pre-loaded: **you** enter every record. Use your own test values and do not use real cadet personal data on a development machine.

Start: `pnpm dev` → web `http://localhost:5173`, API `:4000`. Do **not** run `pnpm demo:seed` against `nda_erms` (it refuses any database not ending `_demo`). Passwords for the six accounts are the ones you set via `pnpm --filter @nda/api exec tsx src/cli/set-dev-passwords.ts` / bootstrap; they are never written into documents.

Legend — **UI**: use the screen. **API**: no screen yet (Antigravity is to integrate; see `docs/backend/FRONTEND_INTEGRATION_HANDOFF.md`) — use any HTTP client with a signed-in session + `X-CSRF-Token`, or skip and test later.

## A. Setup (role: `admin` Result Admin unless stated)
| # | Role | Screen / route | Action | Expected |
|---|---|---|---|---|
| 1 | admin | `/login` | Sign in; change password if forced | Dashboard `/dashboard` loads; KPIs show 0 or "—", never invented numbers |
| 2 | admin | `/admin/roles` | Open Roles & Permissions | Live matrix (9 roles, 63 permissions) |
| 3 | admin | `/academics/semesters` | Create Academic Year and Semester | Listed; audit event written |
| 4 | admin | `/academics/streams`, `/academics/courses` | Create Stream, then Course | Listed |
| 5 | admin | `/academics/squadrons` | Create Squadrons | Listed |
| 6 | admin | `/academics/classes` | Create Class Groups (course + semester) | Listed |
| 6a | admin | `/academics/departments` | Create Departments (code, name). **Do this before Subjects** (department is optional on a subject but needed to group/filter) | Listed with usage counts (subjects/faculty); duplicate code → 409; deactivate instead of delete |
| 7 | admin | `/academics/subjects`, `/academics/curriculum` | Create Subjects; create a DRAFT Curriculum with credits; confirm it when correct | Frozen after confirmation |
| 8 | admin | `/academics/subjects` or **API** `/masters/subjects/import/*` | (Optional) bulk-import subjects with CSV | UI may not exist yet; preview shows row errors; commit only after explicit action |
| 9 | admin | `/cadets/new` | Add a cadet (Academy No., name, DOB; Hindi name optional) | Saved; Devanagari renders |
| 10 | admin | `/cadets/import` | Bulk-import cadets (CSV) → preview → commit | Bad rows block commit |
| 11 | admin / examadmin | `/cadets?tab=classes` | Allot cadets to classes manually (reason required). Automatic rules: **no rule ships** — enter an NDA-approved rule first; without a confirmed rule the engine is policy-blocked | History recorded |
| 12 | admin | `/faculty` | Create faculty; provision a login if needed | Temporary password shown once |
| 13 | admin | **API** `/faculty/import/*` | (Optional) bulk-import faculty (CSV) | No login accounts are created by import |
| 14 | admin | `/faculty/assignments`, `/faculty/classes` | Assign faculty to subject/class | Listed |

## B. Examinations and marks
| # | Role | Screen / route | Action | Expected |
|---|---|---|---|---|
| 15 | examadmin | `/examinations/types` | Create examination types | Listed |
| 16 | examadmin | `/examinations/assessments` | Create assessments (max marks, weightage); open | Status OPEN |
| 17 | examadmin | `/examinations/schedules` or **API** `/examination-schedules/import/*` | Create schedules (or CSV-import) | Imported schedules are unpublished |
| 18 | instructor | `/marks/entry` | Enter marks for an **assigned** assessment | Draft saved |
| 19 | instructor | `/marks/entry` → "Bulk Upload (CSV)" | Download template → fill → preview → commit | Preview token valid 30 min; bad rows block commit |
| 20 | instructor | `/marks/submissions` | Submit marks | Locked for editing |
| 21 | another instructor | `/marks` | Open that assessment | Not listed / 403 |
| 22 | admin | `/marks/corrections` | Correct a mark with a reason | Audit shows old/new |

## C. Grading, results, moderation, publication
| # | Role | Screen / route | Action | Expected |
|---|---|---|---|---|
| 23 | admin | `/results/grading` | Create a DRAFT grading policy **from the NDA-approved document** (bands, grade points, rounding) | Saved as DRAFT; invalid bands rejected |
| 24 | admin | `/results/grading` | Confirm the policy (reason required) | CONFIRMED; immutable once confirmed or used |
| 25 | admin | `/results/grading` | Assign the policy to a scope | Listed |
| 26 | admin (compiler) | `/results/compile` | Validate then Compile | Run COMPILED; incomplete/withheld flagged |
| 27 | admin | `/results/review` | Reconcile / review | Differences explained |
| 28 | admin | `/results/withheld` | Withhold a cadet with a reason | Excluded from publication |
| 29 | admin | `/moderation/queue` | Request moderation | Run → MODERATION_PENDING |
| 30 | principal / dcci | `/moderation/pending` | Decide: NO_CHANGE / REFER_BACK / REJECT_REQUEST | Requester cannot decide own request |
| 31 | admin → principal | **API** `/moderation/requests/:id/adjustments`, `/moderation/adjustments/*` | (Optional) propose an adjustment (admin); approve (dcci); apply (principal) | Apply returns `409 POLICY_BLOCKED` until `PUT /moderation/policy` records the authority; certificate key stays 501 |
| 32 | principal | `/results/approval` | Approve | Compiler cannot approve own run |
| 33 | admin | `/results/publication` | Publish | Immutable version; withheld cadets excluded |
| 34 | admin | change a mark → recompile | Old run marked stale | Must recompile |
| 35 | admin → principal → admin2 | **API** `/results/corrections*` | (Optional) amend a published result: request (admin) → decide (principal) → apply with a newer publication (another result admin) | Never edits in place |

## D. Reports, documents, portal, operations
| # | Role | Screen / route | Action | Expected |
|---|---|---|---|---|
| 36 | admin | `/reports/centre`, `/reports/cadet-performance`, `/reports/squadron-merit`, `/reports/course-summary` | Generate each report, all formats | Correct file types |
| 37 | admin | `/reports/torch-list` | Open | Shows "policy blocked" (501) — expected until NDA supplies the policy |
| 38 | admin | `/documents/registers`, `/documents/tabulation`, `/documents/marks-register`, `/documents/transcript` | Generate PDF/DOCX | "Template pending NDA approval" notice present; `X-Document-Sha256` header |
| 39 | admin | open a generated PDF containing a Hindi name | Verify Devanagari glyphs, conjuncts (क्ष, त्र, ज्ञ, श्र) and mixed English+Hindi cells | No boxes/missing glyphs |
| 40 | admin | **API** `/annexures` | (Optional) upload a PDF/PNG/JPEG ≤10 MB, replace it (new version), download | Checksum header; no server path shown |
| 41 | admin | `/cadets/:id` → portal account | Provision cadet portal login | Forced password change |
| 42 | cadet | `/cadet-portal` | Sign in | Own published result only; **Term SGPA and CGPA both shown when they exist, "—" only if truly absent** |
| 43 | cadet | staff URLs (e.g. `/cadets`, `/admin/users`) | Try them | 403 / redirected |
| 44 | techadmin | `/admin` → Backups | Backup now, then verify | Encrypted; verification OK |
| 45 | techadmin | terminal | Rehearse restore **only into a scratch DB**: `DATABASE_URL=<db url> pnpm --filter @nda/api rehearse:backup` | "REHEARSAL PASSED"; original untouched; restore over the live DB is refused without `--replace-live-database` |

Record failures with the step number, role, URL, and the API error `code` shown in the toast. Steps marked **API** need no screen to be correct; treat a missing screen as "awaiting frontend", not a backend defect.


## E. Dependency chain, prerequisites and negative tests
Do the steps in this order; each needs the ones above it. "Negative" = try it and confirm it is refused (this is how you verify the backend, not just the screen).

| Step(s) | Needs first | Required fields | Negative test (expected) | Verify by |
|---|---|---|---|---|
| 3 Year/Semester | – | label, start/end date; semester number | Same semester number twice in one year (409) | list + Audit (`/admin/audit`) |
| 4 Stream → Course | – | code, name; course optionally linked to **one** stream | Duplicate code (409). Multi-stream course is **not supported** (decision #1 pending) | list |
| 5 Squadrons | – | code, name | Duplicate code (409) | list |
| 6 Classes | Course, Semester | code, name, course, semester | Course that does not exist → refused | list |
| 6a Departments | – | code, name | Duplicate code (409); no delete button/route (deactivate only) | list counts |
| 7 Subjects + Curriculum | Stream, Semester, (Department) | subject code/name; curriculum stream+label; each row semester+subject+**credits** | Same subject twice in a curriculum (409); credits ≤ 0 (400); edit after **Confirm** (409 `CURRICULUM_FROZEN`); confirm an empty curriculum (422). A subject shows **"not mapped"**, never 0 credits | curriculum detail shows credits per semester |
| 9–11 Cadets, allotment | Course, Class, Squadron | academy no., name | Duplicate academy no.; allot with no reason; allot to a class of another course (refused) | `/cadets?tab=classes` history |
| 11 Automatic allotment | a CONFIRMED allotment rule (**enter it from the NDA instruction; none ships**) | rule: class, priority, optional capacity/squadrons; confirm needs authority text and a **different** user than the author | Preview with no rule → "Policy Configuration Required"; commit a DRAFT-rule preview (refused) | run history |
| 12–14 Faculty + assignments | Subject, Class | employee no., name | Instructor assigned to class A cannot open class B marks | `/marks` list |
| 15–17 Exam types, assessments, schedules | Subject, Class, Semester | title, max marks, weightage (**sum ≤ 100** per subject/class/semester) | Weightage total > 100 (422 `WEIGHTAGE_EXCEEDED`); schedule clash | list |
| 18–20 Marks | open assessment, assigned instructor | marks 0..max, or AB/ATC | negative / above-max / 3 decimals beyond precision (refused); edit after submit (refused); CSV with unknown academy no. or bad row (preview blocks commit) | entry progress panel; Entry Audit History |
| 22 Correction | submitted/locked marks | reason | correction without reason (refused) | audit old/new |
| 23–25 Grading policy | NDA-approved document | bands, rounding, authority text | overlapping/gapped bands (422 `POLICY_INVALID`); confirm twice; edit after confirm | policy detail |
| 26–28 Compile | confirmed policy, **complete** marks | scope + idempotency key (UI does this) | missing marks → run flagged incomplete (never a misleading full result); no policy → refused; relative mode → blocked | validation report |
| 29–32 Moderation/approval | compiled run | rationale; approver ≠ compiler | approve own compile (403); apply an adjustment with no policy authority set (409 `POLICY_BLOCKED`) — **do not set the authority unless NDA has told you the value** | adjustments list |
| 33–35 Publish/amend | approved run | – | publish twice (no duplicate); amend without a **newer** published version (409 `NOT_A_NEWER_VERSION`) | portal shows newest only |
| 42 Cadet portal | published, not withheld | – | another cadet's id; unpublished/withheld (not visible) | portal |
| 44–45 Backup | – | – | backup is encrypted; restore only into a scratch DB (the live DB is refused) | verification message lists tables, rows and **annexure files** |

Known limitations to expect (not bugs): Certificate Key signing is blocked (501); Torch List / Best-5 / Migration Certificate / ADBD blocked; documents carry "TEMPLATE PENDING NDA APPROVAL"; the three CSV importers (faculty, subject, schedule), adjustments, amendments and annexures have **no screen yet** (use the API contracts in `docs/backend/FRONTEND_INTEGRATION_HANDOFF.md`); XLSX import is not offered.

## F. Starting and restarting the application (exact commands)
- Normal development stack (API :4000 + web :5173, database `nda_erms`, auto-reload): `pnpm dev` from the repository root. The API runs under `tsx watch`, so a saved backend change restarts it by itself; check with `curl http://localhost:4000/api/v1/health`.
- **Find who owns the API port:** `netstat -ano | findstr :4000`, then in PowerShell `Get-CimInstance Win32_Process -Filter "ProcessId=<pid>" | Select CommandLine` — the command line must point at this repository. Stop only that process (and the `pnpm dev` that launched it), then run `pnpm dev` once. Never run two API instances against the same database.
- Apply new migrations to the working database (additive, forward-only; never `reset`): `pnpm db:migrate` (equals `prisma migrate deploy`). Check: `pnpm --filter @nda/api exec prisma migrate status --schema ../../prisma/schema.prisma` → "Database schema is up to date".
- Confirm new routes are live (they must answer **401**, not 404, without a session): `moderation/policy`, `annexures`, `faculty/import/spec`, `results/corrections`.
- Production-style run: `pnpm build` then `pnpm --filter @nda/api start`.
- Demo stack on a separate database/ports (never touches your data): `pnpm dev:demo` (API :4100, web :5174).


## Result review chain closeout (19 Dec 2026)
- Implemented the enforced verification → Principal → DCCI → publication chain (see `docs/backend/RESULT_REVIEW_CHAIN.md`): API `POST /results/:id/stages`, chain/timeline/cadet/subject/grade-sheet/summary endpoints, `USE_REVIEW_STAGES`, `REVIEW_CHAIN_INCOMPLETE`, `SCOPE_MISMATCH`.
- Web: Result Batch workspace (`/results/batch/:runId`), grouped metrics, filterable/paginated Results Overview, dependent Compile scope selects with NOT CHECKED readiness, publication confirmation, moderation empty-state wording.
- Verified: API suite (269 tests incl. 7 new), web 22, permissions 4, academic-domain 31, tsc, `vite build`, browser UAT on `nda_erms_e2e9_test` (23/23).
- Not done / open: Result Access Keys page redesign (file currently being edited by another agent), reconciliation workflow for ENROLLMENT_MISSING / NO_FACULTY_ASSIGNMENT, withheld/amendment management UI, Compilation History snapshot drill-down, grading-policy band editor completeness review, responsive 390×844 pass, key-issuance bulk semantics. Classification: backend verified; frontend partially pending.
- Live `nda_erms` was not modified (no migration, no writes).
