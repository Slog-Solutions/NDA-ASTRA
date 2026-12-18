# NDA ASTRA — scope classification and implementation status (living document)

Classes: **A** commercially committed (proposal SLOG/NDA-PUNE/CP/2026/01) · **B** supplementary client requirement · **C** owner-directed enhancement · **D** pending institutional policy · **E** external integration / hardware / deployment dependency.
Status vocabulary: *Implemented and tested* (automated tests) · *Implemented, not fully verified* · *Awaiting owner UAT* · *Blocked by official policy* · *Blocked by external interface/hardware* · *Not implemented*. A database model, placeholder page, disabled button or mock workflow is **never** counted as implemented. Statuses below are the state at the date of the last edit; the per-requirement trace is `REQUIREMENTS_TRACEABILITY.md`.

_Last updated: 2026-12-18 (role architecture + role dashboards). Isolated-account browser checks (Playwright, 1920×1080, no external requests) done for Super/Instructor/Result Admin dashboards and navigation; live `instructoradmin`/`resultadmin` accounts await first login. See `docs/development/CHECKPOINT.md`._

## A. Commercial modules (12)
| # | Module | Backend | Frontend | Overall status / main gaps |
|---|---|---|---|---|
| 1 | Academic Master Setup | masters, curricula (revise/history/diff), allotment rules | CRUD screens exist (Antigravity); curriculum revision & rule revision screens not built | Backend implemented and tested; frontend partly; **D**: course↔stream cardinality, approved curricula/credits |
| 2 | Cadet profiles | registration, edit, English/Hindi name, history, status changes, import | registry/edit screens | Implemented, awaiting owner UAT; Hindi document verification across all five formats still to be repeated (Phase G) |
| 3 | Examination administration | types, assessments, schedules, windows, amendments, CSV import | screens exist | Implemented and tested (API); teaching-timetable conflict check **Not implemented** (needs Phase D) |
| 4 | Faculty & user operations | faculty, assignments, accounts, import | screens exist | Implemented; automatic faculty allocation **Not implemented** (C, Phase C) |
| 5 | Marks entry & controls | draft/submit, import, absentee/ATC, locks, corrections, audit chain, concurrency | worklist screens | Implemented and tested; owner UAT in progress (two cadets, 7 assessments entered) |
| 6 | Grading & academic status | policy versions, validation, assignments, credit-weighted SGPA/CGPA engine | **read-only registry page; no create/confirm UI** | Backend implemented; frontend gap; **D**: all bands/pass rules/relative formula/SGPA-CGPA definition |
| 7 | Moderation & publication | moderation requests/adjustments, advisory, review/approve/publish, amendments | partial screens | Backend implemented; application of adjustments **Blocked by official policy**; Certificate Key **Blocked (E/D)**; separate Principal vs DCCI queues need UI verification |
| 8 | Registers & documents | PDF/DOCX/XLSX/HTML generation, provisional markings | viewer | Implemented; official templates, Migration Certificate, ADBD, Torch List **Blocked by official policy** |
| 9 | Analytics & reports | report catalogue, scoped queries, exports | report screens | Implemented, awaiting owner UAT; Best-5 / Torch rules **D** |
| 10 | Extended reports/exports | state/school/Hindi lists, dashboards | partly | Implemented, awaiting owner UAT |
| 11 | Access, security, administration | RBAC, sessions, network rules, audit, backup/restore (+annexure companion) | admin screens | Implemented and tested; **role architecture changed in Phase A (below)** |
| 12 | Integration | adapter interfaces / fail-closed | – | **Blocked (E)**: no E-Dossier / Reception / legacy-DB specification supplied |

