# Route index (generated)

Generated from source by `infra/scripts/gen-route-index.mjs` — **205 endpoints**. Every route also requires an authenticated session without a pending forced password change (except `/auth/*`) and, for POST/PUT/PATCH/DELETE, the `X-CSRF-Token` header. Each URL is also served under the `/api` alias. "Scope enforced in handler" means record-level checks (assignment, lock, publication, cadet scope) apply on top of the permission. Request schemas are the Zod source verbatim.


## /admin

### `GET /api/v1/admin/audit-events`
- **Permission:** all of: `audit.read`
- **Source:** `modules/admin.ts`
- **Request** — `query: pageQuery.extend({ action: z.string().optional(), entityType: z.string().optional(), entityId: z.string().optional(), actorId: z.string().optional() })`

### `GET /api/v1/admin/backups`
- **Permission:** all of: `backups.read`
- **Source:** `modules/operations.ts`

### `POST /api/v1/admin/backups`
- **Permission:** all of: `backups.execute`
- **Source:** `modules/operations.ts`

### `POST /api/v1/admin/backups/:id/verify`
- **Permission:** all of: `backups.execute`
- **Source:** `modules/operations.ts`

### `POST /api/v1/admin/backups/apply-retention`
- **Permission:** all of: `backups.execute`
- **Source:** `modules/operations.ts`

### `POST /api/v1/admin/integration-events/:id/retry`
- **Permission:** all of: `integrations.manage`
- **Source:** `modules/operations.ts`

### `GET /api/v1/admin/integrations`
- **Permission:** all of: `integrations.manage`
- **Source:** `modules/operations.ts`

### `POST /api/v1/admin/integrations/:code/sync`
- **Permission:** all of: `integrations.manage`
- **Source:** `modules/operations.ts`

### `POST /api/v1/admin/integrations/:code/test`
- **Permission:** all of: `integrations.manage`
- **Source:** `modules/operations.ts`

### `GET /api/v1/admin/network-rules`
- **Permission:** all of: `network.manage`
- **Source:** `modules/admin.ts`

### `POST /api/v1/admin/network-rules`
- **Permission:** all of: `network.manage`
- **Source:** `modules/admin.ts`
- **Request** — `body: z.object({ cidr: z.string().regex(/^\d{1,3}(\.\d{1,3}){3}(\/\d{1,2})?$/, "IPv4 address or CIDR, e.g. 10.20.0.0/16"), label: z.string().max(100).optional() })`

### `DELETE /api/v1/admin/network-rules/:id`
- **Permission:** all of: `network.manage`
- **Source:** `modules/admin.ts`

### `GET /api/v1/admin/roles`
- **Permission:** any of: `users.read`, `roles.manage`
- **Source:** `modules/admin.ts`

### `PUT /api/v1/admin/roles/:id/permissions`
- **Permission:** all of: `roles.manage`
- **Source:** `modules/admin.ts`
- **Request** — `body: z.object({ permissions: z.array(z.string()), reason: z.string().trim().min(5).max(300) })`

### `GET /api/v1/admin/security-events`
- **Permission:** all of: `audit.read`
- **Source:** `modules/academicExtras.ts`
- **Request** — `query: pageQuery.extend({ type: z.string().optional(), severity: z.string().optional(), userId: z.string().optional() })`

### `GET /api/v1/admin/sessions`
- **Permission:** all of: `sessions.manage`
- **Source:** `modules/admin.ts`
- **Request** — `query: pageQuery`

### `POST /api/v1/admin/sessions/:id/revoke`
- **Permission:** all of: `sessions.manage`
- **Source:** `modules/admin.ts`

### `GET /api/v1/admin/settings`
- **Permission:** all of: `settings.manage`
- **Source:** `modules/admin.ts`

### `PUT /api/v1/admin/settings/:key`
- **Permission:** all of: `settings.manage`
- **Source:** `modules/admin.ts`
- **Request** — `body: z.object({ value: z.union([z.boolean(), z.number(), z.string(), z.null(), z.array(z.string()), z.record(z.string(), z.string())]) })`

### `GET /api/v1/admin/system/status`
- **Permission:** any of: `system.diagnostics`, `settings.manage`
- **Source:** `modules/admin.ts`

### `GET /api/v1/admin/users`
- **Permission:** all of: `users.read`
- **Source:** `modules/admin.ts`
- **Request** — `query: pageQuery.extend({ status: z.string().optional() })`

### `POST /api/v1/admin/users`
- **Permission:** all of: `users.manage`
- **Source:** `modules/admin.ts`

### `PATCH /api/v1/admin/users/:id`
- **Permission:** all of: `users.manage`
- **Source:** `modules/admin.ts`
- **Request** — `body: z.object({ displayName: z.string().trim().min(1).max(120).optional(), employeeId: z.string().trim().max(40).nullable().optional(), email: z.string().email().nullable().optional() })`

### `POST /api/v1/admin/users/:id/reset-credentials`
- **Permission:** all of: `users.reset_credentials`
- **Source:** `modules/admin.ts`

### `PUT /api/v1/admin/users/:id/roles`
- **Permission:** all of: `roles.assign`
- **Source:** `modules/admin.ts`
- **Request** — `body: z.object({ roleCodes: z.array(z.string()) })`

### `GET /api/v1/admin/users/:id/sessions`
- **Permission:** all of: `sessions.manage`
- **Source:** `modules/admin.ts`

### `POST /api/v1/admin/users/:id/status`
- **Permission:** all of: `users.manage`
- **Source:** `modules/admin.ts`
- **Request** — `body: z.object({ status: z.enum(["ACTIVE", "DISABLED"]), reason: z.string().trim().min(3).max(300) })`


## /allotment

### `POST /api/v1/allotment/preview`
- **Permission:** all of: `class.allocate`
- **Source:** `modules/allotment.ts`
- **Request** — `body: z.object({ academicYearId: z.string(), courseId: z.string(), semesterId: z.string().nullable().optional() })`

### `GET /api/v1/allotment/rules`
- **Permission:** all of: `class.allocate`
- **Source:** `modules/allotment.ts`
- **Request** — `query: z.object({ academicYearId: z.string().optional(), courseId: z.string().optional(), semesterId: z.string().optional(), status: z.string().optional() })`

