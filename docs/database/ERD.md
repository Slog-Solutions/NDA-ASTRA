# Entity-relationship diagram (generated)

Source: `prisma/schema.prisma` · 86 models · 75 foreign keys. Regenerate: `node infra/scripts/gen-erd.mjs`.

```mermaid
erDiagram
  Role ||--o{ RolePermission : "roleId"
  Permission ||--o{ RolePermission : "permissionId"
  User ||--o{ UserRoleAssignment : "userId"
  Role ||--o{ UserRoleAssignment : "roleId"
  User ||--o{ Session : "userId"
  AcademicStream |o--o{ AcademyCourse : "streamId"
  AcademicYear ||--o{ Semester : "academicYearId"
  AcademyCourse ||--o{ ClassGroup : "courseId"
  Semester |o--o{ ClassGroup : "semesterId"
  Department |o--o{ Subject : "departmentId"
  AcademicStream ||--o{ CurriculumVersion : "streamId"
  CurriculumVersion ||--o{ CurriculumSubject : "curriculumId"
  Semester ||--o{ CurriculumSubject : "semesterId"
  Subject ||--o{ CurriculumSubject : "subjectId"
  Cadet ||--o{ CadetClassAllocation : "cadetId"
  ClassGroup ||--o{ CadetClassAllocation : "classGroupId"
  AcademicYear ||--o{ CadetClassAllocation : "academicYearId"
  User |o--o{ Cadet : "userId"
  Squadron |o--o{ Cadet : "squadronId"
  AcademyCourse |o--o{ Cadet : "courseId"
  Cadet ||--o{ CadetPersonalDetail : "cadetId"
  Cadet ||--o{ CadetAcademicEnrollment : "cadetId"
  AcademicStream ||--o{ CadetAcademicEnrollment : "streamId"
  Cadet ||--o{ CadetPhoto : "cadetId"
  Cadet ||--o{ CadetSchoolHistory : "cadetId"
  Cadet ||--o{ CadetStatusHistory : "cadetId"
  Cadet ||--o{ CadetDocument : "cadetId"
  Cadet ||--o{ CadetSubjectEnrollment : "cadetId"
  Subject ||--o{ CadetSubjectEnrollment : "subjectId"
  User |o--o{ Faculty : "userId"
  Faculty ||--o{ FacultyDepartment : "facultyId"
  Department ||--o{ FacultyDepartment : "departmentId"
  Faculty ||--o{ FacultyClassAssignment : "facultyId"
  ClassGroup ||--o{ FacultyClassAssignment : "classGroupId"
  Faculty ||--o{ FacultySubjectAssignment : "facultyId"
  Subject ||--o{ FacultySubjectAssignment : "subjectId"
  ClassGroup ||--o{ FacultySubjectAssignment : "classGroupId"
  ExaminationType ||--o{ ExaminationSchedule : "examTypeId"
  Assessment |o--o{ ExaminationSchedule : "assessmentId"
  Subject |o--o{ ExaminationSchedule : "subjectId"
  ClassGroup |o--o{ ExaminationSchedule : "classGroupId"
  Subject ||--o{ Assessment : "subjectId"
  ClassGroup ||--o{ Assessment : "classGroupId"
  Semester ||--o{ Assessment : "semesterId"
  ExaminationType ||--o{ Assessment : "examTypeId"
  PolicyVersion |o--o{ Assessment : "policyVersionId"
  Assessment ||--o{ AssessmentAmendment : "assessmentId"
  Cadet ||--o{ MarksEntry : "cadetId"
  Assessment ||--o{ MarksEntry : "assessmentId"
  User ||--o{ MarksEntry : "enteredById"
  Assessment ||--o{ MarksSubmission : "assessmentId"
  MarksEntry ||--o{ MarksCorrection : "marksEntryId"
  User ||--o{ MarksCorrection : "requestedById"
  User |o--o{ MarksCorrection : "approvedById"
  Assessment |o--o{ MarksLock : "assessmentId"
  User ||--o{ MarksLock : "lockedById"
  User |o--o{ MarksLock : "targetUserId"
  MarksEntry ||--o{ AbsenteeRecord : "marksEntryId"
  AcademicPolicy ||--o{ PolicyVersion : "policyId"
  PolicyVersion ||--o{ GradeBand : "policyVersionId"
  PolicyVersion ||--o{ GradingPolicyAssignment : "policyVersionId"
  Subject |o--o{ GradingPolicyAssignment : "subjectId"
  PolicyVersion |o--o{ ResultCompilationRun : "policyVersionId"
  ResultCompilationRun ||--o{ ResultStateTransition : "runId"
  ResultCompilationRun ||--o{ SubjectResult : "runId"
  Cadet ||--o{ SubjectResult : "cadetId"
  Subject ||--o{ SubjectResult : "subjectId"
  ResultCompilationRun ||--o{ SemesterResult : "runId"
  ResultCompilationRun ||--o{ ResultApproval : "runId"
  ResultCompilationRun ||--o{ ResultPublication : "runId"
  ResultPublication ||--o{ ResultPublicationVersion : "publicationId"
  ResultCompilationRun ||--o{ ResultWithholdingReason : "runId"
  ResultCompilationRun ||--o{ ModerationRequest : "runId"
  ModerationRequest ||--o{ ModerationDecision : "requestId"
  AdvisoryReview ||--o{ AdvisoryReviewDecision : "reviewId"
```

