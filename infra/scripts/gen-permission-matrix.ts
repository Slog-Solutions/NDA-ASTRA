// Generates docs/permissions/PERMISSION_MATRIX.md from the code registry (single source of truth).
//   pnpm exec tsx infra/scripts/gen-permission-matrix.ts
import fs from "node:fs";
import path from "node:path";
import { ALL_PERMISSIONS, DEFAULT_ROLE_PERMISSIONS, PERMISSIONS, ROLE_CODES, ROLE_LABELS } from "../../packages/permissions/src/index.ts";

const head = `| Permission | Description | ${ROLE_CODES.map((r) => ROLE_LABELS[r]).join(" | ")} |\n|---|---|${ROLE_CODES.map(() => ":-:").join("|")}|`;
const rows = ALL_PERMISSIONS.map((p) => `| \`${p}\` | ${PERMISSIONS[p]} | ${ROLE_CODES.map((r) => (DEFAULT_ROLE_PERMISSIONS[r].includes(p) ? "●" : "")).join(" | ")} |`);
const md = `# Role / Permission Matrix (PROPOSED DEFAULTS)

> Generated from \`packages/permissions/src/index.ts\`. These are **proposed** defaults pending NDA confirmation (pending decision #22).
> The matrix is editable at runtime (\`PUT /admin/roles/:id/permissions\`, audited); startup never reverts edits.

${head}\n${rows.join("\n")}

## Record-level scope (enforced in addition to the matrix)
- **Marks read/enter:** \`marks.enter\` / \`marks.read\` apply only to assessments whose subject **and** class are in the user's active \`FacultySubjectAssignment\`. \`marks.read_all\` and \`marks.enter_admin\` lift this.
- **Locks:** apply to every write path including administrators; only \`marks.unlock\` releases them, with a recorded reason.
- **Results:** unpublished runs require \`results.read_unpublished\`; cadets see only their own published rows.
- **Role grants:** a role can be granted only by someone who already holds all of its permissions.
- **Separation of duties:** compiler ≠ approver; correction requester ≠ approver; moderation requester ≠ decider; \`TECH_ADMIN\` holds no marks/results permission.
`;
const out = path.resolve(import.meta.dirname, "../../docs/permissions/PERMISSION_MATRIX.md");
fs.writeFileSync(out, md);
console.log("wrote", out);
