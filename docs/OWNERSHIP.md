# Ownership of the codebase

Two parties work in parallel. This file says who owns what so neither overwrites the other.

| Area | Owner | Notes |
|---|---|---|
| `apps/api/**`, `prisma/**`, `packages/academic-domain/**`, `packages/permissions/**`, `infra/**`, `docs/**` | **Backend (Claude)** | Database, API, RBAC, calculation engine, documents, deployment |
| `apps/web/src/lib/**`, `apps/web/src/context/**` | **Backend (Claude)** | Non-visual client plumbing: API client, session handling, auth context |
| `apps/web/src/features/*/services/**`, `apps/web/src/features/*/hooks/**` | **Backend (Claude)** | The integration layer: every call to the API, response mapping, error handling, state loading |
| `apps/web/src/features/*/types/**` | Shared | Types describing API data. Additive changes by either side; coordinate on breaking changes |
| `apps/web/src/**` pages, layouts, components, styles, assets, routes, sidebar, login design, Tailwind/CSS, theme | **Frontend (Antigravity)** | Visual design and page behaviour. The backend side does not edit these |

## Rules
1. A visual component that needs different data asks the integration layer (services/hooks); it does not call `fetch` itself.
2. If integration work needs a change in a visual component, the backend side documents the exact interface in `docs/backend/FRONTEND_INTEGRATION_P0.md` instead of editing the component.
3. Neither side merges or force-overwrites the other's branch. Changes arrive as reviewed branches.
4. Demo data lives in the demo seed only (`pnpm --filter @nda/api demo:reset`), never in client code.
5. A service function that fails **throws**; an empty API result **is empty**; no function returns success it did not receive from the server.