## Model inventory

| Model | Fields | Foreign keys | Unique constraints | Indexes |
|---|--:|--:|--:|--:|
| User | 25 | 0 | 2 | 0 |
| Role | 8 | 0 | 1 | 0 |
| Permission | 4 | 0 | 1 | 0 |
| RolePermission | 4 | 2 | 0 | 0 |
| UserRoleAssignment | 10 | 2 | 0 | 2 |
| Session | 13 | 1 | 1 | 2 |
| LoginAttempt | 6 | 0 | 0 | 2 |
| SecurityEvent | 7 | 0 | 0 | 1 |
| TrustedNetworkRule | 6 | 0 | 0 | 0 |
| AuditEvent | 12 | 0 | 0 | 3 |
| SystemSetting | 5 | 0 | 0 | 0 |
| BackupRecord | 12 | 0 | 0 | 0 |
| IntegrationEvent | 8 | 0 | 0 | 1 |
| IdempotencyKey | 6 | 0 | 0 | 0 |
| AcademicYear | 8 | 0 | 1 | 0 |
| AcademicStream | 8 | 0 | 1 | 0 |
| AcademyCourse | 10 | 1 | 1 | 0 |
| Semester | 11 | 1 | 1 | 0 |
| Squadron | 6 | 0 | 1 | 0 |
| Department | 7 | 0 | 1 | 0 |
| ClassGroup | 14 | 2 | 1 | 0 |
| Subject | 16 | 1 | 1 | 0 |
| CurriculumVersion | 8 | 1 | 1 | 0 |
| CurriculumSubject | 9 | 3 | 1 | 0 |
| CadetClassAllocation | 12 | 3 | 0 | 2 |
| Cadet | 27 | 3 | 2 | 3 |
| CadetPersonalDetail | 8 | 1 | 0 | 0 |
| CadetAcademicEnrollment | 9 | 2 | 0 | 1 |
| CadetPhoto | 10 | 1 | 0 | 1 |
| CadetSchoolHistory | 7 | 1 | 0 | 1 |
| CadetStatusHistory | 9 | 1 | 0 | 1 |
| CadetDocument | 8 | 1 | 0 | 1 |
| CadetSubjectEnrollment | 7 | 2 | 1 | 0 |
| Faculty | 17 | 1 | 2 | 0 |
| FacultyDepartment | 4 | 2 | 0 | 0 |
| FacultyClassAssignment | 9 | 2 | 0 | 1 |
| FacultySubjectAssignment | 10 | 3 | 0 | 2 |
| ExaminationType | 7 | 0 | 1 | 0 |
| ExaminationSchedule | 21 | 4 | 0 | 1 |
| Assessment | 28 | 5 | 1 | 1 |
| AssessmentAmendment | 10 | 1 | 0 | 1 |
| MarksEntry | 17 | 3 | 1 | 1 |
| MarksAuditLog | 21 | 0 | 1 | 2 |
| MarksSubmission | 8 | 1 | 0 | 1 |
| MarksCorrection | 16 | 3 | 0 | 2 |
| MarksLock | 22 | 3 | 0 | 1 |
| AbsenteeRecord | 13 | 1 | 0 | 1 |
| MarksApprovalEvent | 7 | 0 | 0 | 1 |
| AcademicPolicy | 5 | 0 | 1 | 0 |
| PolicyVersion | 19 | 1 | 1 | 0 |
| GradeBand | 8 | 1 | 1 | 0 |
| GradingPolicyAssignment | 12 | 2 | 0 | 1 |
| ResultCompilationRun | 32 | 1 | 1 | 1 |
| ResultStateTransition | 10 | 1 | 0 | 1 |
| SubjectResult | 16 | 3 | 1 | 0 |
| SemesterResult | 6 | 1 | 1 | 0 |
| CumulativeResult | 4 | 0 | 1 | 0 |
| ResultApproval | 7 | 1 | 0 | 0 |
| ResultPublication | 8 | 1 | 0 | 0 |
| ResultPublicationVersion | 6 | 1 | 0 | 1 |
| ResultWithholdingReason | 8 | 1 | 0 | 0 |
| ResultCorrectionRequest | 7 | 0 | 0 | 0 |
| ModerationRequest | 8 | 1 | 0 | 0 |
| ModerationDecision | 7 | 1 | 0 | 0 |
| AdvisoryBoardRecord | 5 | 0 | 0 | 0 |
| CertificateKeyVerificationRecord | 6 | 0 | 0 | 0 |
| ReportTemplate | 5 | 0 | 1 | 0 |
| ReportGenerationJob | 10 | 0 | 0 | 0 |
| GeneratedDocument | 9 | 0 | 0 | 0 |
| CadetDossier | 4 | 0 | 1 | 0 |
| Annexure | 5 | 0 | 1 | 0 |
| TranscriptRecord | 6 | 0 | 0 | 0 |
| MeritListRun | 4 | 0 | 0 | 0 |
| TorchListRun | 4 | 0 | 0 | 0 |
| ADBDPaperRun | 4 | 0 | 0 | 0 |
| ModerationAdjustment | 19 | 0 | 1 | 1 |
| AdvisoryReview | 13 | 0 | 0 | 1 |
| AdvisoryReviewDecision | 7 | 1 | 0 | 1 |
| ResultAmendment | 12 | 0 | 0 | 1 |
| ResultAccessCode | 8 | 0 | 1 | 1 |
| ResultAccessAttempt | 5 | 0 | 0 | 2 |
| CadetDossierSnapshot | 7 | 0 | 1 | 0 |
| ListGenerationRun | 8 | 0 | 0 | 1 |
| AnnexureFile | 14 | 0 | 2 | 2 |
| AllotmentRule | 15 | 0 | 0 | 1 |
| AllotmentRun | 12 | 0 | 0 | 1 |