### `POST /api/v1/allotment/rules`
- **Permission:** all of: `class.allocate`
- **Source:** `modules/allotment.ts`
- **Request** — `body: z.object({ name: z.string().trim().min(2).max(120), academicYearId: z.string(), courseId: z.string(), semesterId: z.string().nullable().optional(), targetClassId: z.string(), priority: z.number().int().min(1).max(10000).default(100), maxCapacity: z.number().int().min(1).max(5000).nullable().optional(), criteria: criteria.default({}), }).strict(); // unknown keys are an error: a misnamed field (e.g. "priorityLevel") must never be silently dropped and replaced by a default type RuleBody = z.infer<typeof ruleBody>`

### `DELETE /api/v1/allotment/rules/:id`
- **Permission:** all of: `class.allocate`
- **Source:** `modules/allotment.ts`

### `GET /api/v1/allotment/rules/:id`
- **Permission:** all of: `class.allocate`
- **Source:** `modules/allotment.ts`

### `PATCH /api/v1/allotment/rules/:id`
- **Permission:** all of: `class.allocate`; all of: `class.allocate`
- **Source:** `modules/allotment.ts`
- **Request** — `body: ruleBody.partial()`
- **Request** — `body: { ...bodyOf(cur), ...b }); await validateRule(tx, merged); const u = await tx.allotmentRule.update({ where: { id: cur.id }, data: { ...b, criteria: (b.criteria ?? cur.criteria) as never } }); await audit(req, { action: "allotment.rule_updated", entityType: "AllotmentRule", entityId: cur.id, before: cur, after: u }, tx); return u; }); res.json(r); }), ); for (const [path, to] of [["confirm", "CONFIRMED"], ["retire", "RETIRED"]] as const) { allotmentRouter.post( `/rules/:id/${path}`, requirePermission("class.allocate"), asyncHandler(async (req, res) => { const b = parse(z.object({ authority: z.string().trim().min(5).max(300).optional(), reason: z.string().trim().min(5).max(300) })`

### `GET /api/v1/allotment/rules/:id/history`
- **Permission:** all of: `class.allocate`
- **Source:** `modules/allotment.ts`

### `POST /api/v1/allotment/rules/:id/revise`
- **Permission:** all of: `class.allocate`
- **Source:** `modules/allotment.ts`
- **Request** — `body: z.object({ reason: z.string().trim().min(5).max(300) }).strict()`

### `GET /api/v1/allotment/runs`
- **Permission:** all of: `class.allocate`
- **Source:** `modules/allotment.ts`

### `GET /api/v1/allotment/runs/:id`
- **Permission:** all of: `class.allocate`
- **Source:** `modules/allotment.ts`

### `POST /api/v1/allotment/runs/:id/commit`
- **Permission:** all of: `class.allocate`
- **Source:** `modules/allotment.ts`
- **Request** — `body: z.object({ reason: z.string().trim().min(5).max(300) })`

### `POST /api/v1/allotment/runs/:id/discard`
- **Permission:** all of: `class.allocate`
- **Source:** `modules/allotment.ts`


## /annexures

### `GET /api/v1/annexures`
- **Permission:** all of: `documents.download`
- **Source:** `modules/annexures.ts`
- **Request** — `query: pageQuery.extend({ cadetId: z.string().optional(), runId: z.string().optional(), category: z.string().optional(), latestOnly: z.enum(["true", "false"]).default("true") })`

### `POST /api/v1/annexures`
- **Permission:** all of: `documents.upload`
- **Source:** `modules/annexures.ts`
- **Request** — `query: z.object({ title: z.string().trim().min(1).max(160), category: z.string().trim().min(1).max(60), cadetId: z.string().optional(), runId: z.string().optional(), /** upload a NEW VERSION of an existing annexure (same groupKey); omitted → a new annexure */ replaces: z.string().optional(), filename: z.string().trim().max(200).optional(), })`

### `GET /api/v1/annexures/:id`
- **Permission:** all of: `documents.download`
- **Source:** `modules/annexures.ts`

### `GET /api/v1/annexures/:id/download`
- **Permission:** all of: `documents.download`
- **Source:** `modules/annexures.ts`


## /assessment-weightages

### `GET /api/v1/assessment-weightages`
- **Permission:** all of: `examination.read`
- **Source:** `modules/examinations.ts`
- **Request** — `query: z.object({ classGroupId: z.string().optional(), semesterId: z.string().optional(), subjectId: z.string().optional() })`


## /assessments

### `GET /api/v1/assessments`
- **Permission:** all of: `examination.read`
- **Source:** `modules/examinations.ts`

### `POST /api/v1/assessments`
- **Permission:** all of: `examination.manage`
- **Source:** `modules/examinations.ts`
- **Request** — `body: z .object({ subjectId: z.string(), classGroupId: z.string(), semesterId: z.string(), examTypeId: z.string(), title: z.string().trim().min(1).max(120), category: z.string().trim().max(60).optional(), maxMarks: z.number().positive().max(10000), weightage: z.number().positive().max(1000), policyVersionId: z.string().optional(), entryOpensAt: instDate.nullable().optional(), entryClosesAt: instDate.nullable().optional(), autoLockAt: instDate.nullable().optional(), }) .refine(windowRule, { message: "Entry window must close after it opens", path: ["entryClosesAt"] })`

### `GET /api/v1/assessments/:id`
- **Permission:** all of: `examination.read`
- **Source:** `modules/examinations.ts`

### `PATCH /api/v1/assessments/:id`
- **Permission:** all of: `examination.manage`
- **Source:** `modules/examinations.ts`

### `POST /api/v1/assessments/:id/amendments`
- **Permission:** all of: `examination.manage`
- **Source:** `modules/examinations.ts`
- **Request** — `body: z.object({ maxMarks: z.number().positive().max(10000).optional(), weightage: z.number().positive().max(1000).optional(), reason: z.string().trim().min(10).max(500) }) .refine((v) => v.maxMarks !== undefined || v.weightage !== undefined, "Provide maxMarks and/or weightage")`

### `POST /api/v1/assessments/:id/status`
- **Permission:** all of: `examination.manage`
- **Source:** `modules/examinations.ts`
- **Request** — `body: z.object({ status: z.enum(["OPEN", "CLOSED", "LOCKED", "CANCELLED"]), reason: z.string().max(300).optional() })`


## /auth

### `POST /api/v1/auth/change-password`
- **Permission:** public / session (see handler)
- **Source:** `modules/auth.ts`
- **Request** — `body: z.object({ currentPassword: z.string().min(1), newPassword: z.string().min(1).max(256) })`

