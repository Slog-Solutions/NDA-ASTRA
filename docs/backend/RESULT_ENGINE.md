# Result engine (Phase 2)

Offline, in-process, transactional. No external queue, calculation service or telemetry.

```
validate ─► compile ─► review ─► (moderation) ─► approve ─► publish ─► (superseded by a newer version)
```

## 1. Code map
| Piece | Location |
|---|---|
| Pure calculation services, decimal maths, band validation, relative-strategy registry, lifecycle table | `packages/academic-domain/src/index.ts` |
| Policy loading, per-subject resolution, definition validation | `apps/api/src/services/resultEngine/policies.ts` |
| Context loader + **validation report** | `…/validation.ts` |
| Run creation, scope expansion, execution (job), staleness, crash recovery | `…/compile.ts` |
| The only state-change function (+ history) | `…/lifecycle.ts` |
| HTTP | `modules/results.ts`, `modules/policies.ts`, `modules/moderation.ts` |

## 2. Validation report (`POST /results/validate`, stored on every run)
Writes nothing. Body: scope (`classGroupId`, `courseId`, `streamId`, `semesterId`, `academicYearId` — any combination, expanded into class+semester scopes) and optional default `policyVersionId`.
Response: `{reports:[…], skipped, canCompileAll, canApproveAll}`; each report has `summary{blocking,warning,info,blocksCompile,blocksApproval,…}`, `canCompile`, `canApprove`, `issues[]`, `generatedAtIst`.
Issue: `{code, severity: BLOCKING|WARNING|INFO, blocksCompile, message, subjectCode?, assessmentId?, count?, cadets?[≤25], details?}`.

| Code | Default | Blocks compile | Meaning |
|---|---|:-:|---|
| `NO_ASSESSMENTS`, `NO_CADETS` | BLOCKING | ● | nothing to calculate |
| `CREDITS_MISSING`, `INVALID_CREDITS` | BLOCKING | ● | subject has no (or ≤0) credits in the curriculum |
| `POLICY_MISSING`, `POLICY_UNAVAILABLE`, `POLICY_CONFLICT` | BLOCKING | ● | no / retired / conflicting grading policy for a subject |
| `RELATIVE_NOT_READY` | BLOCKING | ● | relative policy incomplete or no implemented method |
| `INVALID_SCORE` | BLOCKING | ● | a stored mark outside 0–max (e.g. after an amendment) |
| `WEIGHTAGE_OVER_100` | BLOCKING | ● | subject weightages total > 100 |
| `UNSUBMITTED_MARKS` | BLOCKING | | draft entries (drafts never feed a result) |
| `MISSING_MARKS` | BLOCKING | | no entry / blank for a cadet |
| `ABSENCE_UNRESOLVED`, `TREATMENT_NOT_MAPPED` | BLOCKING | | absentee/ATC case without a treatment, or one the policy cannot calculate |
| `POLICY_NOT_CONFIRMED` | BLOCKING | | preview only; cannot be approved |
| `MARKS_NOT_LOCKED` | WARNING | | marks could still change (BLOCKING if `compilation.require_locked_marks`) |
| `WEIGHTAGE_NOT_100` | WARNING | | total ≠ 100 (weights are normalised; whether 100 is required is an NDA decision) |
| `NO_FACULTY_ASSIGNMENT`, `ENROLLMENT_MISSING`, `POLICY_NOT_EFFECTIVE` | WARNING | | |
| `DUPLICATE_EXAM_TYPE`, `INACTIVE_CADETS_EXCLUDED`, `EXTRA_ATTEMPTS_IGNORED` | INFO | | |

**These severities are proposals.** NDA-confirmed rules are applied by configuration, not code: setting `compilation.severity_overrides = {"CODE":"BLOCKING|WARNING|INFO"}` reclassifies any code (tested). "Blocks compile" is limited to problems that make calculation impossible and is not overridable.

## 3. Compilation (`POST /results`)
Body: scope filters (as above) + `policyVersionId?` + `idempotencyKey` (≥8 chars) + `async?` + `replaceRunId?`.
* One **run per class+semester scope**; a broader scope fans out (≤50) and returns `runs[]` (+ `skipped[]` with reasons). Per-run idempotency key = `<key>:<classGroupId>`.
* **Replay** of the same key ⇒ `200` with the existing run(s), `replayed:true` — nothing is recomputed.
* **One live run per scope:** if a run in `PENDING…APPROVED` exists ⇒ `409 ACTIVE_RUN_EXISTS` (lists it). Pass `replaceRunId` to supersede it (recorded transition `→ SUPERSEDED`); `MODERATION_PENDING` runs cannot be replaced until the request is decided. A PUBLISHED run does not block a new version. Creation is serialised per scope with an advisory lock, so two simultaneous requests cannot both succeed.
* **Result codes:** `201` runs created; `202` when `async:true` (poll `GET /results/:id/status`); `422` when *every* new run was blocked/failed — `error.code` is `POLICY_CONFIGURATION_REQUIRED` (policy missing/unavailable/relative-not-ready/conflict) or `COMPILATION_BLOCKED`, with `error.details.runs[]` (each with `blockedBy[{code,message}]`) — the run records still exist (`VALIDATION_FAILED`) for audit.
* **Versioning:** `scopeKey = classGroupId:semesterId`, `version` counts up per scope.

