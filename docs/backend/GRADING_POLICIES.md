# Grading policies (Phase 2)

> **No NDA grading value exists anywhere in the code.** Bands, grade points, pass marks, rounding, absence treatment and relative-grading rules are **data** in `PolicyVersion` rows, supplied and confirmed by authorised humans. The only shipped policy is a fictional DEMO one, labelled as such, which can never be confirmed.

## Model
`AcademicPolicy` (code, kind) → `PolicyVersion` (version, status, mode, rounding, effective dates, `config` JSON) → `GradeBand[]`.
* **Status:** `DRAFT` (editable) → `CONFIRMED` (immutable, usable for final results) → `RETIRED`. `DEMO` is a development-only status that **cannot** be confirmed.
* **Mode:** `ABSOLUTE` (implemented) or `RELATIVE` (architecture only, see below).
* **Rounding:** `roundingDecimals` (0–4) + `roundingMode` (`HALF_UP`, `HALF_EVEN`, `DOWN`, `UP`) — applied to subject percentages and to SGPA/CGPA. Arithmetic is exact decimal (decimal.js), never binary floating point; `1.005 → 1.01`, `2.675 → 2.68`, results are identical across runs.
* **Effective dates:** `effectiveFrom` / `effectiveTo`. A policy outside its window raises the `POLICY_NOT_EFFECTIVE` validation warning. Retiring a policy sets `effectiveTo` and ends its assignments; **old results keep their own snapshot** and never change.

## Bands and validation
A band is `{grade, minPercent, maxPercent?, gradePoint, isPass}`. A percentage maps to the band with the highest `minPercent ≤ percentage` (lower bound inclusive).
Structural validation (never a judgement on NDA policy) — `POST /grading-policies/versions`, `PATCH`, `…/validate`:

| Code | Meaning |
|---|---|
| `EMPTY` | no bands |
| `DUPLICATE_GRADE` | a grade label used twice |
| `OVERLAP` | two bands start at the same minimum, or an explicit `maxPercent` reaches the next band's minimum |
| `GAP` | with explicit maxima: a hole wider than one rounding step (so some percentage would have no grade), or the top band stops below 100 |
| `NO_ZERO_BAND` | nothing starts at 0 % |
| `MIN_OUT_OF_RANGE` / `MAX_INVALID` | outside 0–100, or max below min |
| warning `NON_MONOTONIC_POINTS` | higher marks earn fewer grade points (allowed, flagged) |

Examples: `0–50 / 50–100` ⇒ `OVERLAP`; `0–39 / 40–100` at 2 dp ⇒ `GAP` (39.5 has no grade); `0–39.99 / 40–100` ⇒ valid.
Invalid definitions are refused with `422 POLICY_INVALID` and `details:{errors[], warnings[]}`. A policy with errors cannot be confirmed.

## Versioning and confirmation
* `POST /grading-policies/versions` always creates a **new DRAFT version** (`version = previous + 1`) with a mandatory `authority` (who approved these values).
* `PATCH /grading-policies/versions/:id` edits a DRAFT only; confirmed/retired ⇒ `409 POLICY_IMMUTABLE`.
* `POST …/confirm {reason}` (needs `grading.configure`; reason must cite the NDA authority) — refuses DEMO, non-DRAFT and invalid definitions. `POST …/retire {reason}`.
* Every change is audited.

## Which policy applies to a subject
Resolved per subject, in this order:
1. an explicit `policyVersionId` on its assessments (conflicting values ⇒ `POLICY_CONFLICT`);
2. the **most specific active assignment** effective now — `POST /grading-policies/assignments {policyVersionId, subjectId?, streamId?, semesterId?, effectiveFrom?, effectiveTo?}` (specificity: subject+stream+semester > subject > stream+semester > stream > semester; at least one scope field is required; an identical active scope ⇒ `ASSIGNMENT_CLASH`);
3. the run's default `policyVersionId` (optional);
4. otherwise `POLICY_MISSING` — compilation is blocked with a **configuration-required** response and nothing is graded.

A run may therefore use several policies (e.g. subject-specific variations); every `SubjectResult` stores its `policyVersionId` and the run snapshot stores each policy's full content.

## Absence / ATC treatment (policy-defined)
`config.absenceTreatments = { "<CODE>": {"action":"EXCLUDE"} | {"action":"AWARD_PERCENT","percent":0-100} }`
* `EXCLUDE` — the assessment is removed and the remaining weights are renormalised (all excluded ⇒ incomplete).
* `AWARD_PERCENT` — the cadet is credited `percent`% of the assessment's maximum.
* Codes themselves are enabled by the setting `absentee.treatment_codes`. **Neither list ships with values.** Without a mapped code, an absence leaves the subject incomplete.

## Relative grading — architecture only
The approved NDA method is unknown, so **no method is implemented or registered**. What exists:
* `mode = RELATIVE` + `config.relative = { method, comparisonGroup: CLASS|COURSE|SUBJECT_ALL_CLASSES, minPopulation, …method-specific }` validated as an envelope (`RELATIVE_CONFIG` errors otherwise).
* A strategy interface (`RelativeGradingStrategy { method, validateConfig, assign }`) and a registry in `@nda/academic-domain`; the formula will be a plug-in that is validated, unit-tested and registered.
* The engine enforces `minPopulation`, and returns structured errors with `code` ∈ `RELATIVE_CONFIG_INVALID`, `RELATIVE_STRATEGY_NOT_IMPLEMENTED`, `RELATIVE_POPULATION_TOO_SMALL`.
* In validation this surfaces as `RELATIVE_NOT_READY` (blocks compilation ⇒ `422 POLICY_CONFIGURATION_REQUIRED`). Compiling by class can only serve `comparisonGroup = CLASS`.
* `GET /grading-policies/relative-methods` lists registered methods (currently none) and what a policy must provide.
* A **fictional** rank-split strategy exists *only inside the unit tests* to prove the plug-in path; it is not registered in the running system.

## Calculation chain (pure functions, independently testable — `packages/academic-domain`)
`AssessmentCalculationService` (exact weighted % with absence treatment) → `GradingPolicyService` (band lookup, band validation, finalization guard) → `SubjectResultService` (absolute per cadet; population-level for relative) → `SemesterResultService` (credit-weighted grade-point average, SGPA-like) → `CumulativeResultService` (same average over prior PUBLISHED semesters + this one, CGPA-like).
Results explain themselves: each `SubjectResult.explanation` stores every assessment's obtained/max/weight/absence/treatment/contribution, the exact (unrounded) weighted percentage, the rounded value and the band (`GET /results/:id/explain?cadetId=`).

## What NDA must still supply
Grade bands, grade points, pass criteria and rounding; the relative-grading formula; absence/ATC treatment codes and their calculation actions; whether weightages must total 100; repeat/backlog rules for cumulative results; whether SGPA/CGPA are used at all and their exact formulas. See `docs/academic-policies/PENDING_NDA_DECISIONS.md`.
