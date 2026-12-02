import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { and, desc, eq, gt, isNotNull, isNull, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { edition } from "@/config/edition";
import { normalizeIranMobile } from "@/lib/phone";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import { revokeAllUserSessions } from "@/server/auth/sessions";
import { recordAudit } from "@/server/audit";
import type { Database, DbOrTx } from "@/server/db/client";
import { authSessions, userOtps, users } from "@/server/db/schema";
import { AppError } from "@/server/errors";
import { enforceRateLimit } from "@/server/infra/rate-limit";
import { sendCode } from "@/server/infra/sms";
import { passwordSchema } from "./schemas";

/**
 * Mobile number of a team account (owner, staff, platform admin) and what it unlocks: resetting a
 * forgotten password by SMS. A number is stored only once a code sent to it was typed back, so a
 * typo can never hand the account to a stranger.
 */
const CODE_TTL_MS = 10 * 60_000;
const CODE_TRIES = 5;
type Purpose = "verify_phone" | "reset_password";

const codeHash = (purpose: Purpose, phone: string, code: string) =>
  createHmac("sha256", process.env.APP_SECRET ?? "dev")
    .update(`user-otp:${purpose}:${phone}:${code}`)
    .digest("hex");

export function parseMobile(raw: unknown) {
  const n = normalizeIranMobile(String(raw ?? ""));
  if (!n) throw new AppError("VALIDATION", "invalid_phone", { field: "phone" });
  return n;
}

async function issueCode(db: DbOrTx, userId: string, purpose: Purpose, phone: string) {
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  // A new code replaces the earlier ones of the same purpose.
  await db
    .update(userOtps)
    .set({ consumedAt: new Date() })
    .where(and(eq(userOtps.userId, userId), eq(userOtps.purpose, purpose), isNull(userOtps.consumedAt)));
  await db.insert(userOtps).values({
    userId,
    purpose,
    phone,
    codeHash: codeHash(purpose, phone, code),
    expiresAt: new Date(Date.now() + CODE_TTL_MS),
  });
  const fa = edition.defaultLocale === "fa";
  const text =
    purpose === "reset_password"
      ? fa
        ? `کد بازیابی رمز اسپاتی‌هتل: ${code}\nاگر شما درخواست نداده‌اید، این پیام را نادیده بگیرید.`
        : `Spotihotel password reset code: ${code}`
      : fa
        ? `کد تأیید موبایل اسپاتی‌هتل: ${code}\nاین کد را به کسی ندهید.`
        : `Spotihotel verification code: ${code}`;
  await sendCode(phone, code, text);
}

/** Checks and consumes a code; returns the account it belongs to. */
async function consumeCode(db: DbOrTx, purpose: Purpose, phone: string, rawCode: string, userId?: string) {
  const code = String(rawCode ?? "").replace(/\D/g, "");
  await enforceRateLimit("userVerify", `${purpose}:${phone}`);
  const [otp] = await db
    .select()
    .from(userOtps)
    .where(
      and(
        eq(userOtps.phone, phone),
        eq(userOtps.purpose, purpose),
        isNull(userOtps.consumedAt),
        gt(userOtps.expiresAt, new Date()),
        ...(userId ? [eq(userOtps.userId, userId)] : []),
      ),
    )
    .orderBy(desc(userOtps.createdAt))
    .limit(1);
  if (!otp || otp.attempts >= CODE_TRIES) throw new AppError("VALIDATION", "code_expired", { field: "code" });
  const ok =
    code.length === 6 &&
    timingSafeEqual(Buffer.from(codeHash(purpose, phone, code)), Buffer.from(otp.codeHash));
  if (!ok) {
    await db
      .update(userOtps)
      .set({ attempts: sql`${userOtps.attempts} + 1` })
      .where(eq(userOtps.id, otp.id));
    throw new AppError("VALIDATION", otp.attempts + 1 >= CODE_TRIES ? "code_expired" : "code_invalid", {
      field: "code",
    });
  }
  // Single use, even under a double submit.
  const [used] = await db
    .update(userOtps)
    .set({ consumedAt: new Date() })
    .where(and(eq(userOtps.id, otp.id), isNull(userOtps.consumedAt)))
    .returning({ userId: userOtps.userId });
  if (!used) throw new AppError("VALIDATION", "code_expired", { field: "code" });
  return used.userId;
}

async function phoneOwner(db: DbOrTx, phone: string) {
  const [u] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.phone, phone), isNull(users.deletedAt)))
    .limit(1);
  return u ?? null;
}

/** Step 1 of adding (or changing) one's mobile: a code is texted to it. */
export async function requestPhoneVerification(
  db: Database,
  user: { id: string },
  rawPhone: unknown,
  meta: { ip?: string | null } = {},
) {
  const phone = parseMobile(rawPhone);
  const owner = await phoneOwner(db, phone);
  if (owner && owner.id !== user.id) throw new AppError("CONFLICT", "phone_taken", { field: "phone" });
  await enforceRateLimit("userCodeIp", meta.ip ?? "unknown");
  await enforceRateLimit("userCode", phone);
  await issueCode(db, user.id, "verify_phone", phone);
  return { phone };
}

