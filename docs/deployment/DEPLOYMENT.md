# Offline deployment (Linux server, internal LAN)

1. **Build machine (has internet once):** same OS/arch as the server. `pnpm install --frozen-lockfile`, `pnpm -r typecheck`, `pnpm test` (dev DB running), `pnpm --filter @nda/api build`, `pnpm --filter @nda/web build`, `pnpm offline:check`.
2. **Package:** archive the repo **including `node_modules`** (native modules: `@node-rs/argon2`, Prisma engines) plus Node LTS and PostgreSQL 16/17 installers. Nothing is downloaded on the server.
3. **Server:** install PostgreSQL; `createdb -E UTF8 nda_erms`; create a least-privilege role (`LOGIN`, owns the database, **no** SUPERUSER/CREATEDB/CREATEROLE).
4. **Config:** `/etc/nda-erms/env` (mode 0600, owner `nda-erms`) from `.env.example`: `NODE_ENV=production`, `COOKIE_SECURE=true`, `APP_ORIGIN=https://erms.nda.local`, a fresh `FIELD_ENCRYPTION_KEY`, optional separate `BACKUP_ENCRYPTION_KEY`, `STORAGE_DIR=/var/lib/nda-erms`, `ALLOW_DEMO_SEED=false` (the API refuses to start otherwise).
5. **Schema:** `pnpm --filter @nda/api db:migrate` (uses `migrate deploy`; never `migrate dev` in production).
6. **First admin:** see README → *First-run provisioning*.
7. **Services:** `infra/deployment/nda-erms-api.service` (systemd, hardened) and `infra/nginx/nda-erms.conf` (TLS from the NDA internal CA, CSP with `'self'` only, overwrites `X-Forwarded-For`).
8. **Verify:** `curl https://erms.nda.local/api/v1/health`; log in; check `GET /admin/system/status`; run a backup and a **restore rehearsal** (see BACKUP_RESTORE.md).
9. **Unplug test (required before go-live):** disconnect the server's uplink and repeat step 8; load the UI and confirm no failed network requests to non-LAN hosts in the browser dev-tools.

Logs: API logs JSON to stdout (journald). Secrets, cookies and passwords are redacted.
Upgrades: backup → stop → replace files → `db:migrate` → start.
