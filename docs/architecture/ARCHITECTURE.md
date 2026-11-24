# Architecture

```
Workstations ──HTTPS (NDA LAN)──► nginx ──► React build (static)
                                       └──► Node/Express API (127.0.0.1:4000) ──► PostgreSQL ──► local storage (photos, documents, encrypted backups)
```
No component calls the internet. Fonts are bundled (`@fontsource`), PDFs/XLSX/DOCX are generated in-process, there is no telemetry.

## Operating states
| State | Behaviour |
|---|---|
| A. Internet down, LAN up | Fully functional (nothing depends on the internet). |
| B. Client off the LAN | UI must show a disconnected state (web workstream). The API never has a write path that trusts the client; no marks are cached in browser storage. |
| C. Server/DB down | `GET /health` returns 503 `degraded`; API errors are generic with a request id; nothing is silently discarded — writes are transactional. |

## Backend layering
`modules/*` (routes + validation + authorization) → `policies/*` (record-level scope & lock rules) → `services/*` (audit, RBAC sync, backup) → Prisma. Result maths lives in the pure `@nda/academic-domain` package, with no I/O.
Cross-cutting: `middleware` (request id, session load, CSRF, `requireAuth`, `requirePermission`), `http.ts` (typed errors, central error handler — no stack traces to clients), `security/*` (Argon2id, AES-256-GCM, sessions, CIDR rules).

## Security model (summary)
* Server-side sessions; opaque token in an HttpOnly, SameSite=Lax cookie; only a SHA-256 of it is stored. Idle 30 min / absolute 10 h (configurable). Rotation on login; all sessions revoked on password change, role change, disable.
* CSRF: per-session token in `X-CSRF-Token` **and** Origin check. Rate-limited login + DB-backed lockout keyed on the submitted username (no enumeration).
* RBAC: permission registry shared with the UI; backend is authoritative; role grants are escalation-checked.
* Record-level: faculty↔subject↔class assignments; locks; published-result immutability.
* Audit: append-only `AuditEvent`, written **inside the same transaction** as the change; sensitive values (passwords, Aadhaar) are never audited.
* Aadhaar: AES-256-GCM field encryption, last-4 masking in all lists, explicit audited reveal.

## Result lifecycle
`DRAFT_MARKS → SUBMITTED → VALIDATED → LOCKED → PRELIMINARY → UNDER_REVIEW → (MODERATED) → APPROVED → PUBLISHED`
Marks side is per-entry (`DRAFT → SUBMITTED`; corrections thereafter). Compilation produces `PRELIMINARY` runs with a SHA-256 snapshot of every mark and the exact policy version used, idempotent by key. `APPROVED/PUBLISHED` require a **CONFIRMED** policy and complete marks; approver ≠ compiler. Publication writes immutable per-cadet payloads; withheld cadets are excluded; later policy edits cannot change them. Post-publication change = amendment request (decision recorded; application not automated until NDA defines it).

## Boundaries not crossed
* Internal DB/API are never exposed publicly. The cadet portal (`/portal`) is an internal service; an external publication service would receive **published payloads only** through a separately authorised transfer (pending decision #17) — not built.
* Integrations: adapter interface + **mock** adapters only; no connection to any NDA operational system.

## Known limits
Backups hold the dataset in memory while sealing (fine for this scale; stream for very large audit tables). Report/document generation is synchronous per request and recorded as a job row; a queue is a later step if volumes require it. Hindi shaping in generated PDFs relies on the bundled Noto Sans Devanagari via fontkit and should be visually checked on a real sample.
