# Role / Permission Matrix (PROPOSED DEFAULTS)

> Generated from `packages/permissions/src/index.ts`. These are **proposed** defaults pending NDA confirmation (pending decision #22).
> The matrix is editable at runtime (`PUT /admin/roles/:id/permissions`, audited); startup never reverts edits.

| Permission | Description | Result Admin | Exam Admin | Instructor / Faculty | HoF / Course OIC | DCCI | Principal | Official Monitor | Technical Administrator | Cadet (published results only) |
|---|---|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| `cadet.create` | Create cadet records | ● |  |  |  |  |  |  |  |  |
| `cadet.read` | View cadet records | ● | ● | ● | ● | ● | ● | ● |  |  |
| `cadet.update` | Edit cadet records | ● |  |  |  |  |  |  |  |  |
| `cadet.view_sensitive` | View unmasked sensitive identity data (e.g. Aadhaar) | ● |  |  |  |  |  |  |  |  |
| `cadet.status_change` | Record relegation / resignation / withdrawal | ● |  |  |  |  |  |  |  |  |
| `cadet.import` | Bulk import cadets | ● |  |  |  |  |  |  |  |  |
| `academic.read` | View academic master data | ● | ● | ● | ● | ● | ● | ● |  |  |
| `academic.manage` | Manage streams, courses, semesters, classes, squadrons | ● | ● |  |  |  |  |  |  |  |
| `subject.read` | View subjects | ● | ● | ● | ● | ● | ● | ● |  |  |
| `subject.manage` | Manage subjects, credits, curriculum | ● | ● |  |  |  |  |  |  |  |
| `class.allocate` | Allocate cadets to classes | ● | ● |  |  |  |  |  |  |  |
| `faculty.read` | View faculty records | ● | ● | ● | ● | ● | ● |  |  |  |
| `faculty.manage` | Manage faculty records | ● |  |  |  |  |  |  |  |  |
| `faculty.assign` | Assign faculty to classes/subjects | ● |  |  | ● |  |  |  |  |  |
| `examination.read` | View examinations and schedules | ● | ● | ● | ● | ● | ● | ● |  |  |
| `examination.manage` | Manage examination types, assessments, weightages | ● | ● |  |  |  |  |  |  |  |
| `examination.schedule` | Upload / manage examination schedules | ● | ● |  |  |  |  |  |  |  |
| `marks.read` | View marks (scoped) | ● | ● | ● | ● | ● | ● |  |  |  |
| `marks.read_all` | View marks for all subjects/classes | ● | ● |  | ● | ● | ● |  |  |  |
| `marks.enter` | Enter marks for assigned assessments |  |  | ● | ● |  |  |  |  |  |
| `marks.enter_admin` | Administrative marks entry | ● |  |  |  |  |  |  |  |  |
| `marks.submit` | Submit marks |  |  | ● | ● |  |  |  |  |  |
| `marks.correct` | Correct submitted/locked marks | ● |  |  |  |  |  |  |  |  |
| `marks.correct_approve` | Approve marks corrections |  |  |  |  |  |  |  |  |  |
| `marks.lock` | Lock marks | ● | ● |  |  |  |  |  |  |  |
| `marks.unlock` | Unlock marks | ● |  |  |  |  |  |  |  |  |
| `marks.resolve_absentee` | Record how an absentee / ATC entry is to be treated | ● |  |  |  |  |  |  |  |  |
| `grading.read` | View grading policies | ● | ● |  |  | ● | ● |  |  |  |
| `grading.configure` | Configure grading policies | ● |  |  |  |  |  |  |  |  |
| `results.compile` | Run result compilation | ● |  |  |  |  |  |  |  |  |
| `results.review` | Review compiled results | ● |  |  | ● | ● | ● |  |  |  |
| `results.moderate` | Apply moderation decisions |  |  |  |  | ● | ● |  |  |  |
| `results.approve` | Approve results for publication |  |  |  |  | ● | ● |  |  |  |
| `results.publish` | Publish results | ● |  |  |  |  |  |  |  |  |
| `results.read_unpublished` | View unpublished results | ● |  |  |  | ● | ● |  |  |  |
| `results.amend` | Request / apply amendments to published results | ● |  |  |  |  |  |  |  |  |
| `results.issue_access_code` | Issue single-use result access codes to cadets | ● |  |  |  |  |  |  |  |  |
| `moderation.configure` | Configure the moderation policy | ● |  |  |  |  | ● |  |  |  |
| `moderation.propose` | Propose moderation adjustments | ● |  |  |  | ● | ● |  |  |  |
| `moderation.apply` | Apply approved moderation adjustments |  |  |  |  |  | ● |  |  |  |
| `advisory.read` | View DCCI advisory board reviews | ● |  |  |  | ● | ● |  |  |  |
| `advisory.decide` | Record DCCI advisory board decisions |  |  |  |  | ● |  |  |  |  |
| `lists.configure` | Configure selection policies for merit / torch / best-five lists | ● |  |  |  |  |  |  |  |  |
| `lists.generate` | Generate policy-driven lists | ● |  |  |  |  |  |  |  |  |
| `reports.view` | View reports | ● | ● | ● | ● | ● | ● | ● |  |  |
| `reports.export` | Export reports | ● |  |  | ● | ● | ● |  |  |  |
| `documents.generate` | Generate official documents | ● |  |  |  |  |  |  |  |  |
| `documents.upload` | Upload annexures and documents | ● |  |  |  |  |  |  |  |  |
| `documents.download` | Download stored documents and annexures | ● |  |  |  | ● | ● |  |  |  |
| `reports.view_sensitive` | Include sensitive fields in reports | ● |  |  |  |  | ● |  |  |  |
| `users.read` | View user accounts | ● |  |  |  |  |  |  | ● |  |
| `users.manage` | Create / edit / disable user accounts | ● |  |  |  |  |  |  | ● |  |
| `users.reset_credentials` | Reset credentials, force password change | ● |  |  |  |  |  |  | ● |  |
| `roles.assign` | Assign roles to users | ● |  |  |  |  |  |  |  |  |
| `roles.manage` | Edit role-permission matrix |  |  |  |  |  |  |  |  |  |
| `sessions.manage` | View and revoke sessions | ● |  |  |  |  |  |  | ● |  |
| `audit.read` | View audit events | ● |  |  |  |  |  |  | ● |  |
| `backups.read` | View backup status | ● |  |  |  |  |  |  | ● |  |
| `backups.execute` | Run backups | ● |  |  |  |  |  |  | ● |  |
| `settings.manage` | Manage system settings | ● |  |  |  |  |  |  | ● |  |
| `integrations.manage` | Manage integrations |  |  |  |  |  |  |  | ● |  |
| `network.manage` | Manage trusted network rules |  |  |  |  |  |  |  | ● |  |
| `system.diagnostics` | View system diagnostics |  |  |  |  |  |  |  | ● |  |

## Record-level scope (enforced in addition to the matrix)
- **Marks read/enter:** `marks.enter` / `marks.read` apply only to assessments whose subject **and** class are in the user's active `FacultySubjectAssignment`. `marks.read_all` and `marks.enter_admin` lift this.
- **Locks:** apply to every write path including administrators; only `marks.unlock` releases them, with a recorded reason.
- **Results:** unpublished runs require `results.read_unpublished`; cadets see only their own published rows.
- **Role grants:** a role can be granted only by someone who already holds all of its permissions.
- **Separation of duties:** compiler ≠ approver; correction requester ≠ approver; moderation requester ≠ decider; `TECH_ADMIN` holds no marks/results permission.