### `POST /api/v1/auth/login`
- **Permission:** public / session (see handler)
- **Source:** `modules/auth.ts`
- **Request** — `body: z.object({ username: z.string().trim().min(1).max(100), password: z.string().min(1).max(256) })`

### `POST /api/v1/auth/logout`
- **Permission:** public / session (see handler)
- **Source:** `modules/auth.ts`

### `GET /api/v1/auth/me`
- **Permission:** public / session (see handler)
- **Source:** `modules/auth.ts`


## /cadets

### `GET /api/v1/cadets`
- **Permission:** all of: `cadet.read`
- **Source:** `modules/cadets.ts`
- **Request** — `query: pageQuery.extend({ status: z.string().optional(), squadronId: z.string().optional(), courseId: z.string().optional(), classGroupId: z.string().optional(), streamId: z.string().optional(), semesterId: z.string().optional(), sortBy: z.enum(["academyNumber", "fullName", "status", "createdAt"]).default("academyNumber"), sortDir: z.enum(["asc", "desc"]).default("asc"), })`

### `POST /api/v1/cadets`
- **Permission:** all of: `cadet.create`
- **Source:** `modules/cadets.ts`
- **Request** — `body: z.object({ academyNumber: z.string().trim().min(1).max(30), fullName: z.string().trim().min(1).max(160), fullNameHindi: z.string().trim().max(160).nullable().optional(), fatherName: z.string().trim().max(160).nullable().optional(), dateOfBirth: z.coerce.date().nullable().optional(), dateOfReporting: z.coerce.date().nullable().optional(), squadronId: z.string().nullable().optional(), courseId: z.string().nullable().optional(), personal: z .object({ aadhaar: z.string().regex(/^\d{12}$/, "Aadhaar must be 12 digits").optional(), state: z.string().max(80).nullable().optional(), country: z.string().max(80).nullable().optional(), hindiStudied: z.boolean().nullable().optional(), }) .optional() …`

### `GET /api/v1/cadets/:id`
- **Permission:** all of: `cadet.read`
- **Source:** `modules/cadets.ts`

### `PATCH /api/v1/cadets/:id`
- **Permission:** all of: `cadet.update`
- **Source:** `modules/cadets.ts`
- **Request** — `body: cadetFields.omit({ personal: true, school: true }).partial()`

### `GET /api/v1/cadets/:id/academic-history`
- **Permission:** all of: `cadet.read`
- **Source:** `modules/cadets.ts`

### `PATCH /api/v1/cadets/:id/academic-status`
- **Permission:** authenticated (scope enforced in handler)
- **Source:** `modules/cadets.ts`

### `POST /api/v1/cadets/:id/allocate`
- **Permission:** all of: `class.allocate`
- **Source:** `modules/cadets.ts`
- **Request** — `body: z.object({ classGroupId: z.string(), academicYearId: z.string(), reason: z.string().trim().min(3).max(300) })`

### `GET /api/v1/cadets/:id/audit`
- **Permission:** all of: `cadet.read`, `audit.read`
- **Source:** `modules/cadets.ts`

### `PATCH /api/v1/cadets/:id/class-allocation`
- **Permission:** authenticated (scope enforced in handler)
- **Source:** `modules/cadets.ts`

### `GET /api/v1/cadets/:id/photo`
- **Permission:** all of: `cadet.read`
- **Source:** `modules/cadetExtras.ts`

### `POST /api/v1/cadets/:id/photo`
- **Permission:** all of: `cadet.update`
- **Source:** `modules/cadetExtras.ts`

### `POST /api/v1/cadets/:id/portal-account`
- **Permission:** all of: `users.manage`, `cadet.update`
- **Source:** `modules/cadetExtras.ts`

### `POST /api/v1/cadets/:id/reveal-sensitive`
- **Permission:** all of: `cadet.view_sensitive`
- **Source:** `modules/cadets.ts`

### `POST /api/v1/cadets/:id/status`
- **Permission:** all of: `cadet.status_change`
- **Source:** `modules/cadets.ts`
- **Request** — `body: z.object({ status: z.enum(["ACTIVE", "RELEGATED", "RESIGNED", "WITHDRAWN", "PASSED_OUT"]), reason: z.string().trim().min(5).max(500), effectiveOn: z.coerce.date().optional() })`

### `POST /api/v1/cadets/import/commit`
- **Permission:** all of: `cadet.import`
- **Source:** `modules/cadetExtras.ts`
- **Request** — `body: z.object({ csv: z.string().min(1).max(2_000_000) })`

### `POST /api/v1/cadets/import/preview`
- **Permission:** all of: `cadet.import`
- **Source:** `modules/cadetExtras.ts`
- **Request** — `body: z.object({ csv: z.string().min(1).max(2_000_000) })`

### `GET /api/v1/cadets/stats`
- **Permission:** all of: `cadet.read`
- **Source:** `modules/cadets.ts`
- **Request** — `query: filters.partial()`


## /dashboard

### `GET /api/v1/dashboard/compilation-status`
- **Permission:** authenticated (scope enforced in handler)
- **Source:** `modules/dashboardMetrics.ts`

### `GET /api/v1/dashboard/overview`
- **Permission:** authenticated (scope enforced in handler)
- **Source:** `modules/dashboardMetrics.ts`

### `GET /api/v1/dashboard/performance`
- **Permission:** authenticated (scope enforced in handler)
- **Source:** `modules/dashboardMetrics.ts`
- **Request** — `query: z.object({ limit: z.coerce.number().int().min(1).max(20).default(6) })`

### `GET /api/v1/dashboard/recent-activities`
- **Permission:** authenticated (scope enforced in handler)
- **Source:** `modules/dashboardMetrics.ts`
- **Request** — `query: z.object({ limit: z.coerce.number().int().min(1).max(50).default(15) })`

### `GET /api/v1/dashboard/summary`
- **Permission:** authenticated (scope enforced in handler)
- **Source:** `modules/operations.ts`

### `GET /api/v1/dashboard/upcoming-examinations`
- **Permission:** authenticated (scope enforced in handler)
- **Source:** `modules/dashboardMetrics.ts`
- **Request** — `query: z.object({ limit: z.coerce.number().int().min(1).max(50).default(10) })`


## /documents

### `GET /api/v1/documents`
- **Permission:** all of: `documents.generate`
- **Source:** `modules/documents.ts`

