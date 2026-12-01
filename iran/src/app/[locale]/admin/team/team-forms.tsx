"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/input";
import {
  ActionForm,
  FormFeedback,
  SelectField,
  SubmitButton,
  useActionForm,
  useCloseOnSuccess,
  useFieldError,
} from "@/components/ui/form";
import { PLATFORM_ACCESS, type PlatformAccess } from "@/lib/platform-roles";
import { addPlatformMemberAction, setPlatformAccessAction } from "./actions";

function AccessOptions() {
  const t = useTranslations("admin.team");
  return PLATFORM_ACCESS.map((a) => (
    <option key={a} value={a}>
      {t(`access.${a}`)}
    </option>
  ));
}

function AddForm() {
  const t = useTranslations("admin.team");
  const form = useActionForm(addPlatformMemberAction);
  useCloseOnSuccess(form.state);
  const err = useFieldError(form.state);
  return (
    <ActionForm form={form} className="space-y-4">
      <FormFeedback state={form.state} />
      <Field
        label={t("email")}
        name="email"
        type="email"
        required
        autoComplete="off"
        error={err("email")}
        autoFocus
      />
      <SelectField label={t("accessLabel")} name="access" defaultValue="support" hint={t("accessHint")}>
        <AccessOptions />
      </SelectField>
      <p className="rounded-xl bg-surface-2 px-3 py-2 text-sm text-fg-muted">{t("newAccountHint")}</p>
      <Field label={t("fullName")} name="fullName" autoComplete="off" error={err("fullName")} />
      <Field
        label={t("password")}
        name="password"
        type="password"
        autoComplete="new-password"
        error={err("password")}
      />
      <SubmitButton className="w-full">{t("add")}</SubmitButton>
    </ActionForm>
  );
}

export function AddPlatformMemberDialog() {
  const t = useTranslations("admin.team");
  return (
    <Dialog title={t("add")} trigger={(open) => <Button onClick={open}>+ {t("add")}</Button>}>
      <AddForm />
    </Dialog>
  );
}

export function AccessSelect({ userId, access }: { userId: string; access: PlatformAccess }) {
  const t = useTranslations("admin.team");
  const form = useActionForm(setPlatformAccessAction.bind(null, userId));
  return (
    <ActionForm form={form} className="flex flex-wrap items-center gap-2">
      <select
        name="access"
        defaultValue={access}
        aria-label={t("accessLabel")}
        className="h-10 rounded-lg border border-border bg-surface px-2 text-sm"
      >
        <AccessOptions />
        <option value="none">{t("remove")}</option>
      </select>
      <SubmitButton variant="secondary" className="h-10">
        {t("save")}
      </SubmitButton>
      <div className="basis-full empty:hidden">
        <FormFeedback state={form.state} />
      </div>
    </ActionForm>
  );
}
