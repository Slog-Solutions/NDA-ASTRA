# Frontend → backend contract mapping

Purpose: every frontend call that does not match a backend route, with the **exact** replacement. Real request/response bodies are in [`HANDOFF_EXAMPLES.md`](HANDOFF_EXAMPLES.md) (captured from a live run of the real Express app; regenerate by running `apps/api/tests/handoff.test.ts`). Full route list: [`ROUTE_INDEX.md`](ROUTE_INDEX.md).

Conventions: base `/api/v1` (the `/api` alias also works). Lists are `{items}` or, when paged, `{items, total, page, pageSize, pages}` — **never a bare array**. Send `X-CSRF-Token` (from `/auth/me`) on every non-GET. Errors: `{error:{code,message,details?,requestId}}`.

> Correction to the earlier audit: my script matched `/results/stats`, `/results/batches`, `/results/readiness`, `/results/reconciliation`, `/reports/registry` and `/reports/stats` against the wildcard `/results/:id` / `/reports/:code`. They are **not** real endpoints. Those rows are listed below as mismatches.

## A. Calls the frontend can switch directly to an existing endpoint
| Frontend call | Use instead | Permission | Notes |
|---|---|---|---|
| `GET /results/stats` | `GET /results/status` | `results.review` | `{byState:{COMPILED:n,…}, inProgress:[…], activeByScope:[…]}`. KPI tiles: compiled = `byState.COMPILED`, published = `byState.PUBLISHED`, pending moderation = `byState.MODERATION_PENDING`. No `reconciliationDiscrepancies`: use `GET /results/reconciliation` `.total` |
| `GET /results/batches` | `GET /results?page&pageSize&state` | `results.review` | paged. A "batch" is a **run** (`id, scopeLabel, state, version, blockingCount, warningCount, allPoliciesConfirmed, startedAtIst`). `state` values are `PENDING VALIDATING VALIDATION_FAILED COMPILING COMPILED UNDER_REVIEW MODERATION_PENDING APPROVED PUBLISHED SUPERSEDED FAILED` |
| `GET /results/readiness?year&course&semester` | `POST /results/validate {classGroupId\|courseId\|streamId\|semesterId\|academicYearId, policyVersionId?}` | `results.compile` | `{reports:[{summary, canCompile, canApprove, issues:[{code, severity, message, count, cadets[]}]}], canCompileAll, canApproveAll}`. Takes **ids**, not labels. Writes nothing |
| `POST /results/compile` | `POST /results {…scope, policyVersionId?, idempotencyKey, async?, replaceRunId?}` | `results.compile` | `201 {runs[], skipped[]}`; `202` when `async`; `422 POLICY_CONFIGURATION_REQUIRED \| COMPILATION_BLOCKED` with `error.details.runs[]`; `409 ACTIVE_RUN_EXISTS`. `idempotencyKey` ≥ 8 chars, generate once per click |
| `POST /results/batches/:id/publish` | `POST /results/:id/advance {to:"PUBLISHED", note?, approvalRef?}` | `results.publish` | legal only from `APPROVED`; `409 ILLEGAL_TRANSITION`, `409 STALE_RESULT_RUN`, `422 BLOCKING_ISSUES`, `422 POLICY_CONFIGURATION_REQUIRED`. Withheld cadets are excluded. A repeat call is `409 ILLEGAL_TRANSITION` (no duplicate publication) |
| `GET /grading-policies` | `GET /grading-policies/versions[?status&code]` | `grading.read` | `{items:[{id, policy:{code,name}, version, status, mode, roundingDecimals, roundingMode, bands:[{grade,minPercent,maxPercent?,gradePoint,isPass}], …}]}`. Status `DRAFT\|DEMO\|CONFIRMED\|RETIRED`. Only `CONFIRMED` is usable for final results |
| `GET /reports/registry` | `GET /reports` | `reports.view` | `{items:[{code,title,group,needsRun,needs[],blocked,formats[]}]}`. `blocked` ≠ null ⇒ policy-blocked (`501 POLICY_BLOCKED` when requested) |
| `GET /reports/stats` | compute from `GET /reports` | | `availableReports = items.filter(!blocked).length`, `policyBlockedReports = items.filter(blocked).length`, `exportFormatsSupported = items[0].formats.length`. "generated this term" has no source — omit it |
| report export (client-side file builder) | `GET /reports/:code?format=csv\|xlsx\|pdf\|docx\|html&runId=…` | `reports.view` + `reports.export` | binary; use `apiBlob()`; headers `Content-Disposition`. **The browser must never build report files** |
| `GET /documents/catalog` | `GET /documents` | `documents.generate` | `{notice, items:[{code, needs[], blocked?}]}`; codes: `marks-register grades-register tabulation transcript dossier migration adbd` |
| document download | `GET /documents/tabulation?runId&format=pdf`, `/grades-register?runId`, `/marks-register?assessmentId`, `/transcript/:cadetId`, `/dossier/:cadetId` | `documents.generate` | headers `X-Document-Version`, `X-Document-Sha256`. Only from **PUBLISHED** runs (unless `results.read_unpublished`). Output carries "TEMPLATE PENDING NDA APPROVAL" |
| `GET /moderation/requests` | same URL | `results.review` | returns `{items}` not an array. `status` is `REQUESTED\|UNDER_REVIEW\|DECIDED\|REJECTED`; decisions in `items[].decisions[]` |
| `GET /moderation/stats` | compute from `GET /moderation/requests` | | pending = `status ∈ {REQUESTED,UNDER_REVIEW}`; approved/“no change” = decisions with `NO_CHANGE`; returned = `REFER_BACK`; rejected = status `REJECTED` |
| `POST /moderation/requests/:id/decide` body `{decision:"APPROVED\|RETURNED\|REJECTED", remarks}` | same URL, body `{decision:"NO_CHANGE\|REFER_BACK\|REJECT_REQUEST", detail}` | `results.moderate` | mapping: APPROVED→`NO_CHANGE`, RETURNED→`REFER_BACK`, REJECTED→`REJECT_REQUEST`; `remarks`→`detail` (≥5 chars). Decider ≠ requester (`403`). **Moderation here records a decision; it changes no mark or grade** (no NDA algorithm exists) |
| `GET /admin/audit` | `GET /admin/audit-events?page&pageSize&action&entityType&entityId` | `audit.read` | paged; `{id, at, actorId, actorUsername, action, entityType, entityId, before, after, reason, ip, requestId}` |
| `GET /admin/backups`, `/admin/integrations`, `/admin/users` | same URLs | | all return `{items}` (users paged) — unwrap `.items` |
| `GET /cadets?…`, `GET /masters/:x` | same | | false positives of the template scan; they exist and are paged |
| cadet portal page (hard-coded) | `GET /portal/results` | CADET account | `{cadet, results:[{examination, publishedAt, version, current, superseded, subjects:[{subject, percent, grade, gradePoint}]}]}`; only the caller's own **published, non-withheld** results; `403` until the forced password change is done |

