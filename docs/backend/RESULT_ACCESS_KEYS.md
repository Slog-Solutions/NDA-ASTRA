# Result access keys — lifecycle and API contract

Migration `20261219180000_persistent_result_access_keys` (additive; existing rows are untouched and become `mode = SINGLE_USE`).

## Modes (`ResultAccessCode.mode`)
| Mode | Expiry | Behaviour |
|---|---|---|
| `SINGLE_USE` (legacy) | required (≤ 60 days) | consumed by the first successful verification (`usedAt`); status `REDEEMED` afterwards |
| `REUSABLE` | required (`validDays` ≤ 3650) | repeatable until `expiresAt`; status stays `ACTIVE` after use |
| `PERMANENT` | `null` | repeatable, valid until revoked or replaced; belongs to the cadet, not to one publication |

A key is a credential only: a valid key unlocks the signed-in cadet's session (`Session.resultsUnlockKeyId`). What the portal then returns is still limited to that cadet's own publication snapshots (withheld cadets are never in a publication, superseded versions are flagged). Revocation or expiry of the unlocking key locks the session immediately (re-checked on every portal request). Consumed legacy keys and revoked keys are never reactivated.

## Staff API (`results.issue_access_code`)
- `POST /result-access/keys` — body `{ cadetIds? | runId? | allEligible?, mode?, validDays?, replaceExisting?, reason? }`. `mode` omitted ⇒ `PERMANENT` without `validDays`, legacy `SINGLE_USE` with it. `PERMANENT` + `validDays` / `REUSABLE` without `validDays` ⇒ 422 `INVALID_KEY_POLICY`. Cadets who already hold an **active** key are **skipped** unless `replaceExisting` (needs `reason`, ≥ 5 chars, else 422 `REASON_REQUIRED`). Response `201 { issued[], skipped[], failed[], counts:{created,replaced,skipped,failed} }`; plaintext keys appear only here. Per-cadet transaction under `pg_advisory_xact_lock` ⇒ concurrent issue/replace cannot produce two active keys.
- `GET /result-access/keys` — history with `mode`, `useCount`, `lastVerifiedAt`, `revokedBy/Reason`, `replacedByKeyId`, IST fields; filters `status`, `mode`, `q`, `cadetId`.
- `POST /result-access/keys/:id/revoke` `{ reason? }` — also valid for a used reusable key; 409 for revoked / consumed single-use.
- `GET /result-access/eligible?runId=` — per cadet `keyStatus`, `keyMode`, `keyExpiresAt`, `keyLastVerifiedAt`.

## Cadet API
`POST /portal/redeem {key}` — verifies a key of **that** cadet (another cadet's key never matches), throttled (5 failures / 15 min per IP or Academy Number). Audit events `result_access.issued|replaced|revoked|verified` carry ids and modes, never key material. Keys are hashed (SHA-256 with a fixed namespace) at rest; generated with `crypto.randomBytes`, 12 characters from a 31-symbol alphabet (~59 bits) — adequate for a throttled online credential; to be confirmed by NDA IT policy.

## Legacy → persistent transition (owner decision required)
Nothing is converted automatically. On `nda_erms`: Cadet 1's key is consumed (`REDEEMED`, history kept) → Result Admin uses **Issue** to give a persistent key. Cadet 2's key is still active (single-use, unredeemed) → Result Admin uses **Replace…** (reason required) to supersede it; the old row is revoked with `supersededById` set.

## Open NDA decisions
Whether keys should be permanent by default or time-limited; key length/format; whether a new publication should require re-verification; rotation policy.
