import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Card, CardHeader } from "@/components/ui/card";
import { ArrowRight } from "@/components/icons";
import { requireUser } from "@/server/auth/current";
import { db } from "@/server/db/client";
import { myProfile } from "@/server/modules/auth/phone";
import { canPlatform } from "@/lib/platform-roles";
import { NameForm, PasswordForm, PhoneForm } from "./me-forms";

export async function generateMetadata({ params }: PageProps<"/[locale]/me">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "me" });
  return { title: t("title") };
}

export default function MePage() {
  return (
    <Suspense fallback={<div className="h-80 animate-pulse rounded-2xl bg-surface-2" />}>
      <Me />
    </Suspense>
  );
}

async function Me() {
  const user = await requireUser();
  const [t, profile] = await Promise.all([getTranslations("me"), myProfile(db, user.id)]);
  if (!profile) return null;
  return (
    <div className="space-y-5">
      <Link
        href={canPlatform(user) ? "/admin" : "/dashboard"}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-fg-muted hover:text-fg"
      >
        <ArrowRight className="size-4 ltr:rotate-180" aria-hidden="true" />
        {t("back")}
      </Link>
      <div>
        <h1 className="text-2xl font-bold">{t("title")}</h1>
        <p className="latin-digits mt-1 text-fg-muted" dir="ltr">
          {profile.email}
        </p>
      </div>
      <Card id="phone" className="scroll-mt-6">
        <CardHeader title={t("phoneTitle")} description={t("phoneHint")} />
        <div className="p-5 pt-2">
          <PhoneForm current={profile.phoneVerifiedAt ? profile.phone : null} />
        </div>
      </Card>
      <Card>
        <CardHeader title={t("nameTitle")} />
        <div className="p-5 pt-2">
          <NameForm fullName={profile.fullName} />
        </div>
      </Card>
      <Card>
        <CardHeader title={t("passwordTitle")} description={t("passwordHintCard")} />
        <div className="p-5 pt-2">
          <PasswordForm />
        </div>
      </Card>
    </div>
  );
}
