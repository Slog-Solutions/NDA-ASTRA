# Pending NDA Decisions

Nothing below is an official NDA policy. Each item names what the software does **today** so no assumption can be mistaken for academy rules.

| # | Decision needed | Current behaviour in the software | Blocks |
|---|---|---|---|
| 1 | Meaning of "course" / batch vs degree stream | Modelled separately (`AcademyCourse` vs `AcademicStream`); no assumed relationship beyond an optional link | Class setup, reports |
| 2 | Exact grade bands, grade points, pass mark | Stored only in `PolicyVersion`/`GradeBand`. Only a **fictional DEMO** policy ships; DEMO can never be confirmed | Final results |
| 3 | Relative grading formula | `mode=RELATIVE` throws *Policy Configuration Required*; nothing computed | Relative-graded subjects |
| 4 | SGPA/CGPA formula and rounding | Credit-weighted average + configurable rounding exist as an interface; CGPA across semesters not yet wired | Cumulative results |
| 5 | Treatment of Absent / ATC in calculation | Absent/ATC marks make the subject **incomplete** ("treatment policy not configured"); never silently zero | Results with absentees |
| 6 | Class allotment rules | Manual allocation with audit only; no automatic rule engine invented | Auto-allotment |
| 7 | Moderation procedure | `ModerationRequest/Decision` tables and `MODERATED` state exist; no formula | Moderation |
| 8 | Certificate Key mechanism | Table stores outcome only, mechanism `UNDEFINED_PENDING_NDA`; **no secret handling implemented** | Moderation sign-off |
| 9 | ADBD paper policy | Table placeholder only | ADBD documents |
| 10 | Torch List policy | Table placeholder only | Torch list report |
| 11 | "Best 5" selection rule | Not implemented | Best-5 report |
| 12 | Relegation / resignation / withdrawal policy | Status change + history recorded; no academic consequences computed | Dossier, results |
| 13 | Result withholding policy | `ResultWithholdingReason` table only | Withheld reports |
| 14 | Do marks corrections need a second approver? | Setting `marks.correction.requires_approval` (default **false**); both modes implemented | Corrections |
| 15 | Who may approve results (and may the compiler also approve?) | Approver ≠ compiler enforced; matrix assigns `results.approve` to Principal/DCCI | Approval |
| 16 | Official document templates (registers, transcripts, dossiers, migration) | No templates; generators not built | Documents |
| 17 | External cadet result portal authorisation & identity checks beyond Academy No. + DOB | Not built; boundary documented in architecture | Portal |
| 18 | Integration interfaces (E-Dossier, Reception, existing DBs) | Not built; no direct DB connections | Integrations |
| 19 | Assessment weightage rule (must total 100?) | Server refuses totals **> 100** per subject/class/semester; ≠100 is allowed so partial setups work | Exam setup |
| 20 | Password / session policy (length, idle timeout, lockout) | Defaults: 12+ chars mixed, 30 min idle, 10 h absolute, 5 failures → 15 min lock | Security sign-off |
| 21 | Aadhaar storage authorisation | Field-level AES-256-GCM, last-4 masking, explicit audited reveal; storage itself needs written authority | Cadet records |
| 22 | Permission matrix per role | Proposed defaults in `packages/permissions`; editable at runtime (audited) | All roles |
| 23 | Requirements source | **The "two pages of NDA requirements" referenced in the brief were not present in the session.** Traceability is built from the brief only | Traceability |

## Added in Phase 2 — new decisions the software now exposes as configuration

