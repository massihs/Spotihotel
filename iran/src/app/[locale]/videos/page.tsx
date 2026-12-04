import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { ChapterVideo } from "@/components/site/video-player";
import { buttonClasses } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

type Props = PageProps<"/[locale]/videos">;

/** Moments of the presentation film (seconds), in its order. */
const FILM_CHAPTERS = [
  [10.6, "dashboard"],
  [18.9, "planning"],
  [26.2, "booking"],
  [34.0, "folio"],
  [41.3, "frontdesk"],
  [49.1, "housekeeping"],
  [56.9, "guest"],
  [66.2, "restaurants"],
  [75.0, "accounting"],
  [82.8, "owner"],
  [90.6, "shield"],
  [97.9, "engine"],
  [107.2, "services"],
  [114.5, "chain"],
  [122.3, "iran"],
] as const;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "videos" });
  return {
    title: { absolute: t("metaTitle") },
    description: t("subtitle"),
    openGraph: {
      title: t("metaTitle"),
      description: t("subtitle"),
      type: "video.other",
      images: [{ url: "/videos/spotihotel-film.jpg", width: 1280, height: 720 }],
      videos: [{ url: "/videos/spotihotel-film.mp4", type: "video/mp4", width: 1920, height: 1080 }],
    },
  };
}

export default async function VideosPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("videos");
  return (
    <div className="min-h-dvh bg-bg">
      <SiteHeader active="videos" />
      <main className="relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[26rem] bg-gradient-to-b from-accent-soft/80 to-transparent"
        />
        <div className="relative mx-auto max-w-6xl px-4 pt-14 pb-20 sm:px-6 sm:pt-20">
          <p className="mx-auto w-fit rounded-full bg-surface px-3.5 py-1 text-xs font-bold text-accent-text shadow-[var(--shadow-soft)] ring-1 ring-border">
            {t("eyebrow")}
          </p>
          <h1 className="mt-4 text-center text-3xl font-black tracking-tight text-balance sm:text-5xl">
            {t("title")}
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-center text-base text-pretty text-fg-muted sm:text-lg">
            {t("subtitle")}
          </p>

          <section className="mt-12">
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-xl font-bold">{t("film.title")}</h2>
              <p className="text-sm text-fg-muted">{t("film.meta")}</p>
            </div>
            <ChapterVideo
              src="/videos/spotihotel-film.mp4"
              poster="/videos/spotihotel-film.jpg"
              title={t("film.title")}
              chapters={FILM_CHAPTERS.map(([at, key]) => ({ at, label: t(`chapters.${key}`) }))}
            />
            <p className="mt-4 max-w-3xl text-sm text-fg-muted">{t("film.body")}</p>
          </section>

          <div className="mt-14 flex flex-wrap items-center justify-center gap-3">
            <Link href="/signup" className={buttonClasses("accent", "lg")}>
              {t("ctaSignup")}
            </Link>
            <Link href="/demo" className={buttonClasses("secondary", "lg")}>
              {t("ctaDemo")}
            </Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
