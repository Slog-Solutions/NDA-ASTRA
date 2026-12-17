# Backend Handoff — Curriculum Revision & Class Allotment Lifecycle

Prepared by: Antigravity (Frontend)  
Target Owner: Claude Code (Backend)

The frontend UI for **Curriculum Mapping & Versions** (`CurriculumView.tsx`) and **Class Allotment Rules** (`AllotmentRulesView.tsx`) is implemented against all existing endpoints. The following backend capabilities are not yet present in `apps/api/src/modules/academicExtras.ts` and `apps/api/src/modules/allotment.ts`:

---

## 1. Atomic Curriculum Revision (`POST /api/v1/masters/curricula/:id/revise`)
- **Frontend Component:** `apps/web/src/features/academics/components/views/CurriculumView.tsx`
- **Existing Behaviour:** `POST /api/v1/masters/curricula` creates an empty `DRAFT`. Once a curriculum is `CONFIRMED`, there is no atomic clone endpoint.
- **Required Contract:**
  - **Method & Path:** `POST /api/v1/masters/curricula/:id/revise`
  - **Permission:** `subject.manage`
  - **Request Body:** `{ reason: string }` (`min 5`, `max 300`)
  - **Transaction & Integrity Rules:**
    1. Verify source curriculum `:id` exists (`404` if not) and is `CONFIRMED` (`409` if `DRAFT` or `RETIRED`).
    2. Compute `nextVersion = max(version for streamId) + 1`.
    3. Create a new `CurriculumVersion` (`status: "DRAFT"`, `streamId: source.streamId`, `label: source.label`, `version: nextVersion`) and atomically copy all `CurriculumSubject` rows (`semesterId`, `subjectId`, `credits`, `isElective`) in one Prisma `$transaction`.
    4. Keep the original `CONFIRMED` curriculum immutable for historical exams/results/transcripts.
    5. Record audit event `curriculum.revised`.
  - **Response (`201`):** Created `CurriculumVersion` (`{ id, streamId, version, label, status: "DRAFT", ... }`).

## 2. Update Draft Curriculum Label & Semester Placement
- **Existing Behaviour:** `PATCH /api/v1/masters/curricula/:id/subjects/:rowId` currently accepts `{ credits, isElective }` only (no `semesterId`), and there is no `PATCH /api/v1/masters/curricula/:id` for editing a draft curriculum's `label` or `DELETE /api/v1/masters/curricula/:id` for discarding an unused empty draft.
- **Proposed Contract:**
  - `PATCH /api/v1/masters/curricula/:id` (`subject.manage`, draft-only) → `{ label?: string }`
  - `PATCH /api/v1/masters/curricula/:id/subjects/:rowId` → allow optional `semesterId?: string` (validating uniqueness on `(curriculumId, semesterId, subjectId)`).
  - `DELETE /api/v1/masters/curricula/:id` (`subject.manage`, draft-only, only if 0 references).

## 3. Delete Unused Draft Allotment Rule (`DELETE /api/v1/allotment/rules/:id`)
- **Frontend Component:** `apps/web/src/features/academics/components/views/AllotmentRulesView.tsx`
- **Existing Behaviour:** `POST /api/v1/allotment/rules/:id/retire` sets `status: "RETIRED"` (which works for retiring drafts too), but hard-deleting an unused `DRAFT` rule is not exposed.
- **Proposed Contract:**
  - `DELETE /api/v1/allotment/rules/:id` (`class.allocate`, `DRAFT` only, `409` if `CONFIRMED` or referenced by an `AllotmentRun`), with audit log `allotment.rule_deleted`.
