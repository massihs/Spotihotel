"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/server/db/client";
import { endSession, requestMeta, startSession } from "@/server/auth/current";
import { recordAudit } from "@/server/audit";
import { isAppError } from "@/server/errors";
import { enforceRateLimit } from "@/server/infra/rate-limit";
import { loginSchema, signupSchema } from "@/server/modules/auth/schemas";
import { authenticate, registerOwner } from "@/server/modules/auth/service";
import { canPlatform } from "@/lib/platform-roles";
import { safeNext } from "@/lib/safe-next";
import { runAction } from "@/server/actions";
import { requestPasswordReset, resetPasswordWithCode } from "@/server/modules/auth/phone";

/** Actions return error *codes*; the client translates them. */
export type AuthFormState = {
  error?: "invalid_credentials" | "email_taken" | "rate_limited" | "validation" | "unknown";
  fieldErrors?: Record<string, string>;
  values?: Record<string, string>;
};

function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    out[key] ??= issue.message === "password_too_short" ? "password_too_short" : "validation";
  }
  return out;
}

export async function loginAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const raw = {
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
  };
  const parsed = loginSchema.safeParse(raw);
  if (!parsed.success)
    return { error: "validation", fieldErrors: fieldErrors(parsed.error), values: { email: raw.email } };

  const { ip } = await requestMeta();
  try {
    await enforceRateLimit("login", `${ip ?? "unknown"}:${parsed.data.email}`);
  } catch (e) {
    if (isAppError(e) && e.code === "RATE_LIMITED")
      return { error: "rate_limited", values: { email: raw.email } };
    throw e;
  }

  const user = await authenticate(db, parsed.data);
  if (!user) {
    await recordAudit(db, { action: "auth.login_failed", metadata: { email: parsed.data.email }, ip });
    return { error: "invalid_credentials", values: { email: raw.email } };
  }

  await startSession(user.id);
  await recordAudit(db, { action: "auth.login", actorUserId: user.id, ip });
  redirect(safeNext(formData.get("next")) ?? (canPlatform(user) ? "/admin" : "/dashboard"));
}

export async function signupAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const raw = {
    fullName: String(formData.get("fullName") ?? ""),
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
    restaurantName: String(formData.get("restaurantName") ?? ""),
    kind: "hotel",
  };
  const { password: _pw, ...safeValues } = raw;
  const parsed = signupSchema.safeParse(raw);
  if (!parsed.success)
    return { error: "validation", fieldErrors: fieldErrors(parsed.error), values: safeValues };

  const { ip } = await requestMeta();
  let restaurantId: string;
  try {
    await enforceRateLimit("signup", ip ?? "unknown");
    const result = await registerOwner(db, parsed.data, { ip });
    await startSession(result.user.id);
    restaurantId = result.restaurant.id;
  } catch (e) {
    if (isAppError(e) && e.code === "RATE_LIMITED") return { error: "rate_limited", values: safeValues };
    if (isAppError(e) && e.code === "CONFLICT")
      return { error: "email_taken", fieldErrors: { email: "email_taken" }, values: safeValues };
    console.error("[signup] failed", e);
    return { error: "unknown", values: safeValues };
  }
  redirect(`/dashboard/${restaurantId}`);
}

export async function logoutAction() {
  await endSession();
  redirect("/login");
}

/** Forgotten password, step 1: a code by SMS to the account's verified mobile (same answer either way). */
export async function requestResetAction(phone: string) {
  return runAction(async () => {
    const { ip } = await requestMeta();
    const res = await requestPasswordReset(db, phone, { ip });
    return { phone: res.phone };
  });
}

/** Step 2: code + new password. Signs the person in on success. */
export async function resetPasswordAction(phone: string, code: string, password: string) {
  return runAction(async () => {
    const { ip } = await requestMeta();
    const { userId } = await resetPasswordWithCode(db, { phone, code, password }, { ip });
    await startSession(userId);
  });
}
