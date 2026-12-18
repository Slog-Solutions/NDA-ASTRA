# Result review chain (verification → Principal → DCCI → publication)

Status: implemented and verified (API tests `apps/api/tests/reviewChain.test.ts`, isolated-DB browser UAT `nda_erms_e2e9_test`). No schema change; no data migration.

## Rules enforced by the backend
- A result run is approved only by recording three stages, in order, on a run that is `UNDER_REVIEW`:
  1. `VERIFICATION` — any holder of `results.review` who is not the compiler.
  2. `PRINCIPAL_REVIEW` — requires the **PRINCIPAL role** (a Super Admin without that role is refused).
  3. `DCCI_REVIEW` — requires the **DCCI role**; this is the final approval and moves the run to `APPROVED`.
- One person cannot satisfy more than one stage; the compiler cannot take part; each stage can be recorded once per chain.
- An approval re-runs the finalisation checks: policy CONFIRMED, no blocking issues, marks not changed since compilation (`STALE_RESULT_RUN`), moderation completed where the deployment requires it.
- `REFER_BACK` (remarks required) returns the run to `COMPILED` and voids earlier stage decisions (history is never erased).
- `POST /results/:id/advance {to:"APPROVED"}` → `409 USE_REVIEW_STAGES`. `{to:"PUBLISHED"}` needs the complete active chain (`409 REVIEW_CHAIN_INCOMPLETE`) and a publisher who is not in the chain. Published runs are never edited; amendments are new versions.
- Stage decisions are stored as `ResultApproval` rows (`decision = "<STAGE>:APPROVED|REFERRED_BACK"`, `note` = remarks); the actor's roles at the time are written to the audit event.

## Endpoints (all `results.review`)
`POST /results/:id/stages`, `GET /results/:id/chain`, `GET /results/:id/timeline`, `GET /results/:id/cadets`, `GET /results/:id/subjects`, `GET /results/:id/grade-sheet?cadetId=`, `GET /results/summary`; list items now include scope names, policy label and `chainPosition`.

## Scope consistency
`POST /results` and `/results/validate` reject inconsistent filters with `422 SCOPE_MISMATCH` (course↔stream, class↔course/stream, class↔semester, semester↔academic year) and when no active class matches.

## Historical data
The one published run on the owner database (`156-CS-S1-A / Semester 1`, v1) was approved and published by a single Super Admin within one second, with no verification, Principal or DCCI record. It is left intact; no approvals were fabricated or back-dated. Runs approved before this rule existed carry a legacy `APPROVED` approval and appear as "Approval recorded before the review chain existed".

## Date/time display
API `…Ist` fields use `DD Mon YYYY, HH:MM:SS IST` (Asia/Kolkata).
