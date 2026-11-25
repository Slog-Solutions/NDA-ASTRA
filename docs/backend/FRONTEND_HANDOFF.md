# Frontend handoff — Phase 2 (examinations, marks, grading, results)

Read first: `API_CONTRACTS.md` (auth, CSRF, errors, scope rules) · `ROUTE_INDEX.md` (all 166 endpoints, generated) · `EXAMPLES.md` (real responses) · `MARKS_WORKFLOW.md` · `RESULT_ENGINE.md` · `GRADING_POLICIES.md`.
Base `/api/v1` (alias `/api`). Resource aliases from the API spec also work: `/examination-types`, `/assessments`, `/examination-schedules`, `/assessment-weightages`, `/subject-credits`, `/grading-policies`, `/result-compilations`, `/marks/locks`.

## ⚠ Changes from Phase 1 (adjust any code already written against the old API)
| Before | Now |
|---|---|
| `POST /results` returned `{run, replayed}` and `422` for any blocked run | returns `{runs[], skipped[], run?, replayed?}`; `201` created, `200` replay, `202` async; `422` only when **every** new run was blocked (`POLICY_CONFIGURATION_REQUIRED` / `COMPILATION_BLOCKED`, details in `error.details.runs`). Always read `runs[i].state`. |
| run states `PRELIMINARY`, `MODERATED`, `LOCKED`… | `PENDING VALIDATING VALIDATION_FAILED COMPILING COMPILED UNDER_REVIEW MODERATION_PENDING APPROVED PUBLISHED SUPERSEDED FAILED` |
| `run.policyVersion` always present | `policyVersionId` is optional (default policy); use `run.allPoliciesConfirmed` / `provisional` and `GET /results/:id` → `policies[]` |
| moderation decision → `MODERATED` | back to `UNDER_REVIEW` (or `COMPILED` for refer-back); `MODERATION_PENDING` while a request is open |
| `POST /examinations/schedules` end-before-start → `400` | `422 SCHEDULE_WINDOW` |
| absentees counted as incomplete only inside the compiler | explicit `AbsenteeRecord` resolution workflow + `ABSENCE_UNRESOLVED` issue |
| dates in UTC only | every deadline/timestamp also has `<field>Ist` |
| `PATCH /examinations/assessments/:id` could not change marks/weights | `maxMarks`/`weightage` change via `POST …/amendments`; `PATCH` returns `409 USE_AMENDMENT` |

## Display rule for times
Show the `…Ist` strings. When **sending** a date/time without a zone, the server reads it as IST; with `Z`/`±hh:mm` it is exact. A date picker should send `YYYY-MM-DDTHH:mm` (IST) or a full ISO instant.

## Screens → endpoints

### Instructor — marks entry
1. **Work queue** `GET /faculty/marks-work[?openOnly=true]` → rows with `rosterSize, entered, drafts, submitted, missing, lock{locked,source,reason}, nextAction, entryClosesAtIst`. `nextAction`: `ENTER_MARKS | READY_TO_SUBMIT | SUBMITTED | LOCKED | NOT_OPEN`.
2. **Grid** `GET /marks/assessments/:id/roster` → `rows[{cadet, entry:{marks,isAbsent,isAtc,status,version}|null}]`, `canEnter`, `lock`, `assessment.maxMarks`. Disable inputs when `canEnter=false` and show `lock.reason` — **but still handle 423/409 from the server**.
3. **Save** `PUT /marks/assessments/:id/entries {entries:[{cadetId, marks|null, isAbsent, isAtc, expectedVersion?}]}` (≤500). Send `expectedVersion` for every row that has an `entry.version`. Replace local versions with the returned `saved[].version`.
   * `409 ROW_ERRORS` → `error.details[]` = `{cadetId, code, message}`; mark those rows, keep the user's other edits, nothing was saved.
   * `423 LOCKED` → `details.source` says which scope; `STALE_VERSION` → reload the roster and merge.
   * Never discard unsaved edits on error; warn on navigation with unsaved changes.
4. **Submit** `POST …/submit {note?}` → `422 MISSING_MARKS` with `details[]` = cadets still blank. After success rows are `SUBMITTED` (read-only; corrections only).
5. **Status header** `GET …/status` → counts, `missing[]`, `unresolvedAbsentees`, `submittedAtIst`, `lock`.
6. **History** `GET /marks/audit?assessmentId=` (per-cadet previous/new values, actor, reason) and `…/submissions`.

### Result Admin — marks administration
* Administrative entry: same endpoints (needs `marks.enter_admin`; bypasses assignment and entry window, **not locks**).
* **Corrections** `POST /marks/corrections` (reason ≥10), list `GET /marks/corrections?status=`, decide `POST …/:id/decide` (different user).
* **Locks** `GET /marks/locks?active=true`; create `POST /marks/locks {scope, ids…, reason, approvalRef?, effectiveFrom?}`; unlock `POST …/:id/unlock {reason, approvalRef?}`. Scopes: `GLOBAL ACADEMIC_YEAR COURSE SEMESTER SUBJECT CLASS CLASS_SUBJECT ASSESSMENT USER`.
* **Absentees** `GET /marks/absentees?status=PENDING` → `POST …/:id/resolve {treatmentCode, note}`. `501 POLICY_BLOCKED` ⇒ show "NDA has not configured absentee treatment codes yet"; `422 UNKNOWN_TREATMENT.details.allowed` lists valid codes.
* **Audit viewer** `GET /marks/audit` + integrity badge from `GET /marks/audit/verify?scopeKey=<assessmentId>` → `{ok, checked, brokenAtSeq?}` (needs `audit.read`).

