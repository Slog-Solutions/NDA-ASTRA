# Backup & Restore

## What is produced
`*.ndabak` files in `$STORAGE_DIR/backups` (mode 0600): header `NDABAK1` + AES-256-GCM sealed payload. Key = `BACKUP_ENCRYPTION_KEY` (64 hex) if set, else derived (HKDF) from `FIELD_ENCRYPTION_KEY`. **Store the key separately from the backups; without it they are unreadable.**
Two engines: `logical-json` (default, portable, rehearsed in tests) and `pg_dump` custom format (set `PG_DUMP_PATH`; sealed the same way; **not exercised in this environment** — validate on the target server).

## Schedule & retention
`backup.interval_hours` (default 24, `0` disables) and `backup.retention_days` (default 30; newest 3 always kept) in `SystemSetting`, editable by `settings.manage`. The scheduler (inside the API process) checks every 10 minutes. Manual: `POST /admin/backups` (`backups.execute`).

## Verification
Every backup is verified immediately (hash, GCM authentication, row counts vs manifest). Re-verify any time: `POST /admin/backups/:id/verify` — tampering returns 422.

## Restore (CLI only — deliberately not an API)
1. **Rehearse first** on a scratch database:
   ```bash
   createdb -E UTF8 nda_scratch
   DATABASE_URL=postgresql://…/nda_scratch pnpm --filter @nda/api db:migrate
   pnpm --filter @nda/api restore -- --file /path/backup.ndabak --target postgresql://…/nda_scratch --yes
   ```
2. Production restore: stop the API, ensure migrations are current (`db:migrate`), then
   `pnpm --filter @nda/api restore -- --file <file> --yes`  → **replaces all data**; counts are verified against the backup manifest and the command fails loudly on any mismatch.
3. Start the API and spot-check (login, a published result, audit log).
For `pg_dump` backups: decrypt the payload with the same key (container format above), then `pg_restore --clean --no-owner -d nda_erms payload.dump`.

## Tested
`tests/workflow.test.ts` creates a backup, confirms no plaintext leaks, detects tampering, restores into a freshly migrated scratch database, and compares row counts and Hindi text.
The database **must be UTF-8** (`createdb -E UTF8`); a Windows default (WIN1252) cannot store Devanagari.
