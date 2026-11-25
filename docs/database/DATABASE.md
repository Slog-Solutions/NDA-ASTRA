# Database design

PostgreSQL (UTF-8 mandatory), Prisma migrations in `prisma/migrations` (additive; apply with `migrate deploy`). ERD and model inventory: [`ERD.md`](ERD.md) (generated). 71 models, 66 foreign keys.

## Principles
- **History is never destroyed.** Master data is deactivated (`active=false`), not deleted; marks corrections, class allocations, faculty assignments, cadet status changes, policy versions and publications are append-only or end-dated.
- **Constraints carry the rules.** Unique: `Cadet.academyNumber`; `MarksEntry(cadetId, assessmentId, attempt)`; `Assessment(subject, class, semester, examType, title)`; `CurriculumSubject(curriculum, semester, subject)`; `PolicyVersion(policy, version)`; `GradeBand(policyVersion, grade)`; `ResultCompilationRun.idempotencyKey`; `SubjectResult(run, cadet, subject)`.
- **Transactions** wrap every multi-step change and write their `AuditEvent` in the same transaction.
- **Concurrency:** `MarksEntry.version` is an optimistic-lock token required on updates.
- **Sensitive data:** `CadetPersonalDetail.aadhaarEnc` is AES-256-GCM ciphertext; only `aadhaarLast4` is queryable.
- **Sessions** store a SHA-256 of the cookie token, never the token.
- **Policies are data:** `PolicyVersion` + `GradeBand` (+ `config` JSON). Statuses `DRAFT/DEMO/CONFIRMED/RETIRED`; only `CONFIRMED` can finalize; `DEMO` can never be confirmed.
- **Reproducibility:** each `ResultCompilationRun` stores the policy version and a SHA-256 over a snapshot of every mark used.

## Mapping from the requested model list
| Requested | Implemented as |
|---|---|
| SubjectCredits | `CurriculumSubject.credits` inside a `CurriculumVersion` (credits are versioned with the curriculum) |
| SubjectAssignments | `FacultySubjectAssignment` (faculty ↔ subject ↔ class, end-dated) |
| AssessmentWeightages / MaximumMarks / SubjectAssessments | columns of `Assessment` (`weightage`, `maxMarks`, subject/class/semester/type) |
| AbsoluteGradeBands | `GradeBand` rows of a `PolicyVersion` (`mode=ABSOLUTE`) |
| RelativeGradingRules | **not modelled beyond `PolicyVersion.mode=RELATIVE` + `config`** — formula undefined by NDA; compile refuses |
| ATCRecords / AbsenteeRecords | `AbsenteeRecord.kind = ABSENT \| ATC` |
| MarksAuditLogs | `AuditEvent` (entityType `Assessment`/`MarksEntry`, before/after) |
| ModerationRecords | `ModerationRequest` + `ModerationDecision` |
| DocumentRecords / GeneratedTranscripts | `GeneratedDocument` (versioned, SHA-256) + `TranscriptRecord` |
| CadetPhotos | `CadetPhoto` (files on disk under `STORAGE_DIR/photos`, history kept) |

## Known modelling limits
- Some actor columns (`assignedById`, `recordedById`, `uploadedById`, …) are plain ids without a foreign key, to keep audit rows valid if a user record is ever archived. Critical ones (marks entry, corrections, locks) have real FKs.
- `UserRoleAssignment.scopeType/scopeId` exist in the schema but **permissions are not yet filtered by them**; record-level scope is derived from faculty assignments instead.
- `ReportGenerationJob` rows are written synchronously (no queue).

## Migrations
1. `20261124104638_init` — full schema.
2. `20261124120000_cadet_portal_user` — `Cadet.userId` (unique FK to `User`) for the cadet result portal.
Create new migrations with `prisma migrate diff … --script` into a new folder (non-interactive) and review before `migrate deploy`.
