# Frontend integration — P0 (false successes removed) and what the UI must still do

Branch `claude/p0-service-integrity` (worktree `nda-erms-claude-integration`, based on `master@71ecd77`) changes **only** the integration layer. Backend support for it is on `claude/nda-backend-foundation`. Both must be merged together; the new service code calls endpoints that exist only on the backend branch.

## 1. What changed in the integration layer
| File | Change |
|---|---|
| `lib/api.ts` | Network errors become `ApiException(0, NETWORK_ERROR)`. `401` outside `/auth/*` calls a registered handler (session expired). `apiBlob()` for downloads. `errorMessage(e)` renders any thrown value including per-row details. A 401 message is "Invalid username or password" **only** for `/auth/login`. |
| `context/AuthContext.tsx` | Registers the unauthorized handler: expired/revoked sessions clear user, permissions and CSRF everywhere. |
| `marks.service.ts` + `useMarksManagement.ts` | No `catch → success`. No `sub-<timestamp>` ids. Real assessments, roster, status, corrections, locks, audit. Failures show an **error** toast and keep unsaved edits. Totals come from the roster, not `142`. Submit saves unsaved edits first and aborts if the save fails. |
| `examination.service.ts` + `useExaminations.ts` | Hard-coded `et-1` removed; start/end are distinct (`HH:mm` → IST); create/update/delete/publish call the API; delete needs a reason and works only for unpublished schedules. |
| `faculty.service.ts` + hook | Real list/assignments/class assignments/supervisors/accounts. No generated employee ids, e-mails or counts. Password reset calls `reset-credentials` and reports failure as failure. |
| `academic.service.ts` + hook | Subject, curriculum credits and assessment marks are separate. Credits persist only via a curriculum mapping; `createSubject` returns `curriculumMapped`. No `128` / `13`. |
| `cadet.service.ts` | `DEFAULT_CADETS`, the fake `2,476` stats and fake master dropdowns removed. |
| `dashboard.service.ts` + hook | No invented academic years; failure sets `error`. |

## 2. Defects that live in visual components (not edited — Antigravity to fix)
| Component | Defect | Required change |
|---|---|---|
| `faculty/components/EditInstructorDrawer.tsx` `handleSave` | `setTimeout` then `onSuccess()` — **nothing is saved** | Call `updateFacultyMember(id, {...})`; show the thrown message on failure |
| `faculty/components/views/FacultyAccountsView.tsx` | Confirm text says the password "will be dispatched through authorized academy channels" — the system sends nothing | Say the temporary password is shown once to the administrator; display `res.message` for as long as the admin needs it |
| `academics/components/views/AllotmentRulesView.tsx`, `cadets/components/ClassAllotmentDrawer.tsx`, `EditCadetDrawer.tsx` | `setTimeout` fake completion | Use `/allotment/*` (see below), `updateCadet`, `allocateClass` |
| `BulkSubjectImportModal`, `BulkScheduleImportModal`, `BulkFacultyImportModal`, `BulkMarksImportModal` | `setTimeout` fake import | **No bulk-import API exists yet for these four** (cadet import does). Hide or label "not available" until implemented |
| Dashboard components | Render hard-coded numbers when `data === null` | Render an empty/error state from `useDashboardOverview().error` |
| `academics/components/views/CurriculumView.tsx` | Reads `DEFAULT_CURRICULUM` | Now filled in place by `fetchCurriculum()`; prefer a prop from the hook |
| Faculty drawers / filter bar | Read `DEFAULT_DEPARTMENTS` | Now filled in place by `loadDepartmentOptions()`; prefer a prop from `useFacultyManagement` |
| Marks / examinations pages | Filters are inert | Use `useMarksManagement().assessmentOptions` + `selectAssessment`; show `loadError`, `toastKind` |
| Examination schedule form | Cannot supply `examTypeId`, `classGroupId`, `subjectId` | Add pickers; pass `examTypeId`, `startTime`, `endTime` (the hook resolves the type by name only if exactly one active type matches) |

## 3. Authentication UI requirements
* `mustChangePassword: true` from `/auth/me` → route every screen to a change-password page (`POST /auth/change-password`, ≥12 chars with upper, lower, digit, symbol). All other calls return `403 PASSWORD_CHANGE_REQUIRED` until done.
* `403 FORBIDDEN` → an "access denied" page, not a blank screen. `401` on any call → the registered handler already clears the session; the router must redirect to `/login` when `isAuthenticated` becomes false.
* Production must not expose any preview route or demo login; the seed account list is development only.

## 4. New backend endpoints used by the integration layer
`GET /notifications`, `GET /search?q=` (permission- and scope-limited, computed from real records) · `PATCH /faculty/:id` and faculty fields `designation, email, phone, qualifications, specialization` · `DELETE /examination-schedules/:id` (body `{reason}`, unpublished only) · `/allotment/*` (rules, preview, commit, discard, runs).

## 5. Class allotment contract
`GET/POST /allotment/rules`, `PATCH /allotment/rules/:id` (DRAFT only), `POST /allotment/rules/:id/confirm {authority, reason}` (a different user from the author), `…/retire`, `POST /allotment/preview {academicYearId, courseId, semesterId?}` → `{run, eligible, summary, canCommit}`, `GET /allotment/runs[/:id]`, `POST /allotment/runs/:id/commit {reason}`, `POST /allotment/runs/:id/discard`.
* **No NDA rule ships.** With no rules a preview returns `422 POLICY_CONFIGURATION_REQUIRED` — show a "policy configuration required" state.
* `canCommit=false` ⇒ the plan uses a rule that is not CONFIRMED; show it as a preview only.
* Commit errors: `409 STALE_PLAN` (re-preview), `409 ALREADY_COMMITTED`, `422 POLICY_CONFIGURATION_REQUIRED`.
* Unallocated cadets come back with `reason` `NO_MATCHING_RULE | CAPACITY_FULL` — an exception list the UI must show.