| # | Decision needed | How it is configurable today (nothing is assumed) |
|---|---|---|
| 24 | Allowed absentee/ATC **treatment codes** | setting `absentee.treatment_codes` — empty ⇒ nothing can be resolved (`501`) |
| 25 | What each treatment **does** to a result (exclude the assessment? award a percentage?) | `config.absenceTreatments` in the grading policy; unmapped ⇒ `TREATMENT_NOT_MAPPED` (blocking) |
| 26 | Which validation problems are **blocking vs warning** | defaults are proposals; override per code via `compilation.severity_overrides` |
| 27 | Must marks be **locked before compilation**? | `compilation.require_locked_marks` (default false ⇒ warning) |
| 28 | Is moderation **mandatory** before approval? | `results.moderation_required` (default false) |
| 29 | Does unlocking need an **approval reference**? | `marks.unlock.requires_approval_ref` (default false) |
| 30 | Must assessment weightages total **exactly 100**? | only totals above 100 are refused; ≠100 is a WARNING and weights are normalised |
| 31 | Policy per subject (subject-specific variations) and their **effective dates** | `GradingPolicyAssignment`, `effectiveFrom/To` — NDA to supply the actual assignments |
| 32 | **Relative grading** method, comparison group, minimum population | strategy plug-in architecture only; no method implemented (`RELATIVE_NOT_READY`) |
| 33 | **Repeat-attempt / backlog** treatment in cumulative results | only attempt 1 is calculated (`EXTRA_ATTEMPTS_IGNORED`); prior published semesters are counted as-is |
| 34 | Which rounding applies to **SGPA/CGPA** when subjects use different policies | uses the run's default policy, else the first policy used (recorded in the snapshot) |
| 35 | Official **time zone** for deadlines | `Asia/Kolkata` assumed (setting `institution.timezone`); NDA to confirm |
| 36 | Can a **single** person compile and approve? | currently forbidden (separation of duties); NDA to confirm |
| 37 | **Automatic class allotment rules** (eligibility, ordering, capacity, tie-breaks, squadron/stream constraints, re-allotment on promotion) | engine, preview, exception list and committed history exist; **no rule is built in** — authorised officers enter rules, which need a cited authority and a second person to confirm. Allotment order options are limited to Academy No. or name |
| 38 | Whether **SGPA/CGPA** is an official NDA measure at all, and its formula | a credit-weighted average is implemented and tested, but is treated as unconfirmed: it is preview-only unless the policy version is CONFIRMED (earlier documents understated that this calculation exists) |
| 39 | **Moderation policy**: permitted adjustment, limits, who may propose / approve / apply, whether the DCCI Advisory Board must precede | **Infrastructure now exists** (propose with captured originals, separation-of-duties review, apply through the engine, history, amendment linking) but **application is blocked** (`409 POLICY_BLOCKED`) until a moderation policy authority is recorded via `PUT /moderation/policy`. No formula, cap, scope rule or approval rule is assumed: NDA must still supply them. Relatively-graded subjects cannot be moderated at all until #3/#32 are decided |
| 40 | **External (off-LAN) publication** of results and the identity check for cadets (beyond Academy No. + DOB) | not implemented; requires written authorisation; the administrative system stays LAN-only |
| 41 | Faculty **designation** vocabulary and the HoF / Course-OIC appointment procedure | designation is free text; HoF/OIC are class assignments |
| 42 | **Schedule removal** policy (whether a draft timetable may be deleted vs cancelled with history) | currently: unpublished schedules may be removed with an audited reason; published ones must be unpublished first |
| 43 | **Session timeout directive.** The admin UI states "15 Minutes Inactivity" | no NDA directive supplied. Backend defaults: 30 min idle / 10 h absolute, configurable (`SESSION_IDLE_MINUTES`, `SESSION_ABSOLUTE_HOURS`). The UI must display the configured value, not an assumed one |
| 44 | **Terminal / MAC binding** for Result Admin machines | the UI claims it is active; the backend has no MAC binding (only trusted-network IP rules). Needs an NDA specification before it can be built or claimed |
| 45 | **HSM / PKI signing and the Certificate Key** (hardware key prompt on moderation and publication) | not implemented; `POST /moderation/certificate-key/verify` returns 501. No HSM interface specification exists |
| 46 | **Backup hardware** (controllers, NAS/tape, off-site) | the backend writes encrypted, verified dump files to a configurable directory; no hardware is assumed. The UI's "redundant hardware controllers" text is not a system fact |
| 47 | **Self-service password reset** channel and identity verification | not built (offline LAN, no e-mail). Admin-issued temporary credentials + forced change are implemented |
| 48 | **External integrations** (JNU degree registry, biometric terminals, HSM) | no interface specifications; only mock `e-dossier` / `reception` adapters exist |
| 49 | **Which roles may read published result reports of any class** | proposed: administrative roles (`marks.read_all` etc.) see all; instructors only classes they are assigned to |

