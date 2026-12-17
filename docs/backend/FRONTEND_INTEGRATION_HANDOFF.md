# Frontend integration handoff

Authoritative, generated references (do not hand-edit):
- **`ROUTE_INDEX.md`** — every endpoint with required permission, source file and Zod request schema (`node infra/scripts/gen-route-index.mjs`).
- **`HANDOFF_EXAMPLES.md`** — real captured responses. Regenerate deliberately with `HANDOFF_REGENERATE=1 pnpm --filter @nda/api test handoff` (normal test runs no longer rewrite it).
- `docs/permissions/PERMISSION_MATRIX.md` — role × permission.

## Conventions
- Base `/api/v1` (also `/api`). Cookie session; every POST/PUT/PATCH/DELETE needs `X-CSRF-Token` (from `GET /auth/me`).
- **Errors:** `{ "error": { "code", "message", "details?", "requestId" } }`. Codes in use: `BAD_REQUEST`(400, `details` = field issues), `UNAUTHENTICATED`(401), `FORBIDDEN`(403), `NOT_FOUND`(404), `CONFLICT`/`DUPLICATE`/`REFERENCE`/`STALE_RESULT_RUN`/`MODERATION_REQUIRED`(409), `UNPROCESSABLE`(422), `LOCKED`(423), `INTERNAL`(500), and `501` for fail-closed features (Certificate Key / HSM, unapproved reports).
- **Pagination:** `?page&pageSize(≤200)&q` → `{ items, page, pageSize, total, pages }`.
- Unavailable data is `null` (never `0` or a substituted value). Render `null` as "—" and show the reason.
- Record-level scope is enforced server-side (instructor assignment, cadet self-only, lock state). A `403` is authoritative.

## Modules → endpoints (summary; see ROUTE_INDEX for schemas)
| Frontend module | Mount points |
|---|---|
| Cadet Registry | `/cadets` (+ import, media, status, history) |
| Academic Setup | `/masters/*`, `/academic/*` (years, semesters, streams, courses, classes, subjects, curricula, policies) |
| Class allotment | `/allotment/*` (rules, preview, commit, manual, history) |
| Faculty | `/faculty/*` |
| Examinations | `/examinations/*` |
| Marks | `/marks/*` (entries, submit, lock, corrections, **`/assessments/:id/import/{template,preview,commit}`**) |
| Results & Grading | `/grading-policies/*`, `/results/*` (`validate`, `status`, `reconciliation`, `review`, `:id/advance`, `:id/withhold`) |
| Moderation | `/moderation/*` |
| Reports | `/reports`, `/reports/:code?format=pdf|xlsx|docx|csv|html` |
| Documents | `/documents`, `/documents/{tabulation,grades-register,marks-register,transcript/:id,dossier/:id}` (+ `X-Document-Sha256`) |
| Dashboard | `/dashboard/{overview,performance,compilation-status,upcoming-examinations,recent-activities}` (served by `dashboardMetrics.ts`) |
| Notifications / search | `/notifications`, `/search` |
| Administration | `/admin/*` (users, roles, audit, backups, network rules, integrations) |
| Cadet portal | `GET /portal/results` |

## Cadet portal result shape (changed — SGPA fix)
`GET /portal/results` → `{ cadet, cgpa, results[] }`; each result: `examination, publishedAt, version, current, superseded, runVersion, subjects[], sgpa, cgpa, incomplete`.
- `sgpa` = that run's **term SGPA** (snapshotted at publication; older publications are resolved from the same run's stored semester result). `null` only when it truly does not exist.
- Top-level `cgpa` = CGPA of the most recent current published result. The two are never substituted for each other and never defaulted to 0.

## Not available yet (frontend must show an honest unavailable state)
Faculty/subject/schedule bulk import; moderation adjustment/amendment apply; annexure upload/download; Certificate Key signing (501 by design). See `docs/FINAL_SYSTEM_READINESS_REPORT.md`.
