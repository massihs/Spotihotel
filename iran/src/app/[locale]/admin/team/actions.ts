"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { db } from "@/server/db/client";
import { runAction } from "@/server/actions";
import { requestMeta, requireUser } from "@/server/auth/current";
import { notFound } from "@/server/errors";
import { addPlatformMember, setPlatformAccess } from "@/server/modules/admin/team";
import { PLATFORM_ACCESS } from "@/lib/platform-roles";

async function superAdmin() {
  const user = await requireUser();
  if (!user.isSuperAdmin) throw notFound();
  return user;
}

export async function addPlatformMemberAction(_prev: unknown, fd: FormData) {
  return runAction(async () => {
    const actor = await superAdmin();
    const { ip } = await requestMeta();
    const res = await addPlatformMember(
      db,
      actor,
      {
        email: String(fd.get("email") ?? ""),
        fullName: String(fd.get("fullName") ?? ""),
        password: String(fd.get("password") ?? ""),
        access: String(fd.get("access") ?? "") as "support",
      },
      ip,
    );
    refresh();
    return { accountCreated: res.accountCreated };
  });
}

const accessSchema = z.enum([...PLATFORM_ACCESS, "none"]);

export async function setPlatformAccessAction(userId: string, _prev: unknown, fd: FormData) {
  return runAction(async () => {
    const actor = await superAdmin();
    const { ip } = await requestMeta();
    const access = accessSchema.parse(fd.get("access"));
    await setPlatformAccess(db, actor, z.uuid().parse(userId), access === "none" ? null : access, ip);
    refresh();
  });
}