## Added in Phase II backend completion

| # | Decision needed | Current behaviour |
|---|---|---|
| 50 | Who may **import** faculty / subjects / schedules, and whether imports may overwrite existing records | permission = the matching `*.manage` / `examination.schedule`; imports **never overwrite or rename** existing records and never create login accounts or master records |
| 51 | Whether subjects may be mapped into a **non-DRAFT curriculum** by import | refused (history of confirmed/retired curricula is preserved); mapping must be done on a DRAFT curriculum |
| 52 | **Annexure** categories, retention period, permitted file types and size | any category text; PDF/PNG/JPEG only, 10 MB maximum (engineering defaults — NDA to confirm); no deletion API exists |
| 53 | Whether an **amendment to a published result** needs more than one approver, and who may apply it | requester ≠ decider (`results.approve`) and requester ≠ applier (`results.amend`); applied only by linking a newer published version |
| 54 | Whether published HTML/DOCX/XLSX exports must embed fonts | PDF and HTML embed the bundled Devanagari font; DOCX/XLSX rely on the viewer's fonts |

## Added in Phase IV closeout

| # | Decision needed | Current behaviour / recommendation |
|---|---|---|
| 55 | May a **manual class reassignment exceed the capacity** that automatic allotment respects (`maxCapacity` of the allotment rule)? | **Existing behaviour (an implementation consequence, not an NDA-approved policy):** `POST /cadets/:id/allocate` checks cadet ACTIVE, class active, same course/year and a reason (≥3 chars) but does **not** check rule capacity, so a manual placement can push a class above `maxCapacity`; it is audited and the previous allocation is closed, not deleted. Automatic allotment counts such cadets as existing occupancy, so later runs will treat the class as full. **Recommended decision for the owner/NDA:** choose one of (a) keep unrestricted manual override with the reason as the audit trail, (b) warn but allow, or (c) refuse above capacity unless a privileged role supplies an override reason. Capacity is currently defined only on allotment rules, not on the class itself. Nothing is enforced until decided. |

## Added in Phase A (role architecture)

| # | Decision needed | Current behaviour / proposal |
|---|---|---|
| 56 | Who may view unmasked Aadhaar (`cadet.view_sensitive`) | Held only by SUPER_ADMIN in the new default matrix; INSTRUCTOR_ADMIN and restricted RESULT_ADMIN do not hold it. Owner to confirm whether INSTRUCTOR_ADMIN needs it for registration |
| 57 | May RESULT_ADMIN perform Exam-Admin manual class reallocation? | Not in the default matrix (EXAM_ADMIN and INSTRUCTOR_ADMIN hold `class.allocate`). If NDA wants it, a narrow delegated permission is to be added — not unrestricted academic administration |
| 58 | Whether Result Admin keeps `settings.manage` and `audit.read` | Kept for result-processing settings (absentee codes, compilation severities) and marks audit verification; user/session/backup powers were removed |
| 59 | Final list of incompatible role combinations | Proposed in `@nda/permissions` (`INCOMPATIBLE_ROLE_PAIRS`); enforced on every role assignment |

**Owner-directed technical defaults (2026-12-18), still subject to NDA approval:** #56 Aadhaar reveal (`cadet.view_sensitive`) is held by SUPER_ADMIN only; #57 manual reallocation by SUPER_ADMIN, INSTRUCTOR_ADMIN and EXAM_ADMIN, never RESULT_ADMIN; #58 RESULT_ADMIN has no `settings.manage`/`audit.read`, only `settings.results` (keys `marks.*`, `absentee.*`, `compilation.*`, `results.*`, `moderation.*`) and `audit.read_results` (examination/marks/grading/moderation/result entity types, never security or account events); #59 combination rules unchanged (INSTRUCTOR_ADMIN×RESULT_ADMIN etc.); new `reports.academic` gives Instructor Admin academic-operations reports only.
