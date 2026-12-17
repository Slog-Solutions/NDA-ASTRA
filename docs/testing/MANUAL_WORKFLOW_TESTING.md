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
