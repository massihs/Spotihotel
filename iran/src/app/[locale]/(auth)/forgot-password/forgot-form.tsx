"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/input";
import { requestResetAction, resetPasswordAction } from "../actions";

type Result = Awaited<ReturnType<typeof resetPasswordAction>>;

export function ForgotPasswordForm() {
  const t = useTranslations("auth.forgot");
  const te = useTranslations("errorCodes");
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<{ field?: string; code: string } | null>(null);
  const [pending, start] = useTransition();

  const fail = (res: Result) => {
    if (!res || res.ok) return;
    const field = Object.keys(res.fieldErrors ?? {})[0];
    const code = field ? res.fieldErrors![field]! : res.error;
    setError({ field, code });
  };
  const msg = (field: string) =>
    error && (error.field === field || (!error.field && field === "form"))
      ? te.has(error.code)
        ? te(error.code as "internal")
        : te("internal")
      : undefined;

  if (!sentTo) {
    return (
      <form
        className="space-y-4"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          setError(null);
          start(async () => {
            const res = await requestResetAction(phone);
            if (res?.ok && res.data) setSentTo(res.data.phone);
            else fail(res as Result);
          });
        }}
      >
        {msg("form") ? (
          <p role="alert" className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger">
            {msg("form")}
          </p>
        ) : null}
        <Field
          label={t("phone")}
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          dir="ltr"
          placeholder="09xx xxx xxxx"
          required
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          error={msg("phone")}
          hint={t("phoneHint")}
        />
        <Button type="submit" size="lg" className="w-full" disabled={pending}>
          {pending ? "…" : t("send")}
        </Button>
      </form>
    );
  }

  return (
    <form
      className="space-y-4"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        setError(null);
        start(async () => {
          const res = await resetPasswordAction(
            sentTo,
            String(fd.get("code") ?? ""),
            String(fd.get("password") ?? ""),
          );
          if (res?.ok) router.replace("/dashboard");
          else fail(res);
        });
      }}
    >
      <p role="status" className="rounded-xl bg-success-soft px-3.5 py-2.5 text-sm text-success">
        {t("sent", { phone: sentTo })}
      </p>
      {msg("form") ? (
        <p role="alert" className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger">
          {msg("form")}
        </p>
      ) : null}
      <Field
        label={t("code")}
        name="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        dir="ltr"
        maxLength={6}
        required
        error={msg("code")}
      />
      <Field
        label={t("newPassword")}
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={10}
        required
        hint={t("passwordHint")}
        error={msg("password")}
      />
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "…" : t("save")}
      </Button>
      <button
        type="button"
        className="w-full text-center text-sm text-fg-muted hover:text-fg"
        onClick={() => {
          setSentTo(null);
          setError(null);
        }}
      >
        {t("resend")}
      </button>
    </form>
  );
}