### `GET /api/v1/documents/dossier/:cadetId`
- **Permission:** all of: `documents.generate`, `cadet.read`
- **Source:** `modules/documents.ts`
- **Request** — `query: z.object({ format: z.enum(["pdf", "html", "xlsx", "docx", "csv"]).default("pdf"), runId: z.string().optional(), assessmentId: z.string().optional() })`

### `GET /api/v1/documents/grades-register`
- **Permission:** all of: `documents.generate`
- **Source:** `modules/documents.ts`
- **Request** — `query: z.object({ format: z.enum(["pdf", "html", "xlsx", "docx", "csv"]).default("pdf"), runId: z.string().optional(), assessmentId: z.string().optional() })`

### `GET /api/v1/documents/history`
- **Permission:** all of: `documents.generate`
- **Source:** `modules/documents.ts`

### `GET /api/v1/documents/marks-register`
- **Permission:** all of: `documents.generate`, `marks.read_all`
- **Source:** `modules/documents.ts`
- **Request** — `query: z.object({ format: z.enum(["pdf", "html", "xlsx", "docx", "csv"]).default("pdf"), runId: z.string().optional(), assessmentId: z.string().optional() })`

### `GET /api/v1/documents/tabulation`
- **Permission:** all of: `documents.generate`
- **Source:** `modules/documents.ts`
- **Request** — `query: z.object({ format: z.enum(["pdf", "html", "xlsx", "docx", "csv"]).default("pdf"), runId: z.string().optional(), assessmentId: z.string().optional() })`

### `GET /api/v1/documents/transcript/:cadetId`
- **Permission:** all of: `documents.generate`
- **Source:** `modules/documents.ts`
- **Request** — `query: z.object({ format: z.enum(["pdf", "html", "xlsx", "docx", "csv"]).default("pdf"), runId: z.string().optional(), assessmentId: z.string().optional() })`


## /examination-schedules

### `GET /api/v1/examination-schedules`
- **Permission:** all of: `examination.read`
- **Source:** `modules/examinations.ts`
- **Request** — `query: z.object({ classGroupId: z.string().optional(), subjectId: z.string().optional(), examTypeId: z.string().optional(), semesterId: z.string().optional(), from: instDate.optional(), to: instDate.optional(), published: z.enum(["true", "false"]).optional() })`

### `POST /api/v1/examination-schedules`
- **Permission:** all of: `examination.schedule`
- **Source:** `modules/examinations.ts`
- **Request** — `body: z.object({ examTypeId: z.string(), semesterId: z.string().nullable().optional(), assessmentId: z.string().nullable().optional(), subjectId: z.string().nullable().optional(), classGroupId: z.string().nullable().optional(), title: z.string().trim().min(1).max(160), startsAt: instDate, endsAt: instDate, venue: z.string().max(160).nullable().optional(), notes: z.string().max(1000).nullable().optional(), })`

### `DELETE /api/v1/examination-schedules/:id`
- **Permission:** all of: `examination.schedule`
- **Source:** `modules/examinations.ts`

### `PATCH /api/v1/examination-schedules/:id`
- **Permission:** all of: `examination.schedule`; all of: `examination.schedule`
- **Source:** `modules/examinations.ts`
- **Request** — `body: scheduleBody.partial().extend({ reason: z.string().trim().min(5).max(300).optional() })`


## /examinations

### `GET /api/v1/examinations`
- **Permission:** all of: `examination.read`
- **Source:** `modules/examinations.ts`


## /faculty

### `GET /api/v1/faculty`
- **Permission:** all of: `faculty.read`
- **Source:** `modules/faculty.ts`
- **Request** — `query: pageQuery`

### `POST /api/v1/faculty`
- **Permission:** all of: `faculty.manage`
- **Source:** `modules/faculty.ts`
- **Request** — `body: z.object({ fullName: z.string().trim().min(1).max(160), employeeNo: z.string().trim().max(40).optional(), rank: z.string().trim().max(60).optional(), designation: z.string().trim().max(80).optional(), email: z.string().trim().email().max(160).optional(), phone: z.string().trim().max(30).optional(), qualifications: z.string().trim().max(300).optional(), specialization: z.string().trim().max(160).optional(), userId: z.string().optional(), departmentIds: z.array(z.string()).default([]), })`

### `PATCH /api/v1/faculty/:id`
- **Permission:** all of: `faculty.manage`
- **Source:** `modules/faculty.ts`
- **Request** — `body: facultyBody.partial().extend({ active: z.boolean().optional() })`

### `POST /api/v1/faculty/:id/create-login`
- **Permission:** all of: `users.manage`, `faculty.manage`, `roles.assign`
- **Source:** `modules/operations.ts`
- **Request** — `body: z.object({ username: z.string().trim().toLowerCase().regex(/^[a-z0-9._-]{3,40}$/) })`

### `GET /api/v1/faculty/assignments`
- **Permission:** all of: `faculty.read`
- **Source:** `modules/faculty.ts`
- **Request** — `query: z.object({ facultyId: z.string().optional(), classGroupId: z.string().optional(), activeOnly: z.enum(["true", "false"]).default("true") })`

### `POST /api/v1/faculty/assignments`
- **Permission:** all of: `faculty.assign`
- **Source:** `modules/faculty.ts`
- **Request** — `body: z.object({ facultyId: z.string(), subjectId: z.string(), classGroupId: z.string() })`

### `POST /api/v1/faculty/assignments/:id/end`
- **Permission:** all of: `faculty.assign`
- **Source:** `modules/faculty.ts`

### `GET /api/v1/faculty/class-assignments`
- **Permission:** all of: `faculty.read`
- **Source:** `modules/academicExtras.ts`
- **Request** — `query: z.object({ facultyId: z.string().optional(), classGroupId: z.string().optional(), role: z.enum(CLASS_ROLES).optional(), activeOnly: z.enum(["true", "false"]).default("true") })`

### `POST /api/v1/faculty/class-assignments`
- **Permission:** all of: `faculty.assign`
- **Source:** `modules/academicExtras.ts`
- **Request** — `body: z.object({ facultyId: z.string(), classGroupId: z.string(), role: z.enum(CLASS_ROLES).default("INSTRUCTOR") })`

### `POST /api/v1/faculty/class-assignments/:id/end`
- **Permission:** all of: `faculty.assign`
- **Source:** `modules/academicExtras.ts`

