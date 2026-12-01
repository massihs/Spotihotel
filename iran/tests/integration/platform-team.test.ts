import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { db } from "@/server/db/client";
import { auditLogs, users } from "@/server/db/schema";
import { addPlatformMember, listPlatformTeam, setPlatformAccess } from "@/server/modules/admin/team";
import { authenticate } from "@/server/modules/auth/service";
import { loadRestaurantContext } from "@/server/tenancy";
import { platformAccess } from "@/lib/platform-roles";
import {
  TEST_PASSWORD,
  createOwnerWithRestaurant,
  createUser,
  toSessionUser,
  uniqueEmail,
} from "../helpers/factories";

describe("platform team", () => {
  it("creates a limited admin who can sign in but never enter a hotel", async () => {
    const { user: boss } = await createUser({ superAdmin: true });
    const email = uniqueEmail("support");
    const res = await addPlatformMember(db, boss, {
      email,
      fullName: "Sara Support",
      password: TEST_PASSWORD,
      access: "support",
    });
    expect(res.accountCreated).toBe(true);

    const signedIn = await authenticate(db, { email, password: TEST_PASSWORD });
    expect(platformAccess(signedIn!)).toBe("support");
    expect((await listPlatformTeam(db)).find((u) => u.id === res.userId)?.access).toBe("support");

    // A hotel's own dashboard stays closed to a limited role.
    const { restaurant } = await createOwnerWithRestaurant("Hotel X");
    await expect(loadRestaurantContext(db, toSessionUser(signedIn!), restaurant.id)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });

    const [log] = await db.select().from(auditLogs).where(eq(auditLogs.entityId, res.userId));
    expect(log).toMatchObject({ action: "platform.admin_added", actorUserId: boss.id });
  });

  it("grants access to an existing account and refuses duplicates", async () => {
    const { user: boss } = await createUser({ superAdmin: true });
    const { user } = await createUser();
    await addPlatformMember(db, boss, { email: user.email, access: "sales" });
    const [row] = await db.select().from(users).where(eq(users.id, user.id));
    expect(row).toMatchObject({ platformRole: "sales", isSuperAdmin: false });
    await expect(addPlatformMember(db, boss, { email: user.email, access: "support" })).rejects.toMatchObject(
      {
        message: "already_admin",
      },
    );
  });

  it("requires a name and password for a new account", async () => {
    const { user: boss } = await createUser({ superAdmin: true });
    await expect(
      addPlatformMember(db, boss, { email: uniqueEmail("x"), access: "support" }),
    ).rejects.toMatchObject({ message: "name_required" });
  });

  it("only lets a super admin manage the team, never their own access", async () => {
    const { user: boss } = await createUser({ superAdmin: true });
    const { user: other } = await createUser();
    await addPlatformMember(db, boss, { email: other.email, access: "sales" });
    const sales = { id: other.id, isSuperAdmin: false };
    await expect(
      addPlatformMember(db, sales, {
        email: uniqueEmail("y"),
        fullName: "Y",
        password: TEST_PASSWORD,
        access: "super",
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(setPlatformAccess(db, boss, boss.id, null)).rejects.toMatchObject({
      message: "cannot_edit_self",
    });
  });

  it("changes and removes access, promoting to super admin and back", async () => {
    const { user: boss } = await createUser({ superAdmin: true });
    const { user } = await createUser();
    await addPlatformMember(db, boss, { email: user.email, access: "support" });
    await setPlatformAccess(db, boss, user.id, "super");
    let [row] = await db.select().from(users).where(eq(users.id, user.id));
    expect(row).toMatchObject({ isSuperAdmin: true, platformRole: null });
    await setPlatformAccess(db, boss, user.id, null);
    [row] = await db.select().from(users).where(eq(users.id, user.id));
    expect(platformAccess(row!)).toBeNull();
    const actions = (await db.select().from(auditLogs).where(eq(auditLogs.entityId, user.id))).map(
      (l) => l.action,
    );
    expect(actions.sort()).toEqual([
      "platform.admin_added",
      "platform.admin_changed",
      "platform.admin_removed",
    ]);
  });

  it("never removes the last active super admin", async () => {
    const { user: a } = await createUser({ superAdmin: true });
    const { user: b } = await createUser({ superAdmin: true });
    // Only these two remain super admins for this check.
    await db.update(users).set({ isSuperAdmin: false }).where(eq(users.isSuperAdmin, true));
    await db.update(users).set({ isSuperAdmin: true }).where(eq(users.id, a.id));
    await db.update(users).set({ isSuperAdmin: true }).where(eq(users.id, b.id));
    await setPlatformAccess(db, a, b.id, "support");
    await db.update(users).set({ status: "disabled" }).where(eq(users.id, a.id));
    // b (now support) is promoted back by a: allowed while a is still flagged super.
    await setPlatformAccess(db, a, b.id, "super");
    // a is disabled, so demoting b would leave no active super admin.
    await expect(setPlatformAccess(db, a, b.id, "sales")).rejects.toMatchObject({
      message: "last_super_admin",
    });
  });
});
