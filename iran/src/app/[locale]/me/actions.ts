"use server";

import { refresh } from "next/cache";
import { db } from "@/server/db/client";
import { runAction } from "@/server/actions";
import { getCurrentSession, requestMeta } from "@/server/auth/current";
import { unauthenticated } from "@/server/errors";
import {
  changePassword,
  confirmPhoneVerification,
  requestPhoneVerification,
  updateMyName,
} from "@/server/modules/auth/phone";

async function session() {
  const s = await getCurrentSession();
  if (!s) throw unauthenticated();
  return s;
}

export async function sendPhoneCodeAction(phone: string) {
  return runAction(async () => {
    const s = await session();
    const { ip } = await requestMeta();
    return requestPhoneVerification(db, s.user, phone, { ip });
  });
}

export async function confirmPhoneAction(phone: string, code: string) {
  return runAction(async () => {
    const s = await session();
    const { ip } = await requestMeta();
    await confirmPhoneVerification(db, s.user, phone, code, { ip });
    refresh();
  });
}

export async function changePasswordAction(_prev: unknown, fd: FormData) {
  return runAction(async () => {
    const s = await session();
    const { ip } = await requestMeta();
    await changePassword(
      db,
      s.user,
      s.sessionId,
      { current: String(fd.get("current") ?? ""), password: String(fd.get("password") ?? "") },
      { ip },
    );
  });
}

export async function updateNameAction(_prev: unknown, fd: FormData) {
  return runAction(async () => {
    const s = await session();
    await updateMyName(db, s.user.id, fd.get("fullName"));
    refresh();
  });
}
