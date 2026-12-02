import { randomInt } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterEach, describe, expect, it } from "vitest";
import { db } from "@/server/db/client";
import { authSessions, users } from "@/server/db/schema";
import { createAuthSession, validateAuthSession } from "@/server/auth/sessions";
import { setSmsDriver } from "@/server/infra/sms";
import { authenticate } from "@/server/modules/auth/service";
import {
  changePassword,
  confirmPhoneVerification,
  requestPasswordReset,
  requestPhoneVerification,
  resetPasswordWithCode,
} from "@/server/modules/auth/phone";
import { TEST_PASSWORD, createUser } from "../helpers/factories";

const phone = () => `09${randomInt(100_000_000, 999_999_999)}`;

function captureSms() {
  const sent: { to: string; text: string }[] = [];
  setSmsDriver({
    name: "test",
    async send(to, text) {
      sent.push({ to, text });
      return { ref: null };
    },
  });
  return { sent, code: () => /(\d{6})/.exec(sent.at(-1)?.text ?? "")?.[1] ?? "" };
}
afterEach(() => setSmsDriver(null));

async function withVerifiedPhone() {
  const { user } = await createUser();
  const mobile = phone();
  const sms = captureSms();
  await requestPhoneVerification(db, user, mobile);
  await confirmPhoneVerification(db, user, mobile, sms.code());
  return { user, mobile, sms };
}

describe("team account mobile and password reset", () => {
  it("stores a mobile only once its code is typed back", async () => {
    const { user } = await createUser();
    const mobile = phone();
    const sms = captureSms();
    await requestPhoneVerification(db, user, mobile.replace(/^0/, "+98"));
    expect(sms.sent.at(-1)?.to).toBe(mobile);
    let [row] = await db.select().from(users).where(eq(users.id, user.id));
    expect(row!.phone).toBeNull();
    const wrong = sms.code() === "000000" ? "111111" : "000000";
    await expect(confirmPhoneVerification(db, user, mobile, wrong)).rejects.toThrow("code_invalid");
    await confirmPhoneVerification(db, user, mobile, sms.code());
    [row] = await db.select().from(users).where(eq(users.id, user.id));
    expect(row!.phone).toBe(mobile);
    expect(row!.phoneVerifiedAt).not.toBeNull();
    const session = await createAuthSession(db, user.id);
    const v = await validateAuthSession(db, session.token);
    expect(v?.user.phoneVerified).toBe(true);
  });

  it("refuses a number already verified by another account", async () => {
    const { mobile } = await withVerifiedPhone();
    const { user: other } = await createUser();
    await expect(requestPhoneVerification(db, other, mobile)).rejects.toThrow("phone_taken");
  });

  it("resets the password by SMS and signs every device out", async () => {
    const { user, mobile, sms } = await withVerifiedPhone();
    await createAuthSession(db, user.id);
    await requestPasswordReset(db, mobile);
    expect(sms.sent.at(-1)?.to).toBe(mobile);
    await resetPasswordWithCode(db, { phone: mobile, code: sms.code(), password: "BrandNewPass!42" });
    expect(await authenticate(db, { email: user.email, password: TEST_PASSWORD })).toBeNull();
    expect(await authenticate(db, { email: user.email, password: "BrandNewPass!42" })).not.toBeNull();
    expect(await db.select().from(authSessions).where(eq(authSessions.userId, user.id))).toHaveLength(0);
    // Single use.
    await expect(
      resetPasswordWithCode(db, { phone: mobile, code: sms.code(), password: "AnotherPass!42" }),
    ).rejects.toThrow("code_expired");
  });

  it("answers the same for unknown numbers and never texts them", async () => {
    const sms = captureSms();
    const res = await requestPasswordReset(db, phone());
    expect(res.phone).toMatch(/^09/);
    expect(sms.sent).toHaveLength(0);
  });

  it("burns the code after five wrong attempts", async () => {
    const { mobile, sms } = await withVerifiedPhone();
    await requestPasswordReset(db, mobile);
    const good = sms.code();
    const wrong = good === "000000" ? "111111" : "000000";
    for (let i = 0; i < 5; i++)
      await expect(
        resetPasswordWithCode(db, { phone: mobile, code: wrong, password: "BrandNewPass!42" }),
      ).rejects.toThrow();
    await expect(
      resetPasswordWithCode(db, { phone: mobile, code: good, password: "BrandNewPass!42" }),
    ).rejects.toThrow("code_expired");
  });

  it("changes the password with the current one and keeps only this session", async () => {
    const { user } = await createUser();
    const here = await createAuthSession(db, user.id);
    await createAuthSession(db, user.id);
    await expect(
      changePassword(db, user, here.sessionId, { current: "wrong-password", password: "BrandNewPass!42" }),
    ).rejects.toThrow("wrong_password");
    await changePassword(db, user, here.sessionId, { current: TEST_PASSWORD, password: "BrandNewPass!42" });
    const left = await db.select().from(authSessions).where(eq(authSessions.userId, user.id));
    expect(left.map((s) => s.id)).toEqual([here.sessionId]);
    expect(await authenticate(db, { email: user.email, password: "BrandNewPass!42" })).not.toBeNull();
  });
});
