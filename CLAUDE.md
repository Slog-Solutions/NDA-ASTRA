# NDA ASTRA — agent instructions

- **Single branch: `main`.** No other branches (local or remote). See `docs/development/AGENT_COORDINATION.md`.
- Stage explicit files only; never `git add .`, `reset --hard`, `clean -fd`, or force-push.
- **No dummy/fictional data in the normal database** (`nda_erms`). Demo data only in `nda_erms_demo`; tests only in `*_test` / `*_ci` / `*_claude_dev` databases.
- No invented NDA policies, formulas, grading bands or fabricated numbers; unavailable data shows as unavailable.
- Backend owns RBAC/record-level scope; the frontend never fakes success or counts.
- Backend = Claude; frontend = Antigravity (see coordination doc).
