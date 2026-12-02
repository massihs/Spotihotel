"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button, buttonClasses } from "@/components/ui/button";

/** Fallback of the app's error boundaries: translated, with a retry and a way out. */
export function ErrorView({
  error,
  retry,
  home = "/",
  fullPage = false,
}: {
  error: unknown;
  retry: () => void;
  home?: string;
  fullPage?: boolean;
}) {
  const t = useTranslations("errors");
  const digest = error instanceof Error && "digest" in error ? String(error.digest ?? "") : "";
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div
      role="alert"
      className={
        fullPage
          ? "mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5"
          : "mx-auto flex max-w-md flex-col py-16"
      }
    >
      <p className="text-sm font-medium text-danger">{t("errorTag")}</p>
      <h1 className="mt-2 text-2xl font-semibold">{t("errorTitle")}</h1>
      <p className="mt-2 text-fg-muted">{t("errorBody")}</p>
      <div className="mt-6 flex flex-wrap gap-2">
        <Button onClick={() => retry()}>{t("retry")}</Button>
        <Link href={home} className={buttonClasses("secondary", "md")}>
          {t("home")}
        </Link>
      </div>
      {digest ? (
        <p className="mt-6 text-xs text-fg-subtle" dir="ltr">
          {t("errorCode")}: {digest}
        </p>
      ) : null}
    </div>
  );
}