### `GET /api/v1/faculty/marks-work`
- **Permission:** all of: `marks.enter`
- **Source:** `modules/marksWork.ts`
- **Request** — `query: z.object({ openOnly: z.enum(["true", "false"]).default("false") })`

### `GET /api/v1/faculty/me/assignments`
- **Permission:** authenticated (scope enforced in handler)
- **Source:** `modules/faculty.ts`


## /locks

### `GET /api/v1/locks`
- **Permission:** any of: `marks.lock`, `marks.unlock`
- **Source:** `modules/marks.ts`
- **Request** — `query: z.object({ active: z.enum(["true", "false"]).optional(), scope: z.string().optional() })`

### `POST /api/v1/locks`
- **Permission:** all of: `marks.lock`
- **Source:** `modules/marks.ts`
- **Request** — `body: z.object({ scope: z.enum(["GLOBAL", "ACADEMIC_YEAR", "COURSE", "SEMESTER", "SUBJECT", "CLASS", "CLASS_SUBJECT", "ASSESSMENT", "USER"]), assessmentId: z.string().optional(), classGroupId: z.string().optional(), subjectId: z.string().optional(), targetUserId: z.string().optional(), academicYearId: z.string().optional(), courseId: z.string().optional(), semesterId: z.string().optional(), /** schedule the lock for a future instant (IST unless a zone is given); omit for immediate */ effectiveFrom: instDate.optional(), approvalRef: z.string().trim().max(100).optional(), reason: z.string().trim().min(3).max(500), })`

### `POST /api/v1/locks/:id/unlock`
- **Permission:** all of: `marks.unlock`
- **Source:** `modules/marks.ts`
- **Request** — `body: z.object({ reason: z.string().trim().min(5).max(500), approvalRef: z.string().trim().min(2).max(100).optional() })`


## /marks

### `GET /api/v1/marks/absentees`
- **Permission:** all of: `marks.read`
- **Source:** `modules/marks.ts`
- **Request** — `query: pageQuery.extend({ assessmentId: z.string().optional(), status: z.enum(["PENDING", "RESOLVED"]).optional(), kind: z.enum(["ABSENT", "ATC"]).optional() })`

### `POST /api/v1/marks/absentees/:id/resolve`
- **Permission:** all of: `marks.resolve_absentee`
- **Source:** `modules/marks.ts`
- **Request** — `body: z.object({ treatmentCode: z.string().trim().min(1).max(40), note: z.string().trim().min(5).max(500) })`

### `GET /api/v1/marks/assessments`
- **Permission:** all of: `marks.read`
- **Source:** `modules/marks.ts`
- **Request** — `query: z.object({ classGroupId: z.string().optional(), status: z.string().optional(), subjectId: z.string().optional() })`

### `PUT /api/v1/marks/assessments/:id/entries`
- **Permission:** any of: `marks.enter`, `marks.enter_admin`
- **Source:** `modules/marks.ts`
- **Request** — `body: z.object({ entries: z .array( z.object({ cadetId: z.string().min(1), marks: z.number().nullable(), isAbsent: z.boolean().default(false), isAtc: z.boolean().default(false), /** version the client last saw; required when the row already exists */ expectedVersion: z.number().int().optional(), }), ) .min(1) .max(500), })`

### `POST /api/v1/marks/assessments/:id/import/commit`
- **Permission:** any of: `marks.enter`, `marks.enter_admin`
- **Source:** `modules/marks.ts`
- **Request** — `body: z.object({ csv: z.string().min(1).max(500_000), stateToken: z.string().optional() })`

### `POST /api/v1/marks/assessments/:id/import/preview`
- **Permission:** any of: `marks.enter`, `marks.enter_admin`
- **Source:** `modules/marks.ts`
- **Request** — `body: z.object({ csv: z.string().min(1).max(500_000), stateToken: z.string().optional() })`

### `GET /api/v1/marks/assessments/:id/import/template`
- **Permission:** any of: `marks.enter`, `marks.enter_admin`
- **Source:** `modules/marks.ts`

### `GET /api/v1/marks/assessments/:id/roster`
- **Permission:** all of: `marks.read`
- **Source:** `modules/marks.ts`

### `GET /api/v1/marks/assessments/:id/status`
- **Permission:** all of: `marks.read`
- **Source:** `modules/marks.ts`

### `GET /api/v1/marks/assessments/:id/submissions`
- **Permission:** all of: `marks.read`
- **Source:** `modules/marks.ts`

### `POST /api/v1/marks/assessments/:id/submit`
- **Permission:** any of: `marks.submit`, `marks.enter_admin`
- **Source:** `modules/marks.ts`

### `GET /api/v1/marks/audit`
- **Permission:** all of: `marks.read`
- **Source:** `modules/marks.ts`
- **Request** — `query: pageQuery.extend({ assessmentId: z.string().optional(), cadetId: z.string().optional(), action: z.string().optional() })`

### `GET /api/v1/marks/audit/verify`
- **Permission:** all of: `audit.read`
- **Source:** `modules/marks.ts`
- **Request** — `query: z.object({ scopeKey: z.string().min(1) })`

### `GET /api/v1/marks/corrections`
- **Permission:** any of: `marks.correct`, `marks.correct_approve`
- **Source:** `modules/marks.ts`
- **Request** — `query: z.object({ status: z.string().optional(), assessmentId: z.string().optional() })`

### `POST /api/v1/marks/corrections`
- **Permission:** all of: `marks.correct`
- **Source:** `modules/marks.ts`

### `POST /api/v1/marks/corrections/:id/decide`
- **Permission:** all of: `marks.correct_approve`
- **Source:** `modules/marks.ts`
- **Request** — `body: z.object({ approve: z.boolean(), note: z.string().max(500).optional() })`

### `GET /api/v1/marks/submissions`
- **Permission:** all of: `marks.read`
- **Source:** `modules/marks.ts`
- **Request** — `query: pageQuery.extend({ assessmentId: z.string().optional() })`


## /masters

### `GET /api/v1/masters/academic-streams`
- **Permission:** all of: `academic.read`
- **Source:** `modules/masters.ts`
- **Request** — `query: page, pageSize, q, active`

### `POST /api/v1/masters/academic-streams`
- **Permission:** all of: `academic.manage`
- **Source:** `modules/masters.ts`
- **Request** — `body: z.object({ code: z.string().trim().min(1).max(30), name: z.string().trim().min(1).max(120), active: z.boolean().optional() })`

