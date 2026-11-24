# Security checklist

Legend: ✅ implemented & tested · 🟡 implemented, needs deployment action · ⛔ not done

| Control | State | Notes |
|---|---|---|
| Argon2id password hashing | ✅ | OWASP interactive parameters |
| Password policy (12+, mixed, symbol), change forced for issued credentials | ✅ | values pending NDA sign-off (#20) |
| HttpOnly + SameSite=Lax session cookie, token hashed at rest | ✅ | `Secure` flag via `COOKIE_SECURE` (**must be true in prod**; enforced at startup) |
| CSRF (token + Origin) | ✅ | tested |
| Login rate limit + username-keyed lockout, no enumeration | ✅ | tested |
| Session idle/absolute expiry, rotation, revoke on credential/role change | ✅ | |
| Backend RBAC + record-level scope + SoD | ✅ | tested |
| Locks enforced server-side incl. admin path | ✅ | tested |
| Append-only audit in same transaction | ✅ | no UPDATE/DELETE route exists; 🟡 also revoke UPDATE/DELETE on `AuditEvent` from the app DB role |
| Aadhaar encryption + masking + audited reveal | ✅ | key custody is a deployment duty |
| Input validation (Zod) on all bodies/queries | ✅ | Prisma parameterised queries only (raw SQL uses fixed identifiers) |
| Upload validation (magic bytes, size cap, server-generated names) | ✅ | tested |
| CSV/XLSX formula-injection neutralised | ✅ | tested |
| Security headers/CSP | ✅ API · 🟡 web via nginx conf | |
| Generic 500s with request id; secrets redacted from logs | ✅ | |
| Trusted-network login rules (CIDR) with self-lockout guard | ✅ | `trust proxy` enabled only in production behind nginx |
| TLS on the LAN | 🟡 | nginx conf provided; certificates from NDA CA |
| Least-privilege DB role | 🟡 | document in DEPLOYMENT step 3 |
| Encrypted, verified backups + rehearsed restore | ✅ | `pg_dump` engine untested here |
| Dependency audit (`pnpm audit`) | ⛔ | needs internet; run on the build machine |
| Penetration test / independent review | ⛔ | required before production |
| Certificate-Key moderation security | ⛔ | mechanism undefined; endpoint returns 501 by design |
| Multi-factor authentication | ⛔ | not requested; consider |