## B. New endpoints added in this pass (genuinely missing)
| Endpoint | Permission | Purpose |
|---|---|---|
| `GET /admin/sessions?page&pageSize` | `sessions.manage` | every currently valid session `{id,userId,username,displayName,roles[],ip,userAgent,createdAt,lastSeenAt,expiresAt,absoluteExpiresAt,current}`; never returns token, token hash or CSRF token. Revoke with the existing `POST /admin/sessions/:id/revoke` |
| `GET /results/reconciliation[?severity=BLOCKING\|WARNING]` | `results.review` | `{runs:[{runId,scope,state,version,stale,blocking,warning}], items:[{runId,scope,state,code,severity,message,subjectCode,count,cadets[]}], total}` across every non-terminal run, including `STALE_RESULT_RUN` |

## C. Not provided — and why
| Frontend call | Decision |
|---|---|
| `POST /auth/reset-password {token,newPassword}` | **Not built.** There is no e-mail channel on an offline LAN. The designed flow is: an administrator calls `POST /admin/users/:id/reset-credentials` → `{temporaryPassword}` (shown once, handed over through an approved channel), the user signs in and is forced to `POST /auth/change-password`. A token-based self-service reset needs an NDA-approved identity-verification channel (pending decision) |
| `results/batches/:id/publish` as a separate batch concept | Not duplicated — a "batch" is a result run |
| `/admin/integrations` entries for HSM, JNU registry, biometric terminals | Not provided. No interface specification exists; the backend lists only mock `e-dossier` and `reception` adapters, labelled non-production |

## D. Authorization fixes made while verifying (P0)
* **Instructor scope leak closed.** Before: any user with `reports.view` could read the merit/subject/end-of-term report of **any** published class, and `academic-history`, transcript and dossier were not cadet-scoped. Now an instructor reaches a run's reports/documents only for a class they are actively assigned to (`404` otherwise) and cadet-specific reports only for cadets in their classes. Test: `handoff.test.ts › an instructor cannot read published result reports of a class they are not assigned to`.
* Verified by test: cadet accounts get `403` on reports, documents, results, moderation, admin, faculty, marks and cadets lists and can read only their own portal; the technical administrator has `403` on every academic/result endpoint; unpublished results are `403` for instructors and monitors; a compiler cannot approve their own run; moderation cannot be decided by the requester; publishing twice creates one publication; the Certificate Key endpoint is `501`; a revoked session stops working immediately.
