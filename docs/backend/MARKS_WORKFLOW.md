# Marks workflow (Phase 2)

All rules below are enforced **by the backend**; a disabled button is never a control.

## 1. Who may do what

| Action | Permission | Record-level condition |
|---|---|---|
| See my work queue | `marks.enter` | built only from the caller's own active subject+class assignments |
| Read a roster / status / audit | `marks.read` | assigned subject+class, **or** `marks.read_all` |
| Save draft marks | `marks.enter` **or** `marks.enter_admin` | assigned (instructors) — admin path needs no assignment |
| Submit | `marks.submit` **or** `marks.enter_admin` | same as above; all cadets must have a mark or an absence flag |
| Correct a submitted mark | `marks.correct` (approver: `marks.correct_approve`) | never for a mark behind a PUBLISHED result |
| Lock / unlock | `marks.lock` / `marks.unlock` | any scope, always audited |
| Resolve an absentee/ATC case | `marks.resolve_absentee` | never behind a PUBLISHED result |
| Verify the audit chain | `audit.read` | |

A request can never widen its own scope: IDs in the URL/body are checked against the caller's assignments on every call.

## 2. Entry lifecycle

```
(no entry) ──save──► DRAFT ──save──► DRAFT … ──submit──► SUBMITTED ──correction──► SUBMITTED (new value, history kept)
                                                   (LOCKED = a lock in force; entries keep their status, the lock is evaluated live)
```
* `PUT /marks/assessments/:id/entries` is **all-or-nothing**: every row is validated first; any problem ⇒ `409 ROW_ERRORS` with per-row `details[{cadetId, code, message}]` and **nothing is written**.
* Row codes: `NOT_IN_CLASS`, `DUPLICATE_ROW`, `NEGATIVE`, `EXCEEDS_MAX`, `NOT_A_NUMBER`, `PRECISION` (max 2 dp), `MARKS_WITH_ABSENCE`, `ABSENT_AND_ATC`, `NOT_EDITABLE` (already submitted → use corrections), `STALE_VERSION`, `VERSION_REQUIRED`.
* **Concurrency:** every saved row carries `version`. Updating requires `expectedVersion`; the check-and-update is a single atomic statement, so of two simultaneous saves exactly one wins and the other gets `STALE_VERSION`. Two first-time saves of the same cadet are stopped by the `(cadet, assessment, attempt)` unique constraint (`409`).
* Submission is refused with `422 MISSING_MARKS` (listing the cadets) until every active cadet has a mark, `isAbsent`, or `isAtc`.
* Drafts never feed a result; submitted rows are immutable except through corrections.

## 3. Absentee and ATC

* An entry is flagged `isAbsent` **or** `isAtc` (marks must then be blank). Submitting creates an `AbsenteeRecord` with `resolutionStatus = PENDING`.
* **No policy is assumed.** An unresolved case keeps the subject *incomplete* (percent `null`) — it is never converted to zero — and raises the `ABSENCE_UNRESOLVED` validation issue (BLOCKING for approval).
* `POST /marks/absentees/:id/resolve {treatmentCode, note}`:
  * allowed codes come from the setting `absentee.treatment_codes` (**empty by default** ⇒ `501 POLICY_BLOCKED` until NDA configures them);
  * what a code *does* to the calculation is defined in the grading policy (`config.absenceTreatments`, see GRADING_POLICIES.md); a resolved code with no mapping raises `TREATMENT_NOT_MAPPED`.
* `GET /marks/absentees?assessmentId&status=PENDING|RESOLVED&kind=ABSENT|ATC` (scoped).

## 4. Corrections

`POST /marks/corrections {marksEntryId, newMarks|null, newAbsent, reason (≥10 chars)}`
* Original value is stored in `previousMarks`; the entry gets a new `version`.
* If the setting `marks.correction.requires_approval` is true the correction is `PENDING` and a **different** user with `marks.correct_approve` decides it (`POST /marks/corrections/:id/decide`); otherwise it is applied immediately (still reasoned and audited).
* Refused: draft entries (`STILL_DRAFT`), a pending correction already exists (`CORRECTION_PENDING`), value above max, **published dependency** (`PUBLISHED_DEPENDENCY` — use the result-amendment process).
* A correction after a result run was compiled makes that run **stale**: it cannot be approved until recompiled (see RESULT_ENGINE.md).