### Exam Admin — configuration
* Types: `/examination-types` (CRUD-lite: list/create/PATCH `active`).
* Assessments: `GET /examinations/assessments?academicYearId&courseId&streamId&semesterId&classGroupId&subjectId&examTypeId&status&q&page` — each row carries `classGroup.course.stream`, `semester.academicYear`, `examType`, `subject`, `policyVersion`. Detail `GET …/:id` adds `amendments[]`, `inUse`, `marksEntries`. Create `POST` (`SUBJECT_NOT_IN_CURRICULUM`, `SEMESTER_MISMATCH`, `INACTIVE_MASTER`, `WEIGHTAGE_EXCEEDED`, `LOCK_BEFORE_CLOSE`), `PATCH` (title/category/window/autoLock/policy), `POST …/amendments {maxMarks?, weightage?, reason}` (`MAX_BELOW_EXISTING_MARKS`, `PUBLISHED_DEPENDENCY`; response lists `staleRuns` — show "recompile before approval"), `POST …/status`.
* Weightages `GET /assessment-weightages?classGroupId` → per subject `totalWeightage`, `balance (UNDER_100|EQUALS_100|OVER_100)` (100 is **not** enforced — NDA pending); credits `GET /subject-credits?streamId&semesterId` with `effective` flag; curricula under `/masters/curricula*`.
* Schedules `/examination-schedules`: create/PATCH (published ⇒ `reason` required) / `publish` / `unpublish`; non-managers only ever receive published ones; `SCHEDULE_CLASH` on overlaps.

### Result Admin — grading policies
`GET /grading-policies/versions[?status&code]`, `GET …/:id` (adds `validation`), `POST …/versions` (draft; `422 POLICY_INVALID` with `details.errors[{code,message,area,grade}]`), `PATCH` (draft only), `POST …/:id/validate`, `…/confirm {reason}`, `…/retire {reason}`, assignments `GET/POST /grading-policies/assignments`, `POST …/:id/end`, `GET /grading-policies/relative-methods`. Show `usableForFinalResults` and a clear **DEMO / DRAFT** badge.

### Result Admin — compilation wizard
1. `POST /results/validate {classGroupId|courseId|streamId|semesterId|academicYearId, policyVersionId?}` → render `reports[].issues` grouped by `severity`; show `canCompile` / `canApprove`; per-issue `cadets[]` for drill-down.
2. `POST /results {…scope, policyVersionId?, idempotencyKey, async?}` — generate the key once per click (UUID); retry safely with the same key. Handle `409 ACTIVE_RUN_EXISTS` (offer "replace" → resend with `replaceRunId`).
3. If `async`: poll `GET /results/:id/status` every ~1 s until `done`; show `stage` + `progressPct`.
4. Open the run: `GET /results/:id` (results, `semesterResults`, `cumulativeResults`, `policies`, `validation{blocking,warning}`, `transitions`), `GET …/validation` (full report), `GET …/explain?cadetId=` ("how was this calculated").
5. Dashboards: `GET /results/status` (counts + in-progress jobs), `GET /results/review` (queue: `needs`).

### Reviewers — workflow actions
`POST /results/:id/advance {to, note?, approvalRef?}`; buttons by `state`: `COMPILED → UNDER_REVIEW`; `UNDER_REVIEW → APPROVED | request moderation`; `APPROVED → PUBLISHED`. Errors to surface: `ILLEGAL_TRANSITION`, `POLICY_CONFIGURATION_REQUIRED`, `BLOCKING_ISSUES (details.blocking[])`, `STALE_RESULT_RUN`, `MODERATION_REQUIRED`, `403` (separation of duties), `PUBLISHED_DEPENDENCY`.
Moderation: `GET /moderation/eligible`, `POST /moderation/requests`, `POST …/:id/decide`. Withhold: `POST /results/:id/withhold`.

## Error handling cheat-sheet
| Status/code | UI behaviour |
|---|---|
| `401` | go to login (session expired) |
| `403 PASSWORD_CHANGE_REQUIRED` | force the change-password screen |
| `403 FORBIDDEN` | hide/disable; message "not permitted / not assigned" |
| `404` | also used for out-of-scope cadets — treat as "not found" |
| `409 ROW_ERRORS / STALE_VERSION / STALE_RESULT_RUN / ACTIVE_RUN_EXISTS / ASSIGNMENT_CLASH / SCHEDULE_CLASH` | show details, offer reload/replace |
| `422 MISSING_MARKS / BLOCKING_ISSUES / WEIGHTAGE_EXCEEDED / POLICY_INVALID / SEMESTER_MISMATCH …` | validation panel from `details` |
| `422 POLICY_CONFIGURATION_REQUIRED` and `501 POLICY_BLOCKED` | a dedicated "**Policy configuration required**" state explaining that NDA has not supplied the rule; never show a fake result |
| `423 LOCKED` | locked banner with `details.source` |
| `429` | back off |

## Things the UI must never do
Cache marks or results in localStorage; treat hidden buttons as security; display provisional results (`provisional:true`, `allPoliciesConfirmed:false`, policy status `DEMO/DRAFT`) as official; assume absent = 0; round or recompute grades client-side (use returned values and `explanation`).
