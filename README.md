# NDA-ERMS — Examination & Result Management System

LAN-hosted, internet-independent academic examination and result platform for the National Defence Academy.
Node/Express + PostgreSQL + Prisma API, React web client. Interface brand: **NDA Academic Command** (configurable; not an officially approved title).

> **Status: foundation phase.** Backend and database are functional and tested. The web UI is being built separately (see "Ownership"). All academic policy values are configurable data — none are invented. See [`docs/academic-policies/PENDING_NDA_DECISIONS.md`](docs/academic-policies/PENDING_NDA_DECISIONS.md).

## Layout
```
apps/api        Express API (TypeScript)      apps/web   React client (separate workstream)
packages/permissions      shared RBAC registry + nav     packages/academic-domain  pure grading/result engine
prisma/         schema + migrations           infra/     nginx, systemd, scripts       docs/  all documentation
```

## Quick start (development, Windows or Linux, no Docker, no internet after `pnpm install`)
```bash
pnpm install                                   # needs Node >= 20, pnpm
cp .env.example .env                           # then set FIELD_ENCRYPTION_KEY (64 hex) and DATABASE_URL
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"   # → FIELD_ENCRYPTION_KEY

pnpm db:start                                  # terminal 1: embedded PostgreSQL 17 on :54329 (UTF-8). Dev only.
pnpm db:migrate                                # apply migrations
pnpm db:seed                                   # FICTIONAL demo data (needs ALLOW_DEMO_SEED=true); prints demo logins once
pnpm dev:api                                   # terminal 2: API on :4000
pnpm dev:web                                   # terminal 3: web on :5173 (proxies /api → :4000)
```
Reset demo data any time: `pnpm db:reset-demo` (wipes **all** tables; refuses in production).

## First-run provisioning (production — no demo data, no default passwords)
```bash
NDA_BOOTSTRAP_PASSWORD='<strong password>' pnpm --filter @nda/api bootstrap -- --username <name> --display "<Full Name>"
# afterwards, a separate technical administrator (no marks/results powers):
NDA_BOOTSTRAP_PASSWORD='…' pnpm --filter @nda/api bootstrap -- --username <name> --role TECH_ADMIN
```
Bootstrap refuses to run again once a Result Admin exists.

## Tests & checks
```bash
pnpm --filter @nda/permissions test            # 4 tests
pnpm --filter @nda/academic-domain test        # 31 tests (exact-decimal grading engine, lifecycle, relative-grading plug-in interface)
pnpm --filter @nda/api test                    # 108 tests: auth, RBAC, scope, exams, marks, locks, audit, grading, compilation, lifecycle, reports, import, photos, portal, backup+restore (needs the dev DB running)
pnpm -r typecheck
pnpm offline:check                             # static audit: no external hosts / telemetry deps
```
Integration tests refuse to run unless `DATABASE_URL` points at localhost.

## Build & offline package
```bash
pnpm --filter @nda/api build                   # → apps/api/dist (bundled; runtime deps stay in node_modules)
pnpm --filter @nda/web build                   # → apps/web/dist (fonts bundled locally)
```
Copy the repo including `node_modules` (installed on a machine with matching OS/arch) to the server. See [`docs/deployment/DEPLOYMENT.md`](docs/deployment/DEPLOYMENT.md).

## API
Canonical base `/api/v1` (alias `/api`). Reference: [`docs/api/API.md`](docs/api/API.md). Roles/permissions: [`docs/permissions/PERMISSION_MATRIX.md`](docs/permissions/PERMISSION_MATRIX.md).

## Ownership / parallel work
The web client under `apps/web` is built in a separate workstream. Backend changes keep the API contract documented in `docs/api/API.md`; do not edit `apps/web` from backend work.

## Documentation index
Architecture `docs/architecture/ARCHITECTURE.md` · Deployment `docs/deployment/DEPLOYMENT.md` · Backup/restore `docs/deployment/BACKUP_RESTORE.md` · Security `docs/security/SECURITY_CHECKLIST.md` · Requirements `docs/requirements/REQUIREMENTS_TRACEABILITY.md` · Pending decisions `docs/academic-policies/PENDING_NDA_DECISIONS.md`
