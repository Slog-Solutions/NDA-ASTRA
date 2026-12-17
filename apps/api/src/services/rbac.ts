import { ALL_PERMISSIONS, DEFAULT_ROLE_PERMISSIONS, PERMISSIONS, ROLE_CODES, ROLE_LABELS } from "@nda/permissions";
import { prisma } from "../db.js";

/**
 * Idempotent. Registers every permission and system role.
 *
 * Default role→permission grants are applied in two ways, neither of which reverts administrator edits:
 *  1. a role with NO grants gets its defaults (fresh database);
 *  2. a permission introduced by a newer release (not yet recorded in `rbac.offered_permissions`) is offered ONCE
 *     to the roles whose default matrix includes it. Once recorded, an administrator removing it is respected.
 * On the first run against an existing database every permission already present is treated as already offered.
 */
export async function syncRbac() {
  const preexisting = (await prisma.permission.findMany({ select: { code: true } })).map((p) => p.code);
  for (const code of ALL_PERMISSIONS) {
    await prisma.permission.upsert({ where: { code }, update: { description: PERMISSIONS[code] }, create: { code, description: PERMISSIONS[code] } });
  }
  const perms = new Map((await prisma.permission.findMany()).map((p) => [p.code, p.id]));
  const roles = new Map<string, string>();
  for (const code of ROLE_CODES) {
    const role = await prisma.role.upsert({ where: { code }, update: { name: ROLE_LABELS[code] }, create: { code, name: ROLE_LABELS[code], isSystem: true } });
    roles.set(code, role.id);
    if ((await prisma.rolePermission.count({ where: { roleId: role.id } })) === 0)
      await prisma.rolePermission.createMany({ data: DEFAULT_ROLE_PERMISSIONS[code].map((p) => ({ roleId: role.id, permissionId: perms.get(p)! })), skipDuplicates: true });
  }
  const tracker = await prisma.systemSetting.findUnique({ where: { key: "rbac.offered_permissions" } });
  const offered = new Set<string>(Array.isArray(tracker?.value) ? (tracker!.value as string[]) : preexisting);
  const fresh = ALL_PERMISSIONS.filter((p) => !offered.has(p));
  if (fresh.length || !tracker) {
    for (const code of ROLE_CODES) {
      const grants = DEFAULT_ROLE_PERMISSIONS[code].filter((p) => fresh.includes(p));
      if (grants.length) await prisma.rolePermission.createMany({ data: grants.map((p) => ({ roleId: roles.get(code)!, permissionId: perms.get(p)! })), skipDuplicates: true });
    }
    await prisma.systemSetting.upsert({ where: { key: "rbac.offered_permissions" }, update: { value: [...ALL_PERMISSIONS] as never }, create: { key: "rbac.offered_permissions", value: [...ALL_PERMISSIONS] as never, description: "Permissions already offered to default roles; new ones are granted once, admin edits are never reverted." } });
  }
  const defaults: Record<string, { value: unknown; description: string }> = {
    "marks.correction.requires_approval": { value: false, description: "If true, marks corrections need a second person (marks.correct_approve) before applying. Pending NDA confirmation." },
    "backup.interval_hours": { value: 24, description: "Automatic backup interval in hours (0 disables)." },
    "backup.retention_days": { value: 30, description: "Backups older than this are expired (newest 3 always kept)." },
    "absentee.treatment_codes": { value: [], description: "Allowed absentee/ATC treatment codes (NDA policy). Empty = nothing can be resolved yet; calculation actions are mapped in the grading policy." },
    "compilation.require_locked_marks": { value: false, description: "If true, compiling unlocked marks is a BLOCKING issue instead of a warning. Pending NDA confirmation." },
    "compilation.severity_overrides": { value: {}, description: "Reclassify validation issue codes, e.g. {\"MARKS_NOT_LOCKED\":\"BLOCKING\"}." },
    "results.moderation_required": { value: false, description: "If true, a completed moderation is required before approval. Pending NDA confirmation." },
    "moderation.policy_authority": { value: null, description: "Authority (order/reference) approving the moderation policy. Null = moderation adjustments cannot be applied (pending NDA decision #7). Set via PUT /moderation/policy." },
    "marks.unlock.requires_approval_ref": { value: false, description: "If true, unlocking marks needs an approval reference." },
    "institution.timezone": { value: "Asia/Kolkata", description: "Institutional time zone used for deadline interpretation and display (pending official confirmation)." },
    "bootstrap.completed": { value: false, description: "Set true once the first Result Admin has been provisioned; disables the bootstrap command." },
  };
  for (const [key, d] of Object.entries(defaults)) {
    await prisma.systemSetting.upsert({ where: { key }, update: {}, create: { key, value: d.value as never, description: d.description } });
  }
}