### `GET /api/v1/masters/academic-streams/:id`
- **Permission:** all of: `academic.read`
- **Source:** `modules/masters.ts`

### `PATCH /api/v1/masters/academic-streams/:id`
- **Permission:** all of: `academic.manage`
- **Source:** `modules/masters.ts`
- **Request** — `body: any subset of the create fields`

### `GET /api/v1/masters/academic-years`
- **Permission:** all of: `academic.read`
- **Source:** `modules/masters.ts`
- **Request** — `query: page, pageSize, q, active`

### `POST /api/v1/masters/academic-years`
- **Permission:** all of: `academic.manage`
- **Source:** `modules/masters.ts`
- **Request** — `body: z.object({ label: z.string().trim().min(1).max(30), startDate: dt, endDate: dt, isCurrent: z.boolean().optional() })`

### `GET /api/v1/masters/academic-years/:id`
- **Permission:** all of: `academic.read`
- **Source:** `modules/masters.ts`

### `PATCH /api/v1/masters/academic-years/:id`
- **Permission:** all of: `academic.manage`
- **Source:** `modules/masters.ts`
- **Request** — `body: any subset of the create fields`

### `GET /api/v1/masters/classes`
- **Permission:** all of: `academic.read`
- **Source:** `modules/masters.ts`
- **Request** — `query: page, pageSize, q, active`

### `POST /api/v1/masters/classes`
- **Permission:** all of: `academic.manage`
- **Source:** `modules/masters.ts`
- **Request** — `body: z.object({ code: z.string().trim().min(1).max(30), name: z.string().trim().min(1).max(120), courseId: z.string(), semesterId: z.string().nullable().optional(), active: z.boolean().optional() })`

### `GET /api/v1/masters/classes/:id`
- **Permission:** all of: `academic.read`
- **Source:** `modules/masters.ts`

### `PATCH /api/v1/masters/classes/:id`
- **Permission:** all of: `academic.manage`
- **Source:** `modules/masters.ts`
- **Request** — `body: any subset of the create fields`

### `GET /api/v1/masters/courses`
- **Permission:** all of: `academic.read`
- **Source:** `modules/masters.ts`
- **Request** — `query: page, pageSize, q, active`

### `POST /api/v1/masters/courses`
- **Permission:** all of: `academic.manage`
- **Source:** `modules/masters.ts`
- **Request** — `body: z.object({ code: z.string().trim().min(1).max(30), name: z.string().trim().min(1).max(120), streamId: z.string().nullable().optional(), startYear: z.number().int().min(1900).max(2200).nullable().optional(), active: z.boolean().optional() })`

### `GET /api/v1/masters/courses/:id`
- **Permission:** all of: `academic.read`
- **Source:** `modules/masters.ts`

### `PATCH /api/v1/masters/courses/:id`
- **Permission:** all of: `academic.manage`
- **Source:** `modules/masters.ts`
- **Request** — `body: any subset of the create fields`

### `GET /api/v1/masters/curricula`
- **Permission:** all of: `subject.read`
- **Source:** `modules/academicExtras.ts`
- **Request** — `query: z.object({ streamId: z.string().optional(), status: z.enum(["DRAFT", "CONFIRMED", "RETIRED", "DEMO"]).optional() })`

### `POST /api/v1/masters/curricula`
- **Permission:** all of: `subject.manage`
- **Source:** `modules/academicExtras.ts`
- **Request** — `body: z.object({ streamId: z.string(), label: z.string().trim().min(1).max(120), effectiveFrom: z.coerce.date().optional() })`

### `DELETE /api/v1/masters/curricula/:id`
- **Permission:** all of: `subject.manage`
- **Source:** `modules/academicExtras.ts`

### `GET /api/v1/masters/curricula/:id`
- **Permission:** all of: `subject.read`
- **Source:** `modules/academicExtras.ts`

### `PATCH /api/v1/masters/curricula/:id`
- **Permission:** all of: `subject.manage`
- **Source:** `modules/academicExtras.ts`
- **Request** — `body: z.object({ label: z.string().trim().min(1).max(120).optional(), effectiveFrom: z.coerce.date().nullable().optional() }).strict().refine((v) => Object.keys(v).length > 0, { message: "Nothing to change" })`

### `POST /api/v1/masters/curricula/:id/confirm`
- **Permission:** all of: `subject.manage`
- **Source:** `modules/academicExtras.ts`
- **Request** — `body: z.object({ reason: z.string().trim().min(5).max(300) })`

### `GET /api/v1/masters/curricula/:id/diff`
- **Permission:** all of: `subject.read`
- **Source:** `modules/academicExtras.ts`
- **Request** — `query: z.object({ against: z.string().min(1) })`

### `GET /api/v1/masters/curricula/:id/history`
- **Permission:** all of: `subject.read`
- **Source:** `modules/academicExtras.ts`

### `POST /api/v1/masters/curricula/:id/revise`
- **Permission:** all of: `subject.manage`
- **Source:** `modules/academicExtras.ts`
- **Request** — `body: z.object({ reason: z.string().trim().min(5).max(300), label: z.string().trim().min(1).max(120).optional() }).strict()`

### `POST /api/v1/masters/curricula/:id/subjects`
- **Permission:** all of: `subject.manage`
- **Source:** `modules/academicExtras.ts`
- **Request** — `body: z.object({ semesterId: z.string(), subjectId: z.string(), credits: creditsSchema, isElective: z.boolean().default(false) }).strict()`

### `DELETE /api/v1/masters/curricula/:id/subjects/:rowId`
- **Permission:** all of: `subject.manage`
- **Source:** `modules/academicExtras.ts`

### `PATCH /api/v1/masters/curricula/:id/subjects/:rowId`
- **Permission:** all of: `subject.manage`
- **Source:** `modules/academicExtras.ts`
- **Request** — `body: z.object({ credits: creditsSchema.optional(), isElective: z.boolean().optional(), subjectId: z.string().optional(), semesterId: z.string().optional() }).strict().refine((v) => Object.keys(v).length > 0, { message: "Nothing to change" })`

### `GET /api/v1/masters/departments`
- **Permission:** all of: `academic.read`
- **Source:** `modules/masters.ts`
- **Request** — `query: page, pageSize, q, active`

### `POST /api/v1/masters/departments`
- **Permission:** all of: `academic.manage`
- **Source:** `modules/masters.ts`
- **Request** — `body: z.object({ code: z.string().trim().min(1).max(30), name: z.string().trim().min(1).max(120), active: z.boolean().optional() })`

