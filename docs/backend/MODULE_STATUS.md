# Module-wise completion report

Classification: **V** = fully implemented and verified (automated test executed and passed) · **I** = implemented, not runtime-verified · **P** = partially implemented · **B** = policy-blocked (needs an NDA decision) · **N** = not implemented.

"Verified" means a test in `apps/api/tests` or `packages/*` exercised it against the isolated database `nda_erms_claude_dev`. No browser end-to-end, load, or penetration testing was run. The frontend was type-checked only (`tsc --noEmit`); it was **not** run against the API.

## Backend
| Area | Status | Notes |
|---|---|---|
| Authentication, sessions, lockout, CSRF, forced password change, credential reset | V | `api.test`, `spec.test` |
| RBAC, escalation guard, separation of duties, record scope (faculty/class/subject, cadets) | V | |
| Academic masters (CRUD, active flags, pagination) | V | |
| Curriculum versions, credits (separate from subject and from assessment maximum marks) | V | |
| Cadet registry, Hindi names, status history, photos, import preview/commit | V | |
| Faculty records (all form fields persist), subject/class assignments, history | V | `integration.test` (new fields + PATCH) |
| Examination types, assessments, amendments, weightage guard, schedules, clash detection, removal of drafts | V | |
| Schedule bulk import | N | |
| Marks entry/submit/lock/correct/absentee, optimistic + atomic concurrency, tamper-evident audit | V | `phase2.test` |
| Marks bulk import (with preview) | N | |
| Marks reconciliation report | P | validation report covers missing/unsubmitted; no dedicated reconciliation export |
| Grading policies, versions, bands validation, absolute grading, exact decimals, rounding | V | |
| Relative grading | B | plug-in interface only; no method |
| Absent/ATC treatment | B | policy-defined codes; none shipped |
| Result compilation, validation report, async jobs, staleness, supersession, lifecycle history | V | |
| SGPA / CGPA | P | credit-weighted average implemented and tested; the NDA formula, repeat/backlog rules and whether CGPA is used are **not confirmed**, so results using it are labelled preview unless the policy is CONFIRMED |
| Moderation requests and decisions (recorded, never calculated) | V | |
| Moderation adjustments with preserved originals; Principal/DCCI configurable policy | N | designed in the Phase 3 prompt; schema (`ModerationAdjustment`, `AdvisoryReview`) exists, endpoints not built |
| Certificate Key | B | endpoint returns 501 |
| Publication with versions, withheld exclusion, supersession | V | |
| Publication amendments (apply as a new version) | P | request/approve exists; `ResultAmendment` apply step not built |
| Cadet portal (own published results only) | V | |
| Cadet result retrieval by Academy No. + DOB + access code, external publication boundary | N / B | external access requires written NDA authorisation |
| Reports (cadet/subject/squadron/course/end-of-term/merit/failures/absentees/low-CGPA/withheld/demographics/history) | V | threshold supplied by caller |
| Best-5, Torch list, Weak cadets | B | no selection rule |
| Chart-ready analytics endpoints | N | |
| Documents: marks/grades/tabulation registers, transcript, dossier (PDF/XLSX/DOCX/HTML/CSV) | V (generation) | templates are marked "pending NDA approval"; Hindi glyph rendering not visually inspected |
| Migration print, ADBD | B | |
| Annexure file storage | N | `AnnexureFile` table exists, no endpoints |
| **Automatic class allotment** (rules, preview, exception list, atomic idempotent commit, history kept) | V engine · B rules | `integration.test`; no NDA rule is shipped, preview refuses without rules, commit needs CONFIRMED rules with a cited authority and a second person |
| Manual allocation compatibility checks (course / academic year) | V | |
| Notifications and global search (from real records, permission/scope limited) | V | |
| Backups: manual/scheduled, encrypted, verified, restore rehearsal | V (earlier phase) | not re-run on the Phase 3 schema |
| Integration adapters | B | mock only; no real interface specification |
| Audit log, security events, append-only DB triggers | V | |
| Offline: no CDN, local fonts, no telemetry | I | static scan only; **no disconnected-network runtime test was performed** |
| Production provisioning (separate technical administrator), nginx/TLS | I | scripts exist; not executed here |

## Frontend integration layer (`claude/p0-service-integrity`)
| Area | Status |
|---|---|
| `lib/api.ts`, `AuthContext` session-expiry handling | I (type-checked) |
| marks, examination, faculty, academic, cadet, dashboard services and hooks free of success-on-failure and fabricated data | I (type-checked; no service-level unit tests yet; not run against a live API) |
| Visual components still faking success (`setTimeout`) — 8 files | N (Antigravity; listed in `FRONTEND_INTEGRATION_P0.md`) |

## Technical risks
* The two branches must be merged together; the frontend services call endpoints that exist only on the backend branch.
* Antigravity's `apps/api/src/modules/dashboard.ts` (on `master`) still contains hard-coded fallback numbers (e.g. 2,476 cadets) and unconditional `trust proxy` / missing CSP in `app.ts`; the backend branch replaces these with real queries.
* Compilation runs in-process; a crash marks the job FAILED and does not resume it.
* No load testing: the per-assessment status calls used by the marks status overview are N+1 (capped at 50).
