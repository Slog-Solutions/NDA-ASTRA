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
