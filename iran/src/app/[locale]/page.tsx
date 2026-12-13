import { COMPANY } from "@/lib/company";
import {
  ArrowLeft,
  BedDouble,
  BarChart3,
  Building2,
  CalendarCheck,
  Calculator,
  Check,
  ChevronDown,
  CreditCard,
  Flower2,
  Globe,
  KeyRound,
  Landmark,
  Languages,
  Mail,
  MapPin,
  MessageSquareText,
  MonitorPlay,
  Phone,
  X,
  QrCode,
  ReceiptText,
  Smartphone,
  SprayCan,
  TrendingUp,
  UsersRound,
  UtensilsCrossed,
  WifiOff,
  Wine,
} from "@/components/icons";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { FilmButton, FilmInline } from "@/components/site/film";
import { buttonClasses } from "@/components/ui/button";
import { getPathname, Link } from "@/i18n/navigation";
import { cn } from "@/lib/cn";

export async function generateMetadata({ params }: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "landing" });
  return { title: { absolute: t("metaTitle") }, description: t("metaDescription") };
}

const STEPS = [
  { key: "rooms", Icon: BedDouble },
  { key: "qr", Icon: QrCode },
  { key: "run", Icon: KeyRound },
] as const;

/** Every module of the platform (the big three have their own cards above). */
const MODULES = [
  { key: "booking", Icon: CalendarCheck },
  { key: "revenue", Icon: TrendingUp },
  { key: "groups", Icon: UsersRound },
  { key: "channels", Icon: Globe },
  { key: "precheckin", Icon: Smartphone },
  { key: "housekeeping", Icon: SprayCan },
  { key: "wellness", Icon: Flower2 },
  { key: "minibar", Icon: Wine },
  { key: "restaurant", Icon: UtensilsCrossed },
  { key: "cheques", Icon: Landmark },
  { key: "chain", Icon: Building2 },
  { key: "offline", Icon: WifiOff },
] as const;

const MADE_FOR_IRAN = [
  { key: "zarinpal", Icon: CreditCard },
  { key: "invoice", Icon: ReceiptText },
  { key: "toman", Icon: Calculator },
  { key: "rtl", Icon: Languages },
  { key: "offline", Icon: WifiOff },
  { key: "sms", Icon: MessageSquareText },
] as const;

/** Spotihotel next to a classic desktop hotel program, row by row. */
const COMPARE = ["access", "booking", "engine", "portal", "allInOne", "iran", "chain", "updates"] as const;
/** Rows where the classic program has nothing to show. */
const COMPARE_NONE = new Set<string>(["engine", "portal", "chain"]);

const STATS = ["setup", "app", "langs", "modules"] as const;
const FAQ = ["app", "data", "switch", "channels", "books", "chain", "offline"] as const;

