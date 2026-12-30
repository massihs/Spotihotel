"use client";

import { useEffect, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Apple, Check, Download, Monitor } from "@/components/icons";
import { cn } from "@/lib/cn";

export type Installer = {
  platform: "windows" | "mac";
  href: string;
  /** Bytes of the copy on the site's disk, when it is there. */
  size: number | null;
};

/**
 * The two installers, side by side; the one for the computer in front of the user stands out.
 * The files come straight from this site (the copy on its disk), so the download works from Iran
 * and resumes if the connection drops.
 */
export function DownloadCards({ installers, version }: { installers: Installer[]; version: string | null }) {
  const t = useTranslations("desktopApp.get");
  const format = useFormatter();
  const [mine, setMine] = useState<Installer["platform"] | null>(null);
  useEffect(() => {
    const ua = navigator.userAgent;
    // Read after hydration: the server cannot know the visitor's system.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMine(
      /iPhone|iPad|Android|Mobile/.test(ua)
        ? null
        : /Macintosh|Mac OS X/.test(ua)
          ? "mac"
          : /Windows/.test(ua)
            ? "windows"
            : null,
    );
  }, []);

  if (!installers.length) return <p className="text-sm text-fg-muted">{t("soon")}</p>;
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {installers.map((i) => {
        const on = mine === i.platform;
        const Icon = i.platform === "mac" ? Apple : Monitor;
        return (
          <a
            key={i.platform}
            href={i.href}
            download
            className={cn(
              "group relative flex items-center gap-4 overflow-hidden rounded-2xl p-5 transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 sm:p-6",
              on
                ? "bg-[linear-gradient(160deg,#1c2e57,#0f1a31)] text-white shadow-[0_24px_50px_-24px_rgb(15_26_49/0.9)] ring-1 ring-[rgb(201_169_106/0.45)]"
                : "bg-surface ring-1 ring-border hover:ring-accent/50",
            )}
          >
            {on ? (
              <span
                className="pointer-events-none absolute -end-16 -top-20 size-56 rounded-full bg-[radial-gradient(closest-side,rgb(120_150_255/0.35),transparent)]"
                aria-hidden="true"
              />
            ) : null}
            <span
              className={cn(
                "relative grid size-14 shrink-0 place-items-center rounded-2xl [&_svg]:size-7",
                on
                  ? "bg-[linear-gradient(160deg,#2a3f6e,#15213d)] text-[#e9cf95] ring-1 ring-[rgb(201_169_106/0.5)]"
                  : "bg-surface-2 text-accent-text",
              )}
            >
              <Icon aria-hidden="true" />
            </span>
            <span className="relative min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-2">
                <span className="text-lg font-bold">{t(`${i.platform}Title`)}</span>
                {on ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[rgb(201_169_106/0.18)] px-2 py-0.5 text-xs font-semibold text-[#f0d9a6]">
                    <Check className="size-3" aria-hidden="true" />
                    {t("yours")}
                  </span>
                ) : null}
              </span>
              <span className={cn("mt-1 block text-sm", on ? "text-white/70" : "text-fg-muted")}>
                {t(`${i.platform}Meta`)}
              </span>
              <span className={cn("mt-1 block text-xs", on ? "text-white/55" : "text-fg-subtle")}>
                {[
                  version ? t("version", { v: version }) : null,
                  i.size ? t("size", { mb: format.number(Math.round(i.size / 1048576)) }) : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </span>
            <span
              className={cn(
                "relative inline-flex h-11 shrink-0 items-center gap-2 rounded-full px-5 text-sm font-bold",
                on
                  ? "bg-[linear-gradient(180deg,#f3dca5,#c9a96a)] text-[#1c1609] shadow-[0_8px_20px_-8px_rgb(201_169_106/0.8)]"
                  : "bg-fg text-bg",
              )}
            >
              <Download className="size-4" aria-hidden="true" />
              <span className="max-sm:sr-only">{t("download")}</span>
            </span>
          </a>
        );
      })}
    </div>
  );
}