/** Step 2: the code typed back proves the number, which is now the account's. */
export async function confirmPhoneVerification(
  db: Database,
  user: { id: string },
  rawPhone: unknown,
  code: unknown,
  meta: { ip?: string | null } = {},
) {
  const phone = parseMobile(rawPhone);
  // Outside the transaction: a wrong code's attempt must stay counted.
  await consumeCode(db, "verify_phone", phone, String(code ?? ""), user.id);
  return db.transaction(async (tx) => {
    const owner = await phoneOwner(tx, phone);
    if (owner && owner.id !== user.id) throw new AppError("CONFLICT", "phone_taken", { field: "phone" });
    await tx.update(users).set({ phone, phoneVerifiedAt: new Date() }).where(eq(users.id, user.id));
    await recordAudit(tx, {
      action: "auth.phone_verified",
      actorUserId: user.id,
      entityType: "user",
      entityId: user.id,
      metadata: { phone: `${phone.slice(0, 4)}…${phone.slice(-2)}` },
      ip: meta.ip,
    });
    return { phone };
  });
}

/**
 * Forgotten password, step 1. Always answers the same way, whether or not an account holds this
 * number: nobody can probe which numbers are customers.
 */
export async function requestPasswordReset(
  db: Database,
  rawPhone: unknown,
  meta: { ip?: string | null } = {},
) {
  const phone = parseMobile(rawPhone);
  await enforceRateLimit("userCodeIp", meta.ip ?? "unknown");
  await enforceRateLimit("userCode", phone);
  const [u] = await db
    .select({ id: users.id })
    .from(users)
    .where(
      and(
        eq(users.phone, phone),
        isNotNull(users.phoneVerifiedAt),
        eq(users.status, "active"),
        isNull(users.deletedAt),
      ),
    )
    .limit(1);
  if (u) await issueCode(db, u.id, "reset_password", phone);
  return { phone };
}

export const resetPasswordSchema = z.object({
  phone: z.string(),
  code: z.string().max(12),
  password: passwordSchema,
});

/** Forgotten password, step 2: the code and a new password. Every session of the account ends. */
export async function resetPasswordWithCode(
  db: Database,
  raw: z.input<typeof resetPasswordSchema>,
  meta: { ip?: string | null } = {},
) {
  const input = resetPasswordSchema.parse(raw);
  const phone = parseMobile(input.phone);
  const passwordHash = await hashPassword(input.password);
  // Outside the transaction: a wrong code's attempt must stay counted.
  const userId = await consumeCode(db, "reset_password", phone, input.code);
  return db.transaction(async (tx) => {
    const [u] = await tx
      .update(users)
      .set({ passwordHash })
      .where(
        and(
          eq(users.id, userId),
          eq(users.phone, phone),
          eq(users.status, "active"),
          isNull(users.deletedAt),
        ),
      )
      .returning({ id: users.id });
    if (!u) throw new AppError("VALIDATION", "code_expired", { field: "code" });
    await revokeAllUserSessions(tx, u.id);
    await recordAudit(tx, {
      action: "auth.password_reset",
      actorUserId: u.id,
      entityType: "user",
      entityId: u.id,
      ip: meta.ip,
    });
    return { userId: u.id };
  });
}

export const changePasswordSchema = z.object({
  current: z.string().min(1).max(200),
  password: passwordSchema,
});

/** Changes one's password; every other session (other devices) is signed out. */
export async function changePassword(
  db: Database,
  user: { id: string },
  sessionId: string,
  raw: z.input<typeof changePasswordSchema>,
  meta: { ip?: string | null } = {},
) {
  const input = changePasswordSchema.parse(raw);
  await enforceRateLimit("passwordChange", user.id);
  const [row] = await db
    .select({ passwordHash: users.passwordHash })
    .from(users)
    .where(eq(users.id, user.id));
  if (!row || !(await verifyPassword(row.passwordHash, input.current)))
    throw new AppError("VALIDATION", "wrong_password", { field: "current" });
  const passwordHash = await hashPassword(input.password);
  await db.transaction(async (tx) => {
    await tx.update(users).set({ passwordHash }).where(eq(users.id, user.id));
    await tx
      .delete(authSessions)
      .where(and(eq(authSessions.userId, user.id), ne(authSessions.id, sessionId)));
    await recordAudit(tx, {
      action: "auth.password_changed",
      actorUserId: user.id,
      entityType: "user",
      entityId: user.id,
      ip: meta.ip,
    });
  });
}

/** The account's own profile: its name, and its mobile as stored (verified) or none. */
export async function myProfile(db: DbOrTx, userId: string) {
  const [u] = await db
    .select({
      fullName: users.fullName,
      email: users.email,
      phone: users.phone,
      phoneVerifiedAt: users.phoneVerifiedAt,
    })
    .from(users)
    .where(eq(users.id, userId));
  return u ?? null;
}

export async function updateMyName(db: DbOrTx, userId: string, rawName: unknown) {
  const fullName = z.string().trim().min(2).max(160).parse(rawName);
  await db.update(users).set({ fullName }).where(eq(users.id, userId));
}