## Enumerations

- **UserStatus**: ACTIVE, DISABLED, LOCKED, PENDING_PASSWORD_CHANGE
- **CadetStatus**: ACTIVE, RELEGATED, RESIGNED, WITHDRAWN, PASSED_OUT
- **MarkStatus**: DRAFT, SUBMITTED, LOCKED
- **AssessmentStatus**: PLANNED, OPEN, CLOSED, LOCKED, CANCELLED
- **LockScope**: GLOBAL, ASSESSMENT, CLASS_SUBJECT, USER, ACADEMIC_YEAR, COURSE, SEMESTER, SUBJECT, CLASS
- **CorrectionStatus**: PENDING, APPROVED, REJECTED, APPLIED
- **PolicyKind**: GRADING, PASS_FAIL, ROUNDING, CREDIT, ELIGIBILITY, MODERATION
- **PolicyStatus**: DRAFT, DEMO, CONFIRMED, RETIRED
- **CompilationState**: DRAFT_MARKS, SUBMITTED, VALIDATED, LOCKED, PRELIMINARY, UNDER_REVIEW, MODERATED, APPROVED, PUBLISHED, FAILED, PENDING, VALIDATING, VALIDATION_FAILED, COMPILING, COMPILED, MODERATION_PENDING, SUPERSEDED
- **ModerationStatus**: REQUESTED, UNDER_REVIEW, DECIDED, REJECTED
- **JobState**: QUEUED, RUNNING, SUCCEEDED, FAILED, CANCELLED
- **ScopeType**: NONE, COURSE, CLASS_GROUP, SUBJECT, SQUADRON, DEPARTMENT
- **AbsenceKind**: ABSENT, ATC
- **EnrollmentState**: ACTIVE, COMPLETED, WITHDRAWN
