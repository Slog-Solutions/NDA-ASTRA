# Requirements Traceability (refreshed 2026-12-17)

> **Source caveat.** The "two pages of original NDA requirements" referred to in the brief were never present in any session (pending decision #23). Rows are derived from the foundation brief, the two completion directives and the implemented modules. When the original pages arrive, re-map each line; nothing below should be read as an NDA-signed requirement.

## Status vocabulary (used strictly)
- **IV** — Implemented and verified: code exists **and** an automated test or an executed check in this repo exercises it.
- **IF** — Implemented, awaiting frontend integration: backend verified, no UI uses it yet.
- **IM** — Implemented, awaiting manual acceptance by the owner (runbook: `docs/testing/MANUAL_WORKFLOW_TESTING.md`).
- **P** — Partially implemented (stated precisely).
- **BP** — Blocked by official NDA policy (infrastructure present where stated; the specific operation is refused with a machine-readable code).
- **BX** — Blocked by external integration or hardware.
- **NI** — Not implemented. A database table alone is **not** a feature.

Frontend column: *browser-verified* = covered by `docs/FRONTEND_VERIFICATION_MATRIX.md` (Antigravity-owned); *awaiting* = backend only.
Test files are in `apps/api/tests/` unless noted: `api`, `integration`, `spec`, `phase2`, `workflow`, `marksImport`, `bulkImports`, `moderationFlow`, `securityRegression`, `handoff`; `src/documents/render.test.ts`; `packages/academic-domain/src/index.test.ts`.

| ID | Requirement | Status | Backend source | DB models | Endpoints | Automated tests | Frontend | Manual acceptance | Policy dependency |
|---|---|---|---|---|---|---|---|---|---|
| R-AUTH-1 | DB-backed login, Argon2id, HttpOnly session, CSRF, lockout, rate limit, idle/absolute expiry, revocation | IV | `modules/auth.ts`, `middleware/`, `security/` | User, Session, LoginAttempt | `/auth/*` | api, spec, securityRegression | browser-verified | steps 1, 36–38 | #20 |
| R-AUTH-2 | Controlled first-run bootstrap, disabled afterwards | P | `cli/bootstrap.ts` | SystemSetting | CLI | – (manual only) | – | step 1 | – |
| R-USER-1 | Create/disable users, reset credentials, revoke sessions | IV | `modules/admin.ts` | User, UserRoleAssignment | `/admin/users*`, `/admin/sessions*` | api, spec | browser-verified | – | – |
| R-USER-2 | Scoped role assignment (limit a role to a class/course) | NI | – | (column only) | – | – | – | – | – |
| R-RBAC-1 | Permission registry shared FE/BE; live matrix | IV | `packages/permissions`, `services/rbac.ts` | Role, Permission, RolePermission | `GET /admin/roles`, `PUT /admin/roles/:id/permissions` | api, phase2 (new-permission grant) | browser-verified | step 2 | #22 |
| R-RBAC-2 | Record-level scope (instructor ↔ class) for cadets, marks, reports | IV | `policies/cadetScope.ts` | FacultySubjectAssignment, FacultyClassAssignment | cadets, marks, reports | api, spec, securityRegression | – | step 20 | #49 |
| R-RBAC-3 | Separation of duties; no privilege escalation; tech admin has no academic powers | IV | `middleware/`, `modules/admin.ts` | – | – | api, securityRegression | – | – | #15, #36 |
| R-CADET-1 | Registry CRUD, search (English/Hindi/father), filters, pagination | IV | `modules/cadets.ts` | Cadet, CadetPersonalDetail | `/cadets*` | spec | browser-verified | step 10 | – |
| R-CADET-2 | Status changes with history | P | `modules/cadets.ts` | CadetStatusHistory | `POST /cadets/:id/status` | spec | browser-verified | – | #12 (academic consequences NI) |
| R-CADET-3 | Sensitive ID encrypted, masked, audited reveal | IM | `modules/cadets.ts` | CadetPersonalDetail | `POST /cadets/:id/reveal-sensitive` | spec (audit, no leak) | – | – | #21 |
| R-CADET-4 | Photo upload/replace with history | IV | `modules/cadetExtras.ts` | CadetPhoto | `/cadets/:id/photo` | spec | – | – | – |
| R-CADET-5 | Cadet bulk import (CSV preview → commit, atomic) | IV | `modules/cadetExtras.ts` | Cadet | `/cadets/import/*` | api | browser-verified | step 11 | – |
| R-ACAD-1 | Streams/courses/years/semesters/classes/squadrons/departments/subjects (no destructive delete) | IV | `modules/masters.ts`, `academicExtras.ts` | see schema | `/masters/*` | spec | browser-verified | steps 3–9 | #1 |
| R-ACAD-2 | Curriculum versions + credits (draft → confirm → frozen) | IV | `modules/academicExtras.ts` | CurriculumVersion, CurriculumSubject | `/masters/curricula*` | spec | browser-verified | step 8 | – |
| R-ACAD-3 | Automatic class allotment (rules, preview, validated commit, history) + manual reassignment with reason | IV (engine) / BP (rules) | `modules/allotment.ts`, `services/allotment.ts`, `cadets.ts` | AllotmentRule, AllotmentRun, CadetClassAllocation | `/allotment/*`, `POST /cadets/:id/allocate` | integration (allotment planner + API tests) | browser-verified | step 12 | #6, #37 — **no rule ships**; with no confirmed rule the engine is policy-blocked |
| R-FAC-1 | Faculty registry, department/subject/class assignments, login provisioning | IV | `modules/faculty.ts` | Faculty, FacultySubjectAssignment, FacultyClassAssignment | `/faculty*` | spec, integration | browser-verified | steps 13–14 | #41 |
| R-FAC-2 | **Faculty bulk import** (CSV; preview token; atomic; no accounts created) | IF | `modules/bulkImports.ts`, `services/csvImport.ts` | Faculty | `/faculty/import/{spec,template,preview,commit}` | bulkImports | awaiting | – | – |
| R-ACAD-4 | **Subject bulk import** (+ optional DRAFT-curriculum mapping) | IF | `modules/bulkImports.ts` | Subject, CurriculumSubject | `/masters/subjects/import/*` | bulkImports | awaiting | – | – |
| R-EXAM-1 | Exam types, assessments, max marks, weightage, windows, status machine, amendments | IV | `modules/examinations.ts` | ExaminationType, Assessment, AssessmentAmendment | `/examinations/*`, `/assessments/*` | phase2, spec | browser-verified | steps 15–16 | #19, #30 |
| R-EXAM-2 | Schedules (draft/publish, clash detection) | IV | `modules/examinations.ts` | ExaminationSchedule | `/examination-schedules*` | phase2, integration | browser-verified | – | #42 |
| R-EXAM-3 | **Examination schedule bulk import** (CSV; IST; clash/assessment validation; unpublished on import) | IF | `modules/bulkImports.ts` | ExaminationSchedule | `/examination-schedules/import/*` | bulkImports | awaiting | – | no scheduling rule invented |
| R-MARK-1 | Instructor entry, draft, validation, absentee/ATC, submit | IV | `modules/marks.ts`, `marksWork.ts` | MarksEntry, MarksSubmission, AbsenteeRecord | `/marks/assessments/:id/*` | api, phase2 | browser-verified | steps 17, 19 | #5, #24, #25 |
| R-MARK-2 | Optimistic concurrency; all-or-nothing batches | IV | `modules/marks.ts` | MarksEntry.version | `PUT …/entries` | api, phase2 | – | – | – |
| R-MARK-3 | **Marks bulk import** hardened (HMAC expiring user-bound token; re-validation at commit; concurrency; lock/assignment/state re-checks) | IV (API) | `modules/marks.ts` | MarksEntry, MarksAuditLog | `/marks/assessments/:id/import/*` | marksImport (16 tests) | browser-verified | step 18 | – |
| R-MARK-4 | Corrections keep original, reason, audit; optional approval; blocked after publication | IV | `modules/marks.ts` | MarksCorrection | `/marks/corrections*` | api, workflow | browser-verified | step 22 | #14 |
| R-MARK-5 | Locks (all scopes, scheduled, approval ref, race guard) | IV | `modules/marksWork.ts` | MarksLock | `/locks*` | api, phase2 | browser-verified | – | #29 |
| R-MARK-6 | Reconciliation / exception reports for marks | P | `modules/reports.ts` | – | absentee report, audit viewer | phase2 | browser-verified | – | – |
| R-POL-1 | Grading policy: draft → bands/grade points/rounding → validation → versioned confirmation → retire; immutable once confirmed or used; per-scope/subject assignments; DEMO never confirmable | IV | `modules/policies.ts`, `services/resultEngine/policies.ts` | AcademicPolicy, PolicyVersion, GradeBand, GradingPolicyAssignment | `/grading-policies/*` | phase2 (bands, versions, immutability, assignments, refs), api | browser-verified | steps 23–25 | #2 — **no NDA policy is shipped; the owner enters it** |
| R-POL-2 | Credit rules | P | `curricula` + compile | CurriculumSubject | curricula | spec, phase2 | browser-verified | – | #2 |
| R-RES-1 | Policy-driven calculation, exact decimals, snapshot hash, idempotent runs, stale detection | IV (absolute mode) | `services/resultEngine/*` | ResultCompilationRun, SubjectResult, SemesterResult, CumulativeResult | `/results*` | phase2, workflow, domain tests | browser-verified | steps 26–27, 32 | #3, #4, #33, #34 |
| R-RES-2 | No finalisation under unconfirmed policy; approver ≠ compiler | IV | `modules/results.ts`, `lifecycle.ts` | ResultApproval, ResultStateTransition | `…/advance` | phase2, workflow, moderationFlow | browser-verified | step 30 | #15, #36 |
| R-RES-3 | Publication: immutable versions, supersession, withheld excluded | IV | `modules/results.ts` | ResultPublication, ResultPublicationVersion, ResultWithholdingReason | `…/advance`, `/withhold` | phase2, workflow, securityRegression | browser-verified | steps 28, 31 | #13 |
| R-RES-4 | Relative grading | BP | `academic-domain` (architecture only) | – | – | phase2 (structured refusal) | – | – | #3, #32 |
| R-RES-5 | SGPA/CGPA snapshot at publication; portal shows real SGPA, never substitutes CGPA | IV | `modules/results.ts`, `cadetExtras.ts` | ResultPublicationVersion.payload | `GET /portal/results` | workflow (SGPA regression) | awaiting populated-data testing | step 37 | #4, #38 |
| R-MOD-1 | Moderation request/decision recording | IV | `modules/moderation.ts` | ModerationRequest, ModerationDecision | `/moderation/requests*` | phase2, workflow, moderationFlow | browser-verified | step 29 | #7 |
| R-MOD-2 | **Moderation adjustments**: propose (originals captured, annexures), SoD review, **apply through the engine** (band, SGPA, CGPA recomputed), duplicate/concurrent-apply prevention, history | IF (infrastructure) / BP (application) | `modules/moderationAdjustments.ts` | ModerationAdjustment | `/moderation/adjustments*`, `/moderation/requests/:id/adjustments`, `/moderation/policy` | moderationFlow (11 tests) | awaiting | – | #7, #39 — application returns `409 POLICY_BLOCKED` until a moderation policy authority is recorded; **no formula, cap or approval rule is invented** |
| R-MOD-3 | Certificate Key / HSM signing | BX + BP | `moderation.ts` (fail-closed 501) | (outcome only) | `POST /moderation/certificate-key/verify` | workflow (501) | browser-verified (blocked state) | – | #8, #45 |
| R-MOD-4 | DCCI advisory board record | P | `moderation.ts` | AdvisoryBoardRecord | `/moderation/advisory-board` | – | – | – | #39 (workflow beyond minutes is NI) |
| R-AMD-1 | **Amendment of published results** — request (originals captured), SoD decision, apply by linking a newer PUBLISHED version; never overwrites | IF | `modules/moderation.ts` (`/results/corrections*`) | ResultCorrectionRequest | `/results/corrections*` | moderationFlow (negative paths); **positive apply path not automated** | awaiting | – | – |
| R-ANX-1 | **Annexure storage** — local disk, type+magic validation, 10 MB cap, SHA-256, versions, scoped access, audited, integrity-checked download | IF | `modules/annexures.ts` | AnnexureFile | `/annexures*` | moderationFlow | awaiting | – | – |
| R-PUB-1 | Cadet result portal (own published results only) | IV (internal LAN) | `modules/cadetExtras.ts` | ResultPublicationVersion | `/portal/results`, `/cadets/:id/portal-account` | workflow, securityRegression | awaiting populated-data testing | steps 36–38 | #17, #40 — external publication NI |
| R-REP-1 | Reports (cadet/squadron/course/subject, merit, end-of-term, absentee, failure, low-CGPA, withheld, demographics, history) | IV | `modules/reports.ts` | – | `/reports/:code` | workflow, spec | browser-verified | step 33 | #11 (Best-5), #10 (Torch) → BP |
| R-REP-2 | Exports PDF/XLSX/DOCX/HTML/CSV | IV | `documents/render.ts` | ReportGenerationJob | `?format=` | workflow, render | browser-verified | step 33 | – |
| R-DOC-1 | Marks/grades/tabulation registers, transcript, dossier (versions + SHA-256), provisional-template notice | IV | `modules/documents.ts` | GeneratedDocument, CadetDossier | `/documents/*` | workflow | browser-verified | step 34 | #16 (official templates) |
| R-DOC-2 | Migration certificate, ADBD papers | BP | – | – | `GET /documents` (blocked entries) | – | browser-verified (blocked state) | – | #9, #16 |
| R-LANG-1 | Hindi/Devanagari in PDFs (visually verified), HTML (embedded font), DOCX/XLSX/CSV | IV (PDF/HTML); IM (DOCX/XLSX in Word/Excel) | `documents/render.ts` | – | – | render (8 tests) + visual inspection (see readiness report) | – | step 35 | – |
| R-NET-1 | IP-restricted login rules | IM | `modules/operations.ts` | TrustedNetworkRule | `/admin/network-rules` | – | browser-verified | – | #44 (MAC binding NI) |
| R-AUD-1 | Append-only transactional audit | IV | `services/audit.ts` | AuditEvent, MarksAuditLog | `/admin/audit-events` | spec, phase2 | browser-verified | – | – |
| R-BAK-1 | Encrypted, verified backups; tested restore | IV (software) / BX (production hardware) | `services/backup.ts`, `cli/restore.ts`, `cli/backup-rehearsal.ts` | BackupRecord | `/admin/backups*` | workflow; rehearsal run (see readiness report) | browser-verified | steps 39–40 | #46 |
| R-INT-1 | Adapters for E-Dossier / Reception / legacy | BX | `integrations/`, `modules/operations.ts` | IntegrationEvent | `/admin/integrations*` | integration | browser-verified | – | #18, #48 |
| R-OFF-1 | Runs fully offline (no CDN/fonts/telemetry) | IV | `infra/scripts/offline-check.mjs` | – | – | static check + **runtime browser test with all non-local hosts unresolvable** | – | – | – |
| R-OPS-1 | Test-DB safety guard; main-only git policy; atomic path-scoped commits | IV | `tests/setup-db-guard.ts`, `infra/scripts/git-commit-safe.mjs` | – | – | guard exercised (refuses `nda_erms`) | – | – | – |
