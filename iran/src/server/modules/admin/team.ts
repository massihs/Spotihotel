import { and, desc, eq, isNotNull, isNull, ne, or, sql } from "drizzle-orm";
import { z } from "zod";
import type { Database, DbOrTx } from "@/server/db/client";
import { auditLogs, restaurants, users } from "@/server/db/schema";
import { recordAudit } from "@/server/audit";
import { hashPassword } from "@/server/auth/password";
import { AppError, forbidden, notFound } from "@/server/errors";
import { emailSchema, passwordSchema } from "@/server/modules/auth/schemas";
import { PLATFORM_ACCESS, platformAccess, type PlatformAccess } from "@/lib/platform-roles";

/** The columns that grant a platform access level. */
function accessColumns(access: PlatformAccess | null) {
  return access === "super"
    ? { isSuperAdmin: true, platformRole: null }
    : { isSuperAdmin: false, platformRole: access };
}

export async function listPlatformTeam(db: DbOrTx) {
  const rows = await db
    .select({
      id: users.id,
      email: users.email,
      fullName: users.fullName,
      isSuperAdmin: users.isSuperAdmin,
      platformRole: users.platformRole,
      status: users.status,
      lastLoginAt: users.lastLoginAt,
    })
    .from(users)
    .where(and(isNull(users.deletedAt), or(eq(users.isSuperAdmin, true), isNotNull(users.platformRole))))
    .orderBy(desc(users.isSuperAdmin), users.fullName);
  return rows.map((r) => ({ ...r, access: platformAccess(r) }));
}

export const addPlatformMemberSchema = z.object({
  email: emailSchema,
  fullName: z
    .string()
    .trim()
    .max(160)
    .optional()
    .transform((v) => (v ? v : undefined)),
  /** Only used (and required) when the account does not exist yet. */
  password: z
    .string()
    .optional()
    .transform((v) => (v ? v : undefined))
    .pipe(passwordSchema.optional()),
  access: z.enum(PLATFORM_ACCESS),
});

type Actor = { id: string; isSuperAdmin: boolean };

function assertSuper(actor: Actor) {
  if (!actor.isSuperAdmin) throw notFound();
}

/** Gives a platform access level to an account, creating the account when it does not exist. */
export async function addPlatformMember(
  db: Database,
  actor: Actor,
  raw: z.input<typeof addPlatformMemberSchema>,
  ip?: string | null,
) {
  assertSuper(actor);
  const input = addPlatformMemberSchema.parse(raw);
  const passwordHash = input.password ? await hashPassword(input.password) : null;
  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select({
        id: users.id,
        isSuperAdmin: users.isSuperAdmin,
        platformRole: users.platformRole,
        deletedAt: users.deletedAt,
      })
      .from(users)
      .where(sql`lower(${users.email}) = ${input.email}`)
      .limit(1);
    if (existing?.deletedAt) throw new AppError("CONFLICT", "account_deleted", { field: "email" });
    if (existing && platformAccess(existing))
      throw new AppError("CONFLICT", "already_admin", { field: "email" });
    let userId = existing?.id;
    const created = !existing;
    if (existing) {
      await tx.update(users).set(accessColumns(input.access)).where(eq(users.id, existing.id));
    } else {
      if (!input.fullName) throw new AppError("VALIDATION", "name_required", { field: "fullName" });
      if (!passwordHash) throw new AppError("VALIDATION", "password_required", { field: "password" });
      const [row] = await tx
        .insert(users)
        .values({
          email: input.email,
          fullName: input.fullName,
          passwordHash,
          ...accessColumns(input.access),
        })
        .returning({ id: users.id });
      userId = row!.id;
    }
    await recordAudit(tx, {
      action: "platform.admin_added",
      actorUserId: actor.id,
      entityType: "user",
      entityId: userId,
      metadata: { email: input.email, access: input.access, accountCreated: created },
      ip,
    });
    return { userId: userId!, accountCreated: created };
  });
}

/** Changes (or, with null, removes) a team member's platform access. */
export async function setPlatformAccess(
  db: Database,
  actor: Actor,
  userId: string,
  access: PlatformAccess | null,
  ip?: string | null,
) {
  assertSuper(actor);
  if (userId === actor.id) throw forbidden("cannot_edit_self");
  return db.transaction(async (tx) => {
    // Serialises concurrent demotions so the platform can never lose its last super admin.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('platform_team'))`);
    const [target] = await tx
      .select({
        id: users.id,
        email: users.email,
        isSuperAdmin: users.isSuperAdmin,
        platformRole: users.platformRole,
      })
      .from(users)
      .where(and(eq(users.id, userId), isNull(users.deletedAt)));
    const before = target ? platformAccess(target) : null;
    if (!target || !before) throw notFound();
    if (before === access) return;
    if (before === "super") {
      const [other] = await tx
        .select({ id: users.id })
        .from(users)
        .where(
          and(
            eq(users.isSuperAdmin, true),
            eq(users.status, "active"),
            isNull(users.deletedAt),
            ne(users.id, userId),
          ),
        )
        .limit(1);
      if (!other) throw forbidden("last_super_admin");
    }
    await tx.update(users).set(accessColumns(access)).where(eq(users.id, userId));
    await recordAudit(tx, {
      action: access ? "platform.admin_changed" : "platform.admin_removed",
      actorUserId: actor.id,
      entityType: "user",
      entityId: userId,
      metadata: { email: target.email, from: before, to: access },
      ip,
    });
  });
}

/** What the platform team did lately: access changes, suspensions, plans, music. */
export async function platformJournal(db: DbOrTx, limit = 60) {
  return db
    .select({
      id: auditLogs.id,
      action: auditLogs.action,
      metadata: auditLogs.metadata,
      createdAt: auditLogs.createdAt,
      actorName: users.fullName,
      actorEmail: users.email,
      restaurantName: restaurants.name,
    })
    .from(auditLogs)
    .leftJoin(users, eq(users.id, auditLogs.actorUserId))
    .leftJoin(restaurants, eq(restaurants.id, auditLogs.restaurantId))
    .where(
      or(
        sql`${auditLogs.action} like 'platform.%'`,
        sql`${auditLogs.action} like 'admin.%'`,
        sql`${auditLogs.action} like 'music.theme%'`,
      ),
    )
    .orderBy(desc(auditLogs.createdAt))
    .limit(limit);
}