### `GET /api/v1/masters/departments/:id`
- **Permission:** all of: `academic.read`
- **Source:** `modules/masters.ts`

### `PATCH /api/v1/masters/departments/:id`
- **Permission:** all of: `academic.manage`
- **Source:** `modules/masters.ts`
- **Request** — `body: any subset of the create fields`

### `GET /api/v1/masters/semesters`
- **Permission:** all of: `academic.read`
- **Source:** `modules/masters.ts`
- **Request** — `query: page, pageSize, q, active`

### `POST /api/v1/masters/semesters`
- **Permission:** all of: `academic.manage`
- **Source:** `modules/masters.ts`
- **Request** — `body: z.object({ academicYearId: z.string(), number: z.number().int().min(1).max(12), label: z.string().trim().min(1).max(60), startDate: dt.nullable().optional(), endDate: dt.nullable().optional() })`

### `GET /api/v1/masters/semesters/:id`
- **Permission:** all of: `academic.read`
- **Source:** `modules/masters.ts`

### `PATCH /api/v1/masters/semesters/:id`
- **Permission:** all of: `academic.manage`
- **Source:** `modules/masters.ts`
- **Request** — `body: any subset of the create fields`

### `GET /api/v1/masters/squadrons`
- **Permission:** all of: `academic.read`
- **Source:** `modules/masters.ts`
- **Request** — `query: page, pageSize, q, active`

### `POST /api/v1/masters/squadrons`
- **Permission:** all of: `academic.manage`
- **Source:** `modules/masters.ts`
- **Request** — `body: z.object({ code: z.string().trim().min(1).max(30), name: z.string().trim().min(1).max(120), active: z.boolean().optional() })`

### `GET /api/v1/masters/squadrons/:id`
- **Permission:** all of: `academic.read`
- **Source:** `modules/masters.ts`

### `PATCH /api/v1/masters/squadrons/:id`
- **Permission:** all of: `academic.manage`
- **Source:** `modules/masters.ts`
- **Request** — `body: any subset of the create fields`

### `GET /api/v1/masters/subjects`
- **Permission:** all of: `subject.read`
- **Source:** `modules/masters.ts`
- **Request** — `query: page, pageSize, q, active`

### `POST /api/v1/masters/subjects`
- **Permission:** all of: `subject.manage`
- **Source:** `modules/masters.ts`
- **Request** — `body: z.object({ code: z.string().trim().min(1).max(30), name: z.string().trim().min(1).max(160), departmentId: z.string().nullable().optional(), active: z.boolean().optional() })`

### `GET /api/v1/masters/subjects/:id`
- **Permission:** all of: `subject.read`
- **Source:** `modules/masters.ts`

### `PATCH /api/v1/masters/subjects/:id`
- **Permission:** all of: `subject.manage`
- **Source:** `modules/masters.ts`
- **Request** — `body: any subset of the create fields`


## /moderation

### `GET /api/v1/moderation/adjustments`
- **Permission:** all of: `results.review`
- **Source:** `modules/moderationAdjustments.ts`
- **Request** — `query: pageQuery.extend({ requestId: z.string().optional(), runId: z.string().optional(), cadetId: z.string().optional(), status: z.enum(["PROPOSED", "APPROVED", "REJECTED", "APPLIED", "WITHDRAWN"]).optional() })`

### `GET /api/v1/moderation/adjustments/:aid`
- **Permission:** all of: `results.review`
- **Source:** `modules/moderationAdjustments.ts`

### `POST /api/v1/moderation/adjustments/:aid/apply`
- **Permission:** all of: `moderation.apply`
- **Source:** `modules/moderationAdjustments.ts`

### `POST /api/v1/moderation/adjustments/:aid/decide`
- **Permission:** all of: `results.moderate`
- **Source:** `modules/moderationAdjustments.ts`
- **Request** — `body: z.object({ approve: z.boolean(), note: z.string().trim().min(5).max(500) })`

### `POST /api/v1/moderation/adjustments/:aid/withdraw`
- **Permission:** all of: `moderation.propose`
- **Source:** `modules/moderationAdjustments.ts`
- **Request** — `body: z.object({ note: z.string().trim().min(5).max(500) })`

### `GET /api/v1/moderation/advisory-board`
- **Permission:** all of: `results.moderate`
- **Source:** `modules/moderation.ts`

### `POST /api/v1/moderation/advisory-board`
- **Permission:** all of: `results.moderate`
- **Source:** `modules/moderation.ts`
- **Request** — `body: z.object({ runId: z.string().optional(), heldOn: z.coerce.date().optional(), minutes: z.string().trim().min(5).max(5000) })`

### `POST /api/v1/moderation/certificate-key/verify`
- **Permission:** all of: `results.moderate`
- **Source:** `modules/moderation.ts`

### `GET /api/v1/moderation/eligible`
- **Permission:** all of: `results.review`
- **Source:** `modules/moderation.ts`

### `GET /api/v1/moderation/policy`
- **Permission:** all of: `results.review`
- **Source:** `modules/moderationAdjustments.ts`

### `PUT /api/v1/moderation/policy`
- **Permission:** all of: `moderation.configure`
- **Source:** `modules/moderationAdjustments.ts`
- **Request** — `body: z.object({ authority: z.string().trim().min(5).max(300).nullable(), reason: z.string().trim().min(5).max(500) })`

### `GET /api/v1/moderation/requests`
- **Permission:** all of: `results.review`
- **Source:** `modules/moderation.ts`

### `POST /api/v1/moderation/requests`
- **Permission:** all of: `results.review`
- **Source:** `modules/moderation.ts`
- **Request** — `body: z.object({ runId: z.string(), rationale: z.string().trim().min(10).max(1000) })`

### `POST /api/v1/moderation/requests/:id/adjustments`
- **Permission:** all of: `moderation.propose`
- **Source:** `modules/moderationAdjustments.ts`
- **Request** — `body: z.object({ cadetId: z.string(), subjectId: z.string(), proposedPercent: z.coerce.number().min(0).max(100).refine((v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6, "at most 2 decimals"), reason: z.string().trim().min(10).max(1000), annexureIds: z.array(z.string()).max(10).default([]), })`