export default async function LandingPage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("landing");

  return (
    <div className="min-h-dvh bg-bg">
      <SiteHeader home />

      <main>
        {/* ── Hero ────────────────────────────────────────── */}
        <section className="landing-hero relative isolate overflow-hidden text-white">
          <div aria-hidden="true" className="landing-grid pointer-events-none absolute inset-0 -z-10" />
          <span aria-hidden="true" className="texture-grain -z-10 [--grain-opacity:0.14]" />
          <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-4 pt-14 pb-20 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:pt-24 lg:pb-28">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full bg-white/[0.07] px-3.5 py-1.5 text-xs font-medium text-white/85 ring-1 ring-white/15 backdrop-blur">
                <span className="relative flex size-2">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-[var(--brass)] opacity-60" />
                  <span className="relative inline-flex size-2 rounded-full bg-[var(--brass)]" />
                </span>
                {t("badge")}
              </span>
              <h1 className="font-display mt-7 text-[2.9rem] leading-[1.2] text-balance sm:text-[4.25rem]">
                {t.rich("titleRich", {
                  hl: (chunks: ReactNode) => <span className="landing-highlight">{chunks}</span>,
                })}
              </h1>
              <span aria-hidden="true" className="ornament mt-6 [--ornament-width:5rem]" />
              <p className="mt-5 max-w-xl text-lg leading-8 text-pretty text-white/75 sm:text-xl">
                {t("subtitleShort")}
              </p>
              <div className="mt-9 flex flex-wrap items-center gap-3">
                <Link href="/signup" className={buttonClasses("brass", "lg", "rounded-full px-7")}>
                  {t("ctaPrimary")}
                  <ArrowLeft className="size-4 ltr:rotate-180" aria-hidden="true" />
                </Link>
                <FilmButton
                  label={t("ctaVideo")}
                  title={t("film.title")}
                  className="inline-flex h-12 items-center gap-2.5 rounded-full bg-white/10 ps-2.5 pe-6 font-semibold text-white ring-1 ring-white/20 transition hover:bg-white/15"
                />
                <a
                  href={getPathname({ href: "/demo", locale })}
                  className="px-2 text-sm font-semibold text-white/75 underline-offset-4 hover:text-white hover:underline"
                >
                  {t("ctaDemo")}
                </a>
              </div>
              <ul className="mt-9 flex flex-wrap gap-x-6 gap-y-2 text-sm text-white/65">
                {(["noApp", "zarinpal", "invoice"] as const).map((k) => (
                  <li key={k} className="flex items-center gap-1.5">
                    <span className="grid size-5 place-items-center rounded-full bg-[image:var(--brass-gradient)] text-[color:var(--brass-ink)]">
                      <Check className="size-3" strokeWidth={3} aria-hidden="true" />
                    </span>
                    {t(`trust.${k}`)}
                  </li>
                ))}
              </ul>
            </div>
            <HeroShots t={t} />
          </div>
        </section>

        {/* ── Stats strip ─────────────────────────────────── */}
        <section className="border-b border-border">
          <div className="mx-auto grid max-w-6xl grid-cols-2 sm:grid-cols-4">
            {STATS.map((k, i) => (
              <div
                key={k}
                className={cn(
                  "px-4 py-8 text-center sm:px-6",
                  i % 2 === 1 && "border-s border-border",
                  i >= 2 && "border-t border-border sm:border-t-0",
                  i === 2 && "sm:border-s",
                )}
              >
                <p className="text-3xl font-black tracking-tight text-accent-text">{t(`stats.${k}.value`)}</p>
                <p className="mt-1.5 text-sm text-fg-muted">{t(`stats.${k}.label`)}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ── The film ────────────────────────────────────── */}
        <section className="mx-auto max-w-5xl px-4 pt-14 sm:px-6 sm:pt-24">
          <SectionTitle eyebrow={t("film.eyebrow")} title={t("film.title")} subtitle={t("film.subtitle")} />
          <FilmInline title={t("film.title")} label={t("film.duration")} className="mt-10 sm:mt-12" />
          <p className="mt-4 text-center text-sm">
            <Link href="/videos" className="font-semibold text-accent-text hover:underline">
              {t("film.more")}
            </Link>
          </p>
        </section>

        {/* ── Platform (bento) ────────────────────────────── */}
        <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-14 sm:px-6 sm:py-24">
          <SectionTitle
            eyebrow={t("platform.eyebrow")}
            title={t("platform.title")}
            subtitle={t("platform.subtitle")}
          />
          {/* Phones: the three cards side by side, swiped, instead of three screens of scrolling. */}
          <div className="mt-8 flex snap-x snap-mandatory [scrollbar-width:none] gap-3 overflow-x-auto pb-2 max-sm:-mx-4 max-sm:px-4 sm:mt-14 sm:grid sm:gap-4 sm:overflow-visible sm:pb-0 lg:grid-cols-3">
            <BentoCard
              className="w-[86%] shrink-0 snap-start sm:w-auto lg:col-span-2 lg:row-span-2"
              Icon={KeyRound}
              title={t("platform.planning.title")}
              body={t("platform.planning.body")}
            >
              <Screenshot name="planning" alt={t("platform.planning.title")} className="mt-6" />
              <div className="mt-4 flex flex-wrap gap-2 max-sm:hidden">
                {(["noApp", "zarinpal", "invoice"] as const).map((k) => (
                  <span
                    key={k}
                    className="k-cut k-sm inline-flex items-center gap-1.5 bg-accent-soft px-3 py-1 text-xs font-semibold text-accent-text"
                  >
                    <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />
                    {t(`trust.${k}`)}
                  </span>
                ))}
              </div>
            </BentoCard>
            <BentoCard
              className="w-[86%] shrink-0 snap-start sm:w-auto"
              Icon={QrCode}
              title={t("platform.qr.title")}
              body={t("platform.qr.body")}
            >
              <div className="relative mx-auto mt-6 h-72 w-48 overflow-hidden rounded-t-[2rem] border-[6px] border-b-0 border-[#0B0F17] bg-[#0B0F17] shadow-[var(--shadow-float)]">
                <img
                  src="/landing/guest-360.webp"
                  srcSet="/landing/guest-360.webp 360w, /landing/guest-520.webp 520w"
                  sizes="192px"
                  alt={t("platform.qr.title")}
                  loading="lazy"
                  decoding="async"
                  width={360}
                  height={612}
                  className="w-full rounded-t-[1.6rem]"
                />
              </div>
            </BentoCard>
            <BentoCard
              className="w-[86%] shrink-0 snap-start sm:w-auto"
              Icon={BarChart3}
              title={t("platform.reports.title")}
              body={t("platform.reports.body")}
            >
              <Screenshot name="ledger" alt={t("platform.reports.title")} className="mt-6" />
            </BentoCard>
          </div>
          {/* Phones: a swipeable row instead of six rows of two. */}
          <ul className="mt-4 flex snap-x snap-mandatory [scrollbar-width:none] gap-3 overflow-x-auto pb-2 max-sm:-mx-4 max-sm:px-4 sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:pb-0 lg:grid-cols-4">
            {MODULES.map(({ key, Icon }) => (
              <li
                key={key}
                className="group w-48 shrink-0 snap-start rounded-3xl bg-surface p-4 ring-1 ring-border transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-float)] sm:w-auto sm:p-5"
              >
                <span className="grid size-11 place-items-center rounded-2xl bg-accent-soft text-accent-text transition group-hover:bg-accent group-hover:text-accent-fg">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 font-bold">{t(`platform.mods.${key}.title`)}</h3>
                <p className="mt-1.5 text-xs leading-5 text-fg-muted sm:text-sm sm:leading-6">
                  {t(`platform.mods.${key}.body`)}
                </p>
              </li>
            ))}
          </ul>
        </section>

        {/* ── How it works ────────────────────────────────── */}
        <section id="how" className="scroll-mt-20 border-y border-border bg-surface">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-24">
            <SectionTitle eyebrow={t("howEyebrow")} title={t("howTitle")} subtitle={t("howSubtitle")} />
            <ol className="relative mt-8 grid gap-5 sm:mt-14 md:grid-cols-3 md:gap-6">
              <span
                aria-hidden="true"
                className="absolute inset-x-[16%] top-7 hidden border-t-2 border-dashed border-border-strong md:block"
              />
              {STEPS.map(({ key, Icon }, i) => (
                <li key={key} className="relative flex items-start gap-4 md:block md:text-center">
                  <span className="relative grid size-12 shrink-0 place-items-center rounded-2xl bg-accent text-accent-fg shadow-[0_10px_24px_-10px_var(--accent)] md:mx-auto md:size-14">
                    <Icon className="size-6" aria-hidden="true" />
                    <span className="absolute -end-2 -top-2 grid size-6 place-items-center rounded-full bg-ink text-xs font-bold text-ink-fg tabular-nums">
                      {i + 1}
                    </span>
                  </span>
                  <span className="block">
                    <h3 className="text-lg font-bold md:mt-5">{t(`howSteps.${key}.title`)}</h3>
                    <p className="mt-1 max-w-xs leading-7 text-fg-muted md:mx-auto md:mt-2">
                      {t(`howSteps.${key}.body`)}
                    </p>
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ── Made for Iran ───────────────────────────────── */}
        <section className="px-4 py-14 sm:px-6 sm:py-24">
          <div className="landing-hero relative isolate mx-auto max-w-6xl overflow-hidden rounded-2xl px-5 py-10 text-white sm:px-12 sm:py-14">
            <div aria-hidden="true" className="landing-grid pointer-events-none absolute inset-0 -z-10" />
            <span aria-hidden="true" className="texture-grain -z-10 [--grain-opacity:0.14]" />
            <SectionTitle eyebrow={t("iran.eyebrow")} title={t("iran.title")} dark />
            <ul className="mt-8 grid grid-cols-2 gap-2.5 sm:mt-12 sm:gap-4 lg:grid-cols-3">
              {MADE_FOR_IRAN.map(({ key, Icon }) => (
                <li
                  key={key}
                  className="flex items-center gap-3 rounded-2xl bg-white/[0.05] p-3 ring-1 ring-white/10 backdrop-blur-sm transition hover:bg-white/[0.08] sm:items-start sm:gap-4 sm:p-5"
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[image:var(--brass-gradient)] text-[color:var(--brass-ink)] shadow-[0_8px_20px_-10px_var(--brass-glow)] sm:size-11">
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <span>
                    <span className="block text-sm font-bold sm:text-base">
                      {t(`iran.items.${key}.title`)}
                    </span>
                    <span className="mt-1 block text-sm leading-6 text-white/65 max-sm:hidden">
                      {t(`iran.items.${key}.body`)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ── Compared with a classic hotel program ───────── */}
        <section className="mx-auto max-w-5xl px-4 pb-14 sm:px-6 sm:pb-24">
          <SectionTitle eyebrow={t("compare.eyebrow")} title={t("compare.title")} />
          {/* Phones: one card per row, both answers visible, instead of a table that scrolls sideways. */}
          <ul className="mt-8 space-y-2 md:hidden">
            {COMPARE.map((k) => (
              <li key={k} className="rounded-2xl bg-surface px-4 py-3 ring-1 ring-border">
                <p className="text-sm font-bold">{t(`compare.rows.${k}.label`)}</p>
                <p className="mt-1.5 flex items-start gap-2 text-sm">
                  <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-success text-white">
                    <Check className="size-3" strokeWidth={3} aria-hidden="true" />
                  </span>
                  <span>
                    <span className="font-semibold text-accent-text">{t("compare.us")}: </span>
                    {t(`compare.rows.${k}.us`)}
                  </span>
                </p>
                <p className="mt-1 flex items-start gap-2 text-xs leading-5 text-fg-muted">
                  <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-surface-3 text-fg-subtle">
                    {COMPARE_NONE.has(k) ? (
                      <X className="size-3" strokeWidth={3} aria-hidden="true" />
                    ) : (
                      <span className="size-1.5 rounded-full bg-fg-subtle" />
                    )}
                  </span>
                  <span>
                    <span className="font-semibold">{t("compare.them")}: </span>
                    {t(`compare.rows.${k}.them`)}
                  </span>
                </p>
              </li>
            ))}
          </ul>
          <div className="mt-10 overflow-x-auto rounded-3xl bg-surface ring-1 ring-border max-md:hidden">
            <table className="w-full min-w-[36rem] text-sm">
              <thead>
                <tr className="border-b border-border text-start">
                  <th scope="col" className="w-1/3 px-5 py-4 text-start font-semibold text-fg-muted">
                    <span className="sr-only">{t("compare.feature")}</span>
                  </th>
                  <th scope="col" className="bg-accent-soft px-5 py-4 text-start font-bold text-accent-text">
                    {t("compare.us")}
                  </th>
                  <th scope="col" className="px-5 py-4 text-start font-semibold text-fg-muted">
                    {t("compare.them")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {COMPARE.map((k) => (
                  <tr key={k} className="border-b border-border last:border-b-0">
                    <th scope="row" className="px-5 py-3.5 text-start font-semibold">
                      {t(`compare.rows.${k}.label`)}
                    </th>
                    <td className="bg-accent-soft/50 px-5 py-3.5">
                      <span className="flex items-start gap-2">
                        <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-success text-white">
                          <Check className="size-3" strokeWidth={3} aria-hidden="true" />
                        </span>
                        {t(`compare.rows.${k}.us`)}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-fg-muted">
                      <span className="flex items-start gap-2">
                        {COMPARE_NONE.has(k) ? (
                          <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-surface-3 text-fg-subtle">
                            <X className="size-3" strokeWidth={3} aria-hidden="true" />
                          </span>
                        ) : null}
                        {t(`compare.rows.${k}.them`)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* ── FAQ ─────────────────────────────────────────── */}
        <section id="faq" className="mx-auto max-w-3xl scroll-mt-20 px-4 pb-14 sm:px-6 sm:pb-24">
          <SectionTitle title={t("faqTitle")} />
          <div className="mt-10 space-y-3">
            {FAQ.map((k) => (
              <details
                key={k}
                className="group rounded-2xl bg-surface px-6 py-5 ring-1 ring-border open:ring-accent/40 [&_summary::-webkit-details-marker]:hidden"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                  {t(`hotelFaq.${k}.q`)}
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-surface-2 transition group-open:rotate-180 group-open:bg-accent group-open:text-accent-fg">
                    <ChevronDown className="size-4" aria-hidden="true" />
                  </span>
                </summary>
                <p className="mt-3 leading-7 text-fg-muted">{t(`hotelFaq.${k}.a`)}</p>
              </details>
            ))}
          </div>
        </section>

        {/* ── Contact ─────────────────────────────────────── */}
        <section id="contact" className="mx-auto max-w-6xl scroll-mt-20 px-4 pb-20 sm:px-6">
          <SectionTitle title={t("contact.title")} subtitle={t("contact.subtitle")} />
          <div className="mt-8 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface sm:mt-10 sm:grid sm:grid-cols-3 sm:gap-4 sm:divide-y-0 sm:overflow-visible sm:rounded-none sm:border-0 sm:bg-transparent">
            {[
              {
                key: "phone",
                Icon: Phone,
                value: CONTACT.phone,
                href: `tel:${CONTACT.phoneE164}`,
                ltr: true,
              },
              { key: "email", Icon: Mail, value: CONTACT.email, href: `mailto:${CONTACT.email}`, ltr: true },
              { key: "address", Icon: MapPin, value: t("contact.addressValue"), href: null, ltr: false },
            ].map(({ key, Icon, value, href, ltr }) => (
              <div
                key={key}
                className="flex items-start gap-4 p-4 sm:rounded-2xl sm:border sm:border-border sm:bg-surface sm:p-5 sm:shadow-[var(--shadow-soft)]"
              >
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-text">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm text-fg-muted">{t(`contact.${key}`)}</span>
                  {href ? (
                    <a
                      href={href}
                      dir={ltr ? "ltr" : undefined}
                      className="mt-1 block font-semibold break-words text-fg hover:text-accent-text"
                    >
                      {value}
                    </a>
                  ) : (
                    <span className="mt-1 block leading-7 font-semibold">{value}</span>
                  )}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* ── Final CTA ───────────────────────────────────── */}
        <section className="px-4 pb-14 sm:px-6 sm:pb-24">
          <div className="landing-hero relative isolate mx-auto max-w-6xl overflow-hidden rounded-2xl px-6 py-12 text-center text-white sm:px-12 sm:py-16">
            <div aria-hidden="true" className="landing-grid pointer-events-none absolute inset-0 -z-10" />
            <span aria-hidden="true" className="texture-grain -z-10 [--grain-opacity:0.14]" />
            <h2 className="font-display mx-auto max-w-2xl text-4xl leading-[1.25] text-balance sm:text-5xl">
              {t("finalTitle")}
            </h2>
            <p className="mx-auto mt-4 max-w-xl leading-8 text-white/70">{t("finalBody")}</p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link href="/signup" className={buttonClasses("brass", "lg", "rounded-full px-8")}>
                {t("ctaPrimary")}
              </Link>
              <Link
                href="/demo"
                className="inline-flex h-12 items-center gap-2 rounded-md bg-white/10 px-7 font-semibold text-white ring-1 ring-white/20 hover:bg-white/15"
              >
                <MonitorPlay className="size-4" aria-hidden="true" />
                {t("ctaDemo")}
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* TEMPORARY — eNamad (اینماد) site verification code. Remove once the user confirms. */}
      <p className="pb-6 text-center text-sm text-fg-muted" data-enamad-verification="true">
        ۴۶۹۹۸۰۵۷
      </p>
      <SiteFooter />
    </div>
  );
}

/** Spotihotel's own contact details (the "Contact us" section and the footer). */
const CONTACT = COMPANY;

function SectionTitle({
  eyebrow,
  title,
  subtitle,
  dark = false,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  dark?: boolean;
}) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      {eyebrow ? (
        <p className={cn("eyebrow", dark && "[--eyebrow-color:var(--landing-glow-text)]")}>{eyebrow}</p>
      ) : null}
      <h2 className="font-display mt-3 text-[2.15rem] leading-[1.25] text-balance sm:text-5xl">{title}</h2>
      {subtitle ? (
        <p className={cn("mt-4 text-lg leading-8", dark ? "text-white/70" : "text-fg-muted")}>{subtitle}</p>
      ) : null}
    </div>
  );
}

function BentoCard({
  Icon,
  title,
  body,
  className,
  children,
}: {
  Icon: typeof Smartphone;
  title: string;
  body: string;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <div className={cn("flex flex-col rounded-3xl bg-surface p-5 ring-1 ring-border sm:p-7", className)}>
      <span className="grid size-12 place-items-center rounded-2xl bg-accent text-accent-fg">
        <Icon className="size-6" aria-hidden="true" />
      </span>
      <h3 className="mt-5 text-xl font-bold">{title}</h3>
      <p className="mt-2 leading-7 text-fg-muted">{body}</p>
      <div className="flex flex-1 flex-col justify-end">{children}</div>
    </div>
  );
}

type T = Awaited<ReturnType<typeof getTranslations<"landing">>>;

/** A real screen of the software in a browser window, responsive WebP. */
function Screenshot({ name, alt, className }: { name: string; alt: string; className?: string }) {
  return (
    <div
      className={cn("overflow-hidden rounded-2xl bg-[#0B0F17] p-1.5 shadow-[var(--shadow-float)]", className)}
    >
      <div className="flex gap-1.5 px-2 pt-0.5 pb-1.5" aria-hidden="true">
        <span className="size-2.5 rounded-full bg-white/25" />
        <span className="size-2.5 rounded-full bg-white/25" />
        <span className="size-2.5 rounded-full bg-white/25" />
      </div>
      <img
        src={`/landing/${name}-960.webp`}
        srcSet={`/landing/${name}-960.webp 960w, /landing/${name}-1600.webp 1600w`}
        sizes="(min-width: 1024px) 760px, 100vw"
        alt={alt}
        loading="lazy"
        decoding="async"
        width={1600}
        height={1000}
        className="w-full rounded-xl"
      />
    </div>
  );
}

/** Hero: the real dashboard on a laptop and the guest's room page on a phone. */
function HeroShots({ t }: { t: T }) {
  return (
    <div className="relative mx-auto w-full max-w-xl pb-8 lg:me-0">
      <div className="rounded-[1.4rem] bg-[#0B0F17] p-2 shadow-[0_40px_90px_-30px_rgba(0,0,0,.7)] ring-1 ring-white/15">
        <img
          src="/landing/home-960.webp"
          srcSet="/landing/home-960.webp 960w, /landing/home-1600.webp 1600w"
          sizes="(min-width: 1024px) 576px, 100vw"
          alt={t("heroShotAlt")}
          fetchPriority="high"
          decoding="async"
          width={1600}
          height={1000}
          className="w-full rounded-2xl"
        />
      </div>
      <div
        aria-hidden="true"
        className="mx-auto h-3 w-[106%] -translate-x-[3%] rounded-b-2xl bg-gradient-to-b from-[#C9D0DB] to-[#8E98A8] rtl:translate-x-[3%]"
      />
      <div className="absolute -start-3 bottom-0 w-[27%] min-w-24 rounded-[1.6rem] bg-[#0B0F17] p-1.5 shadow-[0_30px_60px_-20px_rgba(0,0,0,.75)] ring-1 ring-white/20 sm:-start-8">
        <img
          src="/landing/guest-360.webp"
          srcSet="/landing/guest-360.webp 360w, /landing/guest-520.webp 520w"
          sizes="160px"
          alt={t("guestShotAlt")}
          decoding="async"
          width={360}
          height={612}
          className="aspect-[9/16] w-full rounded-[1.25rem] object-cover object-top"
        />
      </div>
    </div>
  );
}