## B. Supplementary client requirements
| # | Requirement | Status |
|---|---|---|
| 1 | Automatic class allotment + manual modification by Exam Admin | Backend implemented and tested (preview/commit/stale/concurrency/history/revision). Frontend revision screens pending. **D**: manual override above capacity (#55) |
| 2 | Hindi name typing | Field, storage, search, exports implemented; offline phonetic input **Not implemented**; five-format export verification to be repeated |
| 3 | Result calculation & verification | Validation engine + readiness API implemented and tested; dedicated readiness workspace UI partial |
| 4 | Secure result portal | Portal, result access codes exist; full key-issuance workspace + DOB/key redemption flow **to be audited and completed (Phase F)**; network arrangement **D/E** |
| 5 | UAT | Owner UAT in progress; formal checklist not yet produced |

## C. Owner-directed enhancements
| Enhancement | Status |
|---|---|
| Three-admin architecture (SUPER_ADMIN / INSTRUCTOR_ADMIN / RESULT_ADMIN) | **Implemented and tested (API); browser-checked on isolated accounts. `nda_erms` migrated 2026-12-18 (admin = SUPER_ADMIN; instructoradmin, resultadmin created). Result Admin scoped audit/settings screens: Not implemented. Live-account verification: awaiting owner first login** |
| Automatic faculty allocation | Not implemented (Phase C) |
| Teaching timetable generation | Not implemented (Phase D) |
| Complete cadet portal (profile, subjects, timetable, schedule, results, security) | Partly (results/profile only); remainder Not implemented (Phase F) |
| Result access-key lifecycle | Partly (models/attempt log); issuance workspace & redemption audit pending (Phase F) |

## D. Pending institutional decisions
Maintained in `docs/academic-policies/PENDING_NDA_DECISIONS.md` (55+ items). Newly relevant to Phase A: #56 Aadhaar (`cadet.view_sensitive`) holder under the new roles; #57 delegation of Exam-Admin allocation to Result Admin; #58 whether `settings.manage` / `audit.read` stay with Result Admin.

## E. External / deployment dependencies
E-Dossier, Reception, legacy databases, Certificate Key hardware, NDA server/LAN access, official templates, historical data. Not available to this project; all adapters fail closed.

---

## Phase A — role architecture (implemented)
| Role | Scope (default grants) |
|---|---|
| SUPER_ADMIN | every permission; mandatory separation of duties is enforced by actor identity in the services (author≠confirmer, requester≠approver, compiler≠approver…), so holding all permissions does not bypass it. Role is fixed (`ROLE_FIXED` 409 if edited); last active Super Admin cannot be demoted or disabled (`LAST_SUPER_ADMIN`) |
| INSTRUCTOR_ADMIN | cadet create/read/update/status/import; academic & subject manage; class allocate; faculty read/manage/assign; `examination.read`. **None** of marks, grading, results, moderation, reports, documents, audit, settings, backups, users/roles/sessions (direct API denial tested) |
| RESULT_ADMIN (restricted) | examination manage/schedule; marks (admin entry, correct, lock, unlock, absentee); grading configure; compile/review/publish/amend/access codes; moderation configure/propose; lists; reports/documents; `audit.read`, `settings.manage`; read-only `cadet/academic/subject/faculty.read`. **No** academic-master, cadet, faculty, allocation or account powers |
| EXAM_ADMIN | unchanged — retains `class.allocate` (client scope: manual reallocation) |
| INSTRUCTOR, HOF_OIC, PRINCIPAL, DCCI, TECH_ADMIN, OFFICIAL_MONITOR, CADET | unchanged |

Incompatible combinations (refused with 422 `INCOMPATIBLE_ROLES`, proposed): INSTRUCTOR_ADMIN×{RESULT_ADMIN, PRINCIPAL, DCCI, TECH_ADMIN}; RESULT_ADMIN×{PRINCIPAL, DCCI, TECH_ADMIN}; PRINCIPAL×DCCI; TECH_ADMIN×{PRINCIPAL, DCCI}; CADET×anything.

### Migrating an existing database (owner action required)
`syncRbac()` never rewrites the grants of an existing role, so changing the defaults alone changes nothing for existing accounts. The controlled path:
1. `pnpm --filter @nda/api rbac:migrate -- --grant <owner-username>:SUPER_ADMIN` — **dry run** (default): shows holders, current vs proposed grants, refusal reasons. Nothing is changed.
2. Owner confirms which account(s) become SUPER_ADMIN (and later INSTRUCTOR_ADMIN) — mapping is never guessed.
3. `… --grant <owner-username>:SUPER_ADMIN --apply --yes` — registers roles, grants the mapped roles, restricts RESULT_ADMIN **only if an active SUPER_ADMIN exists**, ends the affected users' sessions, audits every step. Passwords are never touched. Idempotent.
The currently logged-in owner account `admin` holds RESULT_ADMIN only; applying step 3 without mapping a Super Admin is refused.
Back up first (`pnpm --filter @nda/api backup`) — role migration is data-only, but the backup is cheap.