### `POST /api/v1/moderation/requests/:id/decide`
- **Permission:** all of: `results.moderate`
- **Source:** `modules/moderation.ts`
- **Request** — `body: z.object({ decision: z.enum(["NO_CHANGE", "ADJUSTED", "REFER_BACK", "REJECT_REQUEST"]), detail: z.string().trim().min(5).max(1000) })`


## /notifications

### `GET /api/v1/notifications`
- **Permission:** authenticated (scope enforced in handler)
- **Source:** `modules/notifications.ts`


## /portal

### `GET /api/v1/portal/results`
- **Permission:** authenticated (scope enforced in handler)
- **Source:** `modules/cadetExtras.ts`


## /reports

### `GET /api/v1/reports`
- **Permission:** all of: `reports.view`
- **Source:** `modules/reports.ts`

### `GET /api/v1/reports/:code`
- **Permission:** all of: `reports.view`
- **Source:** `modules/reports.ts`
- **Request** — `query: z.object({ runId: z.string().optional(), classGroupId: z.string().optional(), courseId: z.string().optional(), squadronId: z.string().optional(), cadetId: z.string().optional(), subjectId: z.string().optional(), status: z.string().optional(), assessmentId: z.string().optional(), from: z.coerce.date().optional(), to: z.coerce.date().optional(), /** low-CGPA cut-off must be supplied by the user — no threshold is assumed */ threshold: z.coerce.number().optional(), format: z.enum(["json", "csv", "xlsx", "html", "pdf", "docx"]).default("json"), })`


## /results

### `GET /api/v1/results`
- **Permission:** all of: `results.review`
- **Source:** `modules/results.ts`
- **Request** — `query: pageQuery.extend({ state: z.string().optional(), classGroupId: z.string().optional(), semesterId: z.string().optional(), scopeKey: z.string().optional() })`

### `POST /api/v1/results`
- **Permission:** all of: `results.compile`
- **Source:** `modules/results.ts`
- **Request** — `body: scopeBody.extend({ idempotencyKey: z.string().min(8).max(100), async: z.boolean().default(false), replaceRunId: z.string().optional() })`

### `GET /api/v1/results/:id`
- **Permission:** all of: `results.review`
- **Source:** `modules/results.ts`

### `POST /api/v1/results/:id/advance`
- **Permission:** authenticated (scope enforced in handler)
- **Source:** `modules/results.ts`
- **Request** — `body: z.object({ to: z.enum(["UNDER_REVIEW", "COMPILED", "APPROVED", "PUBLISHED", "SUPERSEDED"]), note: z.string().trim().max(500).optional(), approvalRef: z.string().trim().max(100).optional() })`

### `GET /api/v1/results/:id/explain`
- **Permission:** all of: `results.review`
- **Source:** `modules/results.ts`
- **Request** — `query: z.object({ cadetId: z.string(), subjectId: z.string().optional() })`

### `GET /api/v1/results/:id/status`
- **Permission:** any of: `results.review`, `results.compile`
- **Source:** `modules/results.ts`

### `GET /api/v1/results/:id/transitions`
- **Permission:** all of: `results.review`
- **Source:** `modules/results.ts`

### `GET /api/v1/results/:id/validation`
- **Permission:** any of: `results.review`, `results.compile`
- **Source:** `modules/results.ts`

### `POST /api/v1/results/:id/withhold`
- **Permission:** all of: `results.review`
- **Source:** `modules/moderation.ts`
- **Request** — `body: z.object({ cadetId: z.string(), reason: z.string().trim().min(5).max(500) })`

### `GET /api/v1/results/corrections`
- **Permission:** all of: `results.review`
- **Source:** `modules/moderation.ts`
- **Request** — `query: pageQuery.extend({ status: z.enum(["PENDING", "APPROVED_PENDING_APPLICATION", "REJECTED", "APPLIED"]).optional(), cadetId: z.string().optional(), publicationId: z.string().optional() })`

### `POST /api/v1/results/corrections`
- **Permission:** all of: `results.amend`
- **Source:** `modules/moderation.ts`
- **Request** — `body: z.object({ publicationId: z.string(), cadetId: z.string(), reason: z.string().trim().min(10).max(1000), proposedChange: z.record(z.unknown()).optional(), annexureIds: z.array(z.string()).max(10).default([]) })`

### `POST /api/v1/results/corrections/:cid/apply`
- **Permission:** all of: `results.amend`
- **Source:** `modules/moderation.ts`
- **Request** — `body: z.object({ newPublicationId: z.string() })`

### `POST /api/v1/results/corrections/:cid/decide`
- **Permission:** all of: `results.approve`
- **Source:** `modules/moderation.ts`
- **Request** — `body: z.object({ approve: z.boolean(), note: z.string().trim().min(5).max(500) })`

### `GET /api/v1/results/publications`
- **Permission:** all of: `results.review`
- **Source:** `modules/moderation.ts`

### `GET /api/v1/results/reconciliation`
- **Permission:** all of: `results.review`
- **Source:** `modules/results.ts`
- **Request** — `query: z.object({ severity: z.enum(["BLOCKING", "WARNING"]).optional() })`

### `GET /api/v1/results/review`
- **Permission:** all of: `results.review`
- **Source:** `modules/results.ts`

### `GET /api/v1/results/status`
- **Permission:** any of: `results.review`, `results.compile`
- **Source:** `modules/results.ts`

### `POST /api/v1/results/validate`
- **Permission:** all of: `results.compile`
- **Source:** `modules/results.ts`
- **Request** — `body: z.object({ classGroupId: z.string().optional(), courseId: z.string().optional(), streamId: z.string().optional(), semesterId: z.string().optional(), academicYearId: z.string().optional(), policyVersionId: z.string().optional() })`

### `POST /api/v1/results/withholdings/:wid/release`
- **Permission:** all of: `results.approve`
- **Source:** `modules/moderation.ts`
- **Request** — `body: z.object({ reason: z.string().trim().min(5).max(500) })`


## /search

### `GET /api/v1/search`
- **Permission:** authenticated (scope enforced in handler)
- **Source:** `modules/notifications.ts`
- **Request** — `query: z.object({ q: z.string().trim().min(2).max(80) })`


## /subject-credits

### `GET /api/v1/subject-credits`
- **Permission:** all of: `subject.read`
- **Source:** `modules/examinations.ts`
- **Request** — `query: z.object({ streamId: z.string().optional(), semesterId: z.string().optional(), subjectId: z.string().optional(), curriculumId: z.string().optional() })`

