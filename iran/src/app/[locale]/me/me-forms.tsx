"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/input";
import { ActionForm, FormFeedback, SubmitButton, useActionForm, useFieldError } from "@/components/ui/form";
import { BadgeCheck } from "@/components/icons";
import { changePasswordAction, confirmPhoneAction, sendPhoneCodeAction, updateNameAction } from "./actions";

type Res = { ok: boolean; error?: string; fieldErrors?: Record<string, string> } | null;

/** Adds or changes the mobile: a code is texted to it, then typed back. */
export function PhoneForm({ current }: { current: string | null }) {
  const t = useTranslations("me");
  const te = useTranslations("errorCodes");
  const [editing, setEditing] = useState(!current);
  const [phone, setPhone] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const fail = (r: Res) => {
    if (!r || r.ok) return;
    const c = Object.values(r.fieldErrors ?? {})[0] ?? r.error ?? "internal";
    setError(te.has(c) ? te(c as "internal") : te("internal"));
  };

  if (!editing && current) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <span className="inline-flex items-center gap-2 font-semibold tabular-nums" dir="ltr">
          <BadgeCheck className="size-5 text-success" aria-hidden="true" />
          {current}
        </span>
        <span className="text-sm text-success">{t("verified")}</span>
        <Button variant="secondary" size="sm" className="ms-auto" onClick={() => setEditing(true)}>
          {t("change")}
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {error ? (
        <p role="alert" className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger">
          {error}
        </p>
      ) : null}
      {!sentTo ? (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            setError(null);
            start(async () => {
              const r = await sendPhoneCodeAction(phone);
              if (r?.ok && r.data) setSentTo(r.data.phone);
              else fail(r);
            });
          }}
        >
          <div className="min-w-48 flex-1">
            <Field
              label={t("phone")}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              dir="ltr"
              placeholder="09xx xxx xxxx"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
            />
          </div>
          <Button type="submit" disabled={pending}>
            {pending ? "…" : t("sendCode")}
          </Button>
        </form>
      ) : (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            setError(null);
            start(async () => {
              const r = await confirmPhoneAction(sentTo, code);
              if (r?.ok) {
                setSentTo(null);
                setCode("");
                setEditing(false);
              } else fail(r);
            });
          }}
        >
          <p role="status" className="text-sm text-fg-muted">
            {t("codeSent", { phone: sentTo })}
          </p>
          <div className="flex flex-wrap items-end gap-2">
            <div className="w-40">
              <Field
                label={t("code")}
                inputMode="numeric"
                autoComplete="one-time-code"
                dir="ltr"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                required
              />
            </div>
            <Button type="submit" disabled={pending}>
              {pending ? "…" : t("confirm")}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setSentTo(null)}>
              {t("otherNumber")}
            </Button>
          </div>
        </form>
      )}
      {current ? (
        <button
          type="button"
          className="text-sm text-fg-muted hover:text-fg"
          onClick={() => setEditing(false)}
        >
          {t("cancel")}
        </button>
      ) : null}
    </div>
  );
}

export function NameForm({ fullName }: { fullName: string }) {
  const t = useTranslations("me");
  const form = useActionForm(updateNameAction);
  return (
    <ActionForm form={form} className="flex flex-wrap items-end gap-2">
      <div className="min-w-48 flex-1">
        <Field
          label={t("name")}
          name="fullName"
          defaultValue={fullName}
          required
          minLength={2}
          maxLength={160}
        />
      </div>
      <SubmitButton variant="secondary">{t("save")}</SubmitButton>
      <div className="basis-full empty:hidden">
        <FormFeedback state={form.state} success={t("saved")} />
      </div>
    </ActionForm>
  );
}

export function PasswordForm() {
  const t = useTranslations("me");
  const form = useActionForm(changePasswordAction, { resetOnSuccess: true });
  const err = useFieldError(form.state);
  return (
    <ActionForm form={form} className="space-y-4">
      <FormFeedback state={form.state} success={t("passwordChanged")} />
      <Field
        label={t("currentPassword")}
        name="current"
        type="password"
        autoComplete="current-password"
        required
        error={err("current")}
      />
      <Field
        label={t("newPassword")}
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={10}
        required
        hint={t("passwordRule")}
        error={err("password")}
      />
      <SubmitButton>{t("changePassword")}</SubmitButton>
    </ActionForm>
  );
}