## 5. Locking

Scopes: `GLOBAL`, `ACADEMIC_YEAR`, `COURSE`, `SEMESTER`, `SUBJECT`, `CLASS`, `CLASS_SUBJECT`, `ASSESSMENT`, `USER` (a specific instructor).
* `POST /marks/locks` (alias `/locks`) `{scope, <ids>, reason, approvalRef?, effectiveFrom?}`. An identical active lock ⇒ `409`.
* **Scheduled locks:** `effectiveFrom` in the future creates a lock that bites only from that instant — date-based locking at any scope. `assessment.autoLockAt` remains the per-assessment automatic lock.
* **Every mutation checks locks on the server** — instructors, the administrative entry path, submission, and corrections. A locked write returns `423 LOCKED` with `details.source` (the scope that blocked it).
* The instructor **entry window** (`entryOpensAt`/`entryClosesAt`, assessment `OPEN`) is separate from locks: administrators may bypass the window but never a lock.
* **Unlock:** `POST /marks/locks/:id/unlock {reason, approvalRef?}`; with the setting `marks.unlock.requires_approval_ref = true` an approval reference is mandatory. Lock and unlock are both audited with reason, actor, scope and approval reference.
* **Race safety:** writers take a shared PostgreSQL advisory lock for the duration of their transaction; creating or releasing a lock takes it exclusively. A lock therefore cannot appear *between* a writer's lock check and its commit — the lock request waits for in-flight writes, and later writes see it. (Covered by an automated test that holds a writer open and times the lock request.)
* Instants are decided at write time: a save that passes the check before the deadline is accepted; one checked after is refused.

## 6. Time zone

Institutional zone `Asia/Kolkata` (IST, fixed +05:30; **pending official confirmation**, setting `institution.timezone`).
* Input: a date/time **without** a zone designator is read as IST; one **with** `Z`/`±hh:mm` is honoured exactly; a bare date means 00:00 IST. All values are stored as UTC instants.
* Output: every response that carries a deadline or timestamp also carries a sibling `<field>Ist` string (e.g. `entryClosesAtIst: "1 Mar 2031, 10:00 IST"`). UIs should display these instead of re-converting.

## 7. Audit trail

Two layers, both written **in the same database transaction** as the change:
1. `AuditEvent` — general, one row per business action.
2. `MarksAuditLog` — per-cadet marks trail with `previousMarks`, `newMarks`, `previousFlags/newFlags`, `action`, actor id/username/**roles**, `authContext` (e.g. `marks.enter+assignment`), `lockContext`, `reason`, `approvalRef`, timestamp.

Actions: `DRAFT_CREATED, MARKS_ENTERED, MARKS_UPDATED, SUBMITTED, LOCKED, UNLOCKED, CORRECTION_REQUESTED, CORRECTION_APPROVED, CORRECTION_REJECTED, CORRECTION_APPLIED, ABSENCE_RESOLVED, ASSESSMENT_AMENDED`.

**Tamper evidence:** `MarksAuditLog` rows are chained per scope (`hash = sha256(prevHash + canonical row)`), written under a per-scope advisory lock. `AuditEvent`, `MarksAuditLog`, `ResultStateTransition` and `AssessmentAmendment` also carry **database triggers that reject UPDATE and DELETE** (`ERRCODE 42501`), so even the application role cannot rewrite history. `GET /marks/audit/verify?scopeKey=<assessmentId>` recomputes the chain and reports the first broken sequence number (tested by disabling the trigger, editing a row, and detecting it).

Queries: `GET /marks/audit?assessmentId=&cadetId=&action=&page=&pageSize=` (scoped; at least one of assessmentId/cadetId).

## 8. Other endpoints

| Endpoint | Purpose |
|---|---|
| `GET /faculty/marks-work` | instructor queue: per assessment `rosterSize, entered, drafts, submitted, missing, lock, nextAction (ENTER_MARKS\|READY_TO_SUBMIT\|SUBMITTED\|LOCKED\|NOT_OPEN)`, deadlines + IST |
| `GET /marks/assessments/:id/status` | progress for one assessment (missing cadets, counts, unresolved absentees, lock, last submission) |
| `GET /marks/submissions` / `…/assessments/:id/submissions` | submission history (scoped) |
| `GET /marks/assessments/:id/roster` | cadets + entries + `canEnter` + `lock` |