### Pipeline (per run)
`PENDING → VALIDATING → (VALIDATION_FAILED | COMPILING) → (COMPILED | FAILED)`
1. validate (report stored on the run; `blocksCompile` ⇒ `VALIDATION_FAILED`, nothing calculated);
2. calculate **in memory**: per subject under its resolved policy, then SGPA, then CGPA (prior PUBLISHED semesters; repeat/backlog treatment pending NDA);
3. persist everything **in one transaction** together with the state change to `COMPILED` — results and state cannot diverge; a crash leaves no partial results;
4. `snapshot` stores the policies (full content), assessments (max, weight, version), credits, roster and every mark/absence treatment used; `snapshotHash` = SHA-256 of it; `snapshot.inputHash` is the hash of the *inputs* alone (used for staleness).
Any exception ⇒ the run is moved to `FAILED` with `error` and an audit event; a failed compilation is **never** reported as success. `recoverInterruptedRuns` (runs at server start) marks jobs stuck in `PENDING/VALIDATING/COMPILING` after a crash as `FAILED ("Interrupted by a server restart")`.
Progress: `GET /results/:id/status → {state, stage, progressPct, done, failed, error?}`.

## 4. Lifecycle (`TRANSITIONS` in the domain package — single source of truth)
```
PENDING → VALIDATING → VALIDATION_FAILED (terminal)
                     → COMPILING → COMPILED → UNDER_REVIEW → MODERATION_PENDING → UNDER_REVIEW | COMPILED
                                 → FAILED (terminal)                 → APPROVED → PUBLISHED → SUPERSEDED (terminal)
COMPILED/UNDER_REVIEW/APPROVED → SUPERSEDED (replaced)        UNDER_REVIEW → COMPILED (returned for recompile)
APPROVED → UNDER_REVIEW (approval withdrawn)
```
Every move goes through `transitionRun`, which row-locks the run, validates the move, and appends an immutable `ResultStateTransition {from, to, actorId, reason, approvalRef, resultVersion, at}` (DB trigger forbids edits). `GET /results/:id/transitions`.

`POST /results/:id/advance {to, note?, approvalRef?}` — `to ∈ UNDER_REVIEW | COMPILED | APPROVED | PUBLISHED | SUPERSEDED`:

| to | permission | extra conditions |
|---|---|---|
| `UNDER_REVIEW` | `results.review` | from `COMPILED` |
| `COMPILED` | `results.review` | note required (return for recompile) |
| `APPROVED` | `results.approve` | see "approval gates" |
| `PUBLISHED` | `results.publish` | from `APPROVED`; same gates re-checked |
| `SUPERSEDED` | `results.approve` | note required |
`MODERATION_PENDING` is reachable **only** through `POST /moderation/requests`. Legality is checked first (`409 ILLEGAL_TRANSITION`), so a skipped step is reported as such.

### Approval gates (APPROVED and PUBLISHED)
1. all policies used are `CONFIRMED` — else `422 POLICY_CONFIGURATION_REQUIRED`;
2. no BLOCKING issues — else `422 BLOCKING_ISSUES` with the issues;
3. **not stale** — marks, absence resolutions, assessment definitions, credits or roster changed since compilation ⇒ `409 STALE_RESULT_RUN` (recompile with `replaceRunId`);
4. approver ≠ compiler (`403`);
5. if `results.moderation_required` is true, a completed moderation (`NO_CHANGE`) exists — else `409 MODERATION_REQUIRED`.
No ordinary user can place a run in `APPROVED`/`PUBLISHED` any other way.

## 5. Moderation-ready records (full moderation is the next backend phase)
`GET /moderation/eligible` lists `UNDER_REVIEW` runs with `snapshotHash`, `allPoliciesConfirmed`, blocking count and the policy versions. `POST /moderation/requests` moves the run to `MODERATION_PENDING`; a decision (`NO_CHANGE`/`REJECT_REQUEST` → `UNDER_REVIEW`, `REFER_BACK` → `COMPILED`) is **recorded, never calculated** — no moderation algorithm exists. `POST /moderation/certificate-key/verify` returns `501`: the Certificate Key mechanism is undefined, so there is an integration boundary but no fake verification.

## 6. Publication
* Publishing writes an immutable `ResultPublication` (+ per-cadet `ResultPublicationVersion` payloads); **withheld** cadets are excluded.
* Publication `version` counts up per scope; the new publication stores `supersedesId`. The earlier PUBLISHED run for the scope becomes `SUPERSEDED` (transition recorded) — its subject results and publications are **never modified or deleted**.
* Published marks and assessments are protected: corrections (`PUBLISHED_DEPENDENCY`), amendments, and absentee resolutions are refused; change means a new run, which becomes a new published version.
* Compilation never publishes. Cadet portal rows carry `version`, `current`, `superseded`.

## 7. Settings that change engine behaviour (all editable by `settings.manage`, all audited)
`absentee.treatment_codes`, `compilation.require_locked_marks`, `compilation.severity_overrides`, `results.moderation_required`, `marks.correction.requires_approval`, `marks.unlock.requires_approval_ref`, `institution.timezone`.

## 8. Failure honesty
Database errors surface as `500` with a request id; the run (if created) ends `FAILED`/`VALIDATION_FAILED`, never `COMPILED`. Results are written only in the final transaction, so there is no partial state to clean up.
