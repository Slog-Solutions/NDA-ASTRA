# NDA ASTRA — Demonstration Runbook

All data in the demo database is **fictional** (60 cadets named `DEMO-0001…0060`, demo staff accounts, a *fictional
demonstration* grading policy). It lives in its own database, `nda_erms_demo`, so the normal development database
(`nda_erms`) is never touched. **No credentials are stored in this repository** — they are generated per seed run
into `.demo-credentials.txt` (git-ignored, project root).

## Versions (verified on this machine)
Node.js 22.18 (≥ 20 required) · pnpm 11.24.0 · embedded PostgreSQL 17 (started by the project; no Docker, no internet).

## One-time preparation (already done on this machine — repeat only on a new machine)
```powershell
cd "E:\SLOG PROJECTS\NDA-PUNE RESULT COMPILER PORTAL"
pnpm install                       # from the lockfile
pnpm db:start                      # starts the embedded PostgreSQL (port 54329) — leave running; or just use `pnpm dev`
# create the isolated demo database once (database name MUST end in _demo):
node --env-file=.env infra/scripts/db-admin.mjs create nda_erms_demo
$env:DATABASE_URL = "postgresql://nda:nda_dev_password@localhost:54329/nda_erms_demo?schema=public"
pnpm db:migrate                    # apply migrations to the demo DB
pnpm demo:seed                     # builds the demo dataset through the real API; writes .demo-credentials.txt
```
`pnpm demo:seed` **refuses** to run against any database whose name does not end in `_demo`, and does nothing if the
demo database already holds cadets (it never resets anything). To rebuild from scratch, drop and recreate
`nda_erms_demo` yourself, then migrate and seed again.

## Starting the demo (each time)
1. Make sure PostgreSQL is running: `pnpm db:start` (or the normal `pnpm dev` stack is up). Wait for
   “ready to accept connections”.
2. In a **second terminal**: `pnpm dev:demo`
   - Web app: **http://localhost:5174**  ·  API: http://localhost:4100/api/v1/health
   - This runs next to the normal dev stack (ports 5173/4000) and uses only the demo database.
3. Open http://localhost:5174 and sign in. Passwords are in `.demo-credentials.txt`.
4. Stop: press **Ctrl+C** in the `pnpm dev:demo` terminal (stops web and API). PostgreSQL keeps running until you stop it.

## Accounts (usernames only — passwords in `.demo-credentials.txt`)
| Username | Role | Use it to show |
|---|---|---|
| `demo.admin` | Result Administrator | dashboard, cadets, results lifecycle, reports, documents |
| `demo.examadmin` | Examination Administrator | exam setup, schedules |
| `demo.instructor1/2/3` | Instructor | marks entry, **bulk CSV import**, submission (scoped to assigned classes/subjects) |
| `demo.principal`, `demo.dcci` | Principal / DCCI | approval, moderation (separate people by design) |
| `demo.techadmin` | Technical Administrator | sessions, audit, backups — has **no** academic powers |
| `demo.monitor` | Official Monitor | read-only published results |
| `demo-0001` | Cadet | own published result (withheld cadet `demo-0020` sees none) |

## What the dataset contains
Class A (20 cadets): all marks submitted → compiled → moderation recorded (NO_CHANGE) → approved → **published**,
one cadet **withheld**. Class B: all marks submitted, compiled, **under review**. Class C: CAT-1 submitted; semester
exam only partly entered → validation shows real blocking issues; its **empty Semester Exam (Mathematics)** is the
assessment to use for the bulk-import demo. Hindi names exist on every cadet.

## Suggested sequence (≈20 min)
1. Sign in as `demo.admin` → **Dashboard** (all figures are database aggregates; hover nothing is hard-coded).
2. **Cadet Registry** → search `Aarav`, open a cadet → Devanagari name shown.
3. **Academic Setup** / **Faculty** / **Examinations** → masters, assignments, 24 assessments.
4. Sign out → `demo.instructor1` → **Marks Entry** → assessment *Semester Exam · DEMO-MTH101 · DEMO-CLS-C* →
   **Bulk Upload (CSV)** → *Download template* → fill marks → upload → review preview (a deliberately wrong row shows
   a row-level error and disables Commit) → **Commit import** → grid reloads → Save/Submit.
5. `demo.admin` → **Results & Grading** → Class A published, Class B under review; **Reconciliation** shows Class C blockers.
6. **Reports** / **Documents** → download PDF / XLSX / DOCX (tabulation, grades register, transcript, dossier).
   Documents carry the “TEMPLATE PENDING NDA APPROVAL” notice on purpose.
7. `demo-0001` → **cadet portal** shows only that cadet’s published result.
8. `demo.techadmin` → Administration → sessions, audit log, role/permission matrix (live from the database).

## Things to say honestly during the demo
* The grading policy in the demo database is a **fictional demonstration policy** confirmed through the normal
  endpoint with a fictional authority. NDA’s real policy has not been supplied; nothing here is an NDA decision.
* Relative grading, Best-5, Torch List, ADBD, Certificate Key, HSM/biometric/JNU integrations are **not** implemented
  because the specifications are missing (they fail closed or are clearly disabled).
* CGPA/SGPA shown are previews of the implemented credit-weighted formula, not NDA-confirmed rules.

## Recovery
| Symptom | Fix |
|---|---|
| `pnpm dev:demo` says a port is busy | something else uses 4100/5174 — stop it, or change `API_PORT/WEB_PORT/PORT` in `infra/scripts/dev-demo.mjs` |
| Login fails for every account | the seed was re-run and passwords changed → read the new `.demo-credentials.txt` |
| API returns database errors | PostgreSQL not running → `pnpm db:start`, wait for “ready to accept connections” |
| Dashboard shows “Unavailable” in a card | that section failed or is not permitted for the role (the reason is shown); retry |
| Need a clean demo | drop `nda_erms_demo`, recreate, `pnpm db:migrate`, `pnpm demo:seed` (never against `nda_erms`) |
