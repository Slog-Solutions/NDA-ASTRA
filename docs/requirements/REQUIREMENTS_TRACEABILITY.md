# Requirements Traceability

> **Source caveat.** The brief says two pages of original NDA requirements were supplied in the conversation. They were not present, so every row below is derived from the foundation brief (Master Prompt 00). When the original pages are provided, re-map each line to its original wording and add anything missing.

Status key: **Done** = implemented + tested · **Partial** = backend or schema only · **Schema** = tables exist, no workflow · **Planned** = not started.

| ID | Requirement (from brief) | Module | Role | Entities | API | UI | Status | Tests | Open question |
|---|---|---|---|---|---|---|---|---|---|
| R-AUTH-1 | Real DB-backed login, Argon2id, HttpOnly session, CSRF, lockout, rate limit | Auth | all | User, Session, LoginAttempt | `POST /auth/login` `/logout` `/me` `/change-password` | Login (other session) | **Done** | api.test auth block | #20 |
| R-AUTH-2 | Controlled first-run bootstrap, disabled afterwards | Auth | Result Admin | SystemSetting | CLI `pnpm bootstrap` | – | **Done** (manual verify) | – | – |
| R-AUTH-3 | No enumeration; session rotation | Auth | all | LoginAttempt | login | – | **Done** | identical-response test | – |
| R-USER-1 | Create/disable/reactivate users, reset credentials, revoke sessions, scope | Admin | Result Admin, Tech Admin | User, UserRoleAssignment | `/users*`, `/sessions/:id/revoke` | Planned | **Partial** (scoped role assignment is schema-only) | role-grant test | – |
| R-RBAC-1 | Role + permission registry shared FE/BE | RBAC | all | Role, Permission, RolePermission | `/roles` | Matrix page planned | **Done** | permissions.test | #22 |
| R-RBAC-2 | Record-level scope (faculty ↔ subject ↔ class) | Marks | Instructor | FacultySubjectAssignment | marks routes | – | **Done** | scope tests | – |
| R-RBAC-3 | Separation of duties; no privilege escalation | RBAC | Tech Admin | – | `PUT /users/:id/roles` | – | **Done** | SoD tests | – |
| R-CADET-1 | Cadet registry CRUD, search, filters, Hindi name | Cadets | Result Admin | Cadet, CadetPersonalDetail | `/cadets*` | Planned | **Done** (API) | import + masters tests | – |
| R-CADET-2 | Relegation/resignation/withdrawal with history | Cadets | Result Admin | CadetStatusHistory | `POST /cadets/:id/status` | – | **Done** | – (manual) | #12 |
| R-CADET-3 | Sensitive ID encrypted, masked, audited reveal | Cadets | Result Admin | CadetPersonalDetail | `POST /cadets/:id/reveal-sensitive` | – | **Done** | – | #21 |
| R-CADET-4 | Photo upload / replace | Cadets | Result Admin | CadetPhoto | `POST|GET /cadets/:id/photo` | – | **Done** (API) | photo tests | – |
| R-CADET-5 | Bulk import with preview/validation | Cadets | Result Admin | – | `POST /cadets/import/preview|commit` | – | **Done** (API) | import tests | – |
| R-ACAD-1 | Streams, courses, years, semesters, classes, squadrons, departments, subjects (no destructive delete) | Masters | Exam/Result Admin | see schema | `/academic-streams` … `/subjects` | Planned | **Done** (API) | – | #1 |
| R-ACAD-2 | Credits / curriculum versions | Masters | Exam Admin | CurriculumVersion, CurriculumSubject | – | – | **Schema** (read by compiler) | compile test | – |
| R-ACAD-3 | Class allotment (manual, audited); auto rules | Cadets | Exam Admin | CadetClassAllocation | `POST /cadets/:id/allocate` | – | **Partial** (manual only) | – | #6 |
| R-FAC-1 | Faculty registry + subject/class assignments | Faculty | Result Admin, HoF | Faculty, FacultySubjectAssignment | `/faculty*` | Planned | **Done** (API) | scope tests | – |
| R-EXAM-1 | Exam types, assessments, max marks, weightage, windows, status machine | Exams | Exam Admin | ExaminationType, Assessment | `/examinations/*` | Planned | **Done** — filters by year/course/stream/semester, amendments with history, curriculum check, IST deadlines | phase2 + spec tests | #19 |
| R-EXAM-2 | Schedules (upload/view) | Exams | Exam Admin | ExaminationSchedule | `/examinations/schedules` | – | **Done** (API) — schedules: draft/publish/unpublish, clash detection, reasoned edits (no file upload) | phase2 tests | – |
| R-MARK-1 | Instructor marks entry, draft, validation, absentee/ATC, submit | Marks | Instructor | MarksEntry, MarksSubmission, AbsenteeRecord | `/marks/assessments/:id/*` | Planned | **Done** — work queue, status, draft/submit, absentee/ATC records | phase2 + api tests | #5 |
| R-MARK-2 | Optimistic concurrency, all-or-nothing batches | Marks | Instructor | MarksEntry.version | PUT entries | – | **Done** — atomic compare-and-set + unique constraints; race-guarded locks | concurrency tests | – |
| R-MARK-3 | Administrative marks entry | Marks | Result Admin | – | same endpoint, `marks.enter_admin` | – | **Done** | lock test uses admin path | – |
| R-MARK-4 | Corrections keep original, reason, audit, optional approval | Marks | Result Admin | MarksCorrection | `/marks/corrections*` | – | **Done** — original preserved, optional approval, blocked after publication | phase2 + api tests | #14 |
| R-MARK-5 | Locks: global/assessment/class-subject/user/auto-date, authorised unlock | Marks | Result/Exam Admin | MarksLock | `/marks-locks*` | – | **Done** — 9 scopes, scheduled locks, approval refs, race guard, IST | phase2 locking tests | – |
| R-MARK-6 | Reconciliation / exception reports | Marks | Result Admin | – | – | – | **Partial** — absentee report, marks register, audit viewer + chain verification; reconciliation report not built | – | – |
| R-RES-1 | Policy-driven calculation, versioned policies, snapshot hash, idempotent runs | Results | Result Admin | PolicyVersion, ResultCompilationRun | `/result-compilations` | – | **Done** (absolute) — exact decimals, per-subject policies, effective dates, snapshots, async job | domain (31) + phase2 tests | #2–5 |
| R-RES-2 | Cannot finalize under unconfirmed policy | Results | Principal/DCCI | – | `…/advance` | – | **Done** — approval gates: confirmed policy, no blocking issues, not stale, SoD, optional moderation | phase2 approval tests | #2 |
| R-RES-3 | Lifecycle, approver ≠ compiler, publish snapshot | Results | various | ResultPublication* | `…/advance` | – | **Done** — central lifecycle, immutable transition history, supersession, publication versions | phase2 lifecycle tests | #15 |
| R-RES-4 | Relative grading, CGPA, pass/fail & eligibility rules | Results | – | – | – | – | **Partial** — relative grading: architecture + structured refusal; CGPA computed (repeat rules pending); pass/fail via band flags | domain tests | #3 #4 |
| R-MOD-1 | Moderation + Certificate Key | Moderation | Principal/DCCI | Moderation* | `/moderation/*` | – | **Partial** — decisions recorded; algorithm + Certificate Key blocked (501) | moderation e2e | #7 #8 |
| R-PUB-1 | Cadet result portal (Academy No. + DOB + extra verification) | Portal | Cadet | ResultPublicationVersion | `GET /portal/results`, `POST /cadets/:id/portal-account` | – | **Partial** — internal portal done (cadet accounts, own published results only); external publication blocked | portal isolation test | #17 |
| R-REP-1 | Reports (cadet/squadron/course/subject, merit, torch, best-5, absentee, failure, low-CGPA, withheld, demographics, history) | Reports | Officials | – | `GET /reports/:code` | – | **Done** (16 reports; Best-5 & Torch List blocked by policy) | workflow e2e | #9–11 |
| R-REP-2 | Exports PDF/XLSX/DOCX/HTML, background jobs | Reports | – | ReportGenerationJob | `?format=` | – | **Done** (PDF/XLSX/DOCX/HTML/CSV; synchronous, job row recorded) | render + export tests | – |
| R-DOC-1 | Registers, transcripts, dossiers, annexures | Documents | Result Admin | GeneratedDocument … | `/documents/*` | – | **Partial** — marks/grades/tabulation registers, transcript, dynamic dossier with versions + hashes, all stamped template-pending; migration & ADBD blocked | workflow e2e | #16 |
| R-NET-1 | IP-restricted login | Security | Tech Admin | TrustedNetworkRule | `/network-rules` | – | **Done** (self-lockout guard) | – (manual) | – |
| R-AUD-1 | Append-only audit of critical actions, transactional | Audit | Result/Tech Admin | AuditEvent | `/audit-events` | – | **Done** | audit assertions | – |
| R-BAK-1 | Backups, encrypted, verified restore | Ops | Tech Admin | BackupRecord | `/admin/backups*`, CLI `restore` | – | **Done** (logical engine tested incl. restore rehearsal; pg_dump engine untested) | backup test | – |
| R-INT-1 | Adapters for E-Dossier/Reception/legacy DB | Integrations | Tech Admin | IntegrationEvent | `/admin/integrations*` | – | **Partial** — adapter contract + mock adapters, explicit sync/retry, event log; real interfaces blocked | integration test | #18 |
| R-OFF-1 | Runs with no internet (no CDN/fonts/telemetry) | Platform | – | – | – | – | **Done (static)** — `pnpm offline:check` passes; runtime unplug test is a deployment step | offline-check script | – |
| R-UI-1 | Design system, shell, navigation, command palette, route inventory | Web | all | – | – | – | **Blocked** — see hand-off note (parallel web work) | – | – |
