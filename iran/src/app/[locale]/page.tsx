import { COMPANY } from "@/lib/company";
import {
  ArrowLeft,
  BarChart3,
  BedDouble,
  Building2,
  Calculator,
  CalendarCheck,
  Check,
  ChefHat,
  ChevronDown,
  ConciergeBell,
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
  QrCode,
  ReceiptText,
  Smartphone,
  SprayCan,
  TrendingUp,
  UsersRound,
  UtensilsCrossed,
  WifiOff,
  Wine,
  X,
} from "@/components/icons";
import type { Metadata } from "next";
import type { CSSProperties, ReactNode } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { DeviceScene } from "@/components/site/device-scene";
import { FilmButton, FilmInline } from "@/components/site/film";
import { IranMap3D } from "@/components/site/iran-map-3d";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { SpeedStory } from "@/components/site/speed-story";
import { SpotlightGrid } from "@/components/site/spotlight-grid";
import { Tilt3D } from "@/components/site/tilt-3d";
import { getPathname, Link } from "@/i18n/navigation";
import { cn } from "@/lib/cn";

export async function generateMetadata({ params }: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "landing" });
  return { title: { absolute: t("metaTitle") }, description: t("metaDescription") };
}

/** Real screens of the software (demo hotel group), public/landing/3d. */
const SHOT = (name: string, w = 1600) => `/landing/3d/${name}-${w}.webp`;

/** The laptop of the hero goes through these screens, in this order. */
const HERO_SCREENS = ["home", "planning", "frontdesk", "pos", "owner"];

/** Four everyday tasks, told while scrolling, each with its screen. */
const SPEED = [
  { key: "booking", shot: "newstay" },
  { key: "checkin", shot: "frontdesk" },
  { key: "planning", shot: "planning" },
  { key: "engine", shot: "booking" },
] as const;

const STEPS = [
  { key: "rooms", Icon: BedDouble },
  { key: "qr", Icon: QrCode },
  { key: "run", Icon: KeyRound },
] as const;

/**
 * The page's colours (OKLCH hues) on the night blue: blues, Persian turquoise, emerald, violet,
 * rose and brass. Each section has its own mood, and icons, glows and figures take one each, so
 * the page never reads as one flat colour.
 */
const HUE = {
  azure: 248,
  lapis: 266,
  sky: 232,
  turquoise: 198,
  emerald: 162,
  violet: 295,
  rose: 352,
  amber: 72,
} as const;
const hue = (h: number) => ({ "--h": h }) as CSSProperties;

/** Every module of the platform (the big four have their own cards above), each in its own blue. */
const MODULES = [
  { key: "booking", Icon: CalendarCheck, h: HUE.azure },
  { key: "revenue", Icon: TrendingUp, h: HUE.emerald },
  { key: "groups", Icon: UsersRound, h: HUE.violet },
  { key: "channels", Icon: Globe, h: HUE.amber },
  { key: "precheckin", Icon: Smartphone, h: HUE.turquoise },
  { key: "housekeeping", Icon: SprayCan, h: HUE.lapis },
  { key: "wellness", Icon: Flower2, h: HUE.rose },
  { key: "minibar", Icon: Wine, h: HUE.violet },
  { key: "restaurant", Icon: UtensilsCrossed, h: HUE.amber },
  { key: "cheques", Icon: Landmark, h: HUE.emerald },
  { key: "chain", Icon: Building2, h: HUE.azure },
  { key: "offline", Icon: WifiOff, h: HUE.turquoise },
] as const;

const MADE_FOR_IRAN = [
  { key: "zarinpal", Icon: CreditCard, h: HUE.turquoise },
  { key: "invoice", Icon: ReceiptText, h: HUE.lapis },
  { key: "toman", Icon: Calculator, h: HUE.amber },
  { key: "rtl", Icon: Languages, h: HUE.violet },
  { key: "offline", Icon: WifiOff, h: HUE.emerald },
  { key: "sms", Icon: MessageSquareText, h: HUE.azure },
] as const;

/** Spotihotel next to a classic desktop hotel program, row by row. */
const COMPARE = ["access", "booking", "engine", "portal", "allInOne", "iran", "chain", "updates"] as const;
/** Rows where the classic program has nothing to show. */
const COMPARE_NONE = new Set<string>(["engine", "portal", "chain"]);

const STATS = ["setup", "app", "langs", "modules"] as const;
const FAQ = ["app", "data", "switch", "channels", "books", "chain", "offline"] as const;

/** Spotihotel's own contact details (the "Contact us" section and the footer). */
const CONTACT = COMPANY;

export default async function LandingPage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("landing");

  return (
    <div className="lp min-h-dvh">
      <SiteHeader home />

      <main className="overflow-x-clip">
        {/* ── Hero: the headline and the 3D scene ─────────── */}
        <section className="relative isolate">
          <div aria-hidden="true" className="lp-hero-bg" />
          <div
            aria-hidden="true"
            className="landing-grid lp-lattice pointer-events-none absolute inset-0 -z-10"
          />
          <div className="relative mx-auto grid max-w-7xl items-center gap-2 px-5 pt-12 pb-4 sm:px-8 sm:pt-16 lg:min-h-[min(calc(100svh-9rem),48rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-0 lg:py-6">
            <div className="relative z-10 text-center lg:text-start">
              <span className="lp-pill">
                <span className="lp-dot" aria-hidden="true" />
                {t("badge")}
              </span>
              <h1 className="font-display lp-h1 lp-title mt-7 text-balance">
                {t.rich("titleRich", {
                  hl: (chunks: ReactNode) => <span className="lp-gold">{chunks}</span>,
                })}
              </h1>
              <p className="mx-auto mt-6 max-w-xl text-lg leading-8 text-pretty text-white/65 sm:text-xl sm:leading-9 lg:mx-0">
                {t("subtitleShort")}
              </p>
              <div className="mt-9 flex flex-wrap items-center justify-center gap-3 lg:justify-start">
                <Link href="/signup" className="lp-btn-gold">
                  {t("ctaPrimary")}
                  <ArrowLeft className="size-4 ltr:rotate-180" aria-hidden="true" />
                </Link>
                <FilmButton label={t("ctaVideo")} title={t("film.title")} className="lp-btn-glass" />
              </div>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-3 text-sm text-white/55 lg:justify-start">
                {(["noApp", "zarinpal", "invoice"] as const).map((k) => (
                  <span key={k} className="inline-flex items-center gap-2">
                    <Check
                      className="size-4 text-[color:var(--lp-gold-text)]"
                      strokeWidth={2.5}
                      aria-hidden="true"
                    />
                    {t(`trust.${k}`)}
                  </span>
                ))}
                <a
                  href={getPathname({ href: "/demo", locale })}
                  className="inline-flex items-center gap-1.5 font-semibold text-white/80 underline-offset-4 hover:text-white hover:underline"
                >
                  <MonitorPlay className="size-4" aria-hidden="true" />
                  {t("ctaDemo")}
                </a>
              </div>
            </div>

            <DeviceScene
              className="aspect-[1.4] w-full max-lg:mx-auto max-lg:mt-4 max-lg:max-w-2xl lg:-me-12 lg:aspect-[1.12] lg:w-[calc(100%+3rem)]"
              screens={HERO_SCREENS.map((n) => SHOT(n))}
              phone={SHOT("g-stay", 585)}
              alt={`${t("heroShotAlt")}. ${t("guestShotAlt")}`}
              chips={[
                {
                  icon: <TrendingUp className="size-4" aria-hidden="true" />,
                  label: t("hero3d.occupancy"),
                  value: t("hero3d.occupancyValue"),
                  tone: "blue",
                },
                {
                  icon: <BedDouble className="size-4" aria-hidden="true" />,
                  label: t("hero3d.arrivals"),
                  value: t("hero3d.arrivalsValue"),
                  tone: "green",
                },
                {
                  icon: <ConciergeBell className="size-4" aria-hidden="true" />,
                  label: t("hero3d.order"),
                  value: t("hero3d.orderBody"),
                  tone: "brass",
                },
              ]}
            />
          </div>

          {/* ── Key figures ── */}
          <div className="relative mx-auto max-w-7xl px-5 sm:px-8">
            <dl className="lp-glass grid grid-cols-2 lg:grid-cols-4">
              {STATS.map((k, i) => (
                <div
                  key={k}
                  style={hue([HUE.sky, HUE.turquoise, HUE.violet, HUE.amber][i % 4])}
                  className={cn(
                    "flex flex-col-reverse items-center px-4 py-6 text-center sm:py-8",
                    i % 2 === 1 && "border-s border-white/[0.07]",
                    i >= 2 && "border-t border-white/[0.07] lg:border-t-0",
                    i === 2 && "lg:border-s",
                  )}
                >
                  <dt className="mt-2 text-sm text-white/55">{t(`stats.${k}.label`)}</dt>
                  <dd className="lp-stat">{t(`stats.${k}.value`)}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* ── The film ────────────────────────────────────── */}
        <section className="relative isolate mx-auto max-w-6xl px-5 pt-24 sm:px-8 sm:pt-36">
          <span aria-hidden="true" className="lp-glow -start-[30%] top-0" data-tone="violet" />
          <span aria-hidden="true" className="lp-glow -end-[30%] top-[40%]" data-tone="rose" />
          <SectionHeading
            h={HUE.violet}
            eyebrow={t("film.eyebrow")}
            title={t("film.title")}
            subtitle={t("film.subtitle")}
          />
          <div className="reveal-3d relative mt-12 sm:mt-16">
            <span aria-hidden="true" className="lp-film-glow" />
            <FilmInline
              title={t("film.title")}
              label={t("film.duration")}
              className="rounded-[1.75rem] shadow-[0_60px_120px_-50px_rgb(0_0_0/0.9)] ring-white/10"
            />
          </div>
          <p className="mt-6 text-center">
            <Link href="/videos" className="lp-link">
              {t("film.more")}
            </Link>
          </p>
        </section>

        {/* ── Speed: four tasks, the screen turning in 3D ── */}
        <section
          id="speed"
          className="relative isolate mx-auto max-w-7xl scroll-mt-20 px-5 pt-24 sm:px-8 sm:pt-36"
        >
          <span aria-hidden="true" className="lp-glow -end-[25%] top-[30%]" data-tone="lapis" />
          <span aria-hidden="true" className="lp-glow -start-[30%] top-[65%]" data-tone="emerald" />
          <SectionHeading
            h={HUE.emerald}
            eyebrow={t("speed.eyebrow")}
            title={t("speed.title")}
            subtitle={t("speed.subtitle")}
          />
          <div className="mt-8 lg:mt-0">
            <SpeedStory
              items={SPEED.map(({ key, shot }, i) => ({
                key,
                hue: [HUE.azure, HUE.emerald, HUE.violet, HUE.amber][i % 4],
                metric: t(`speed.items.${key}.metric`),
                title: t(`speed.items.${key}.title`),
                body: t(`speed.items.${key}.body`),
                shot: SHOT(shot),
                alt: t(`speed.items.${key}.title`),
              }))}
            />
          </div>
        </section>

        {/* ── Platform (bento) ────────────────────────────── */}
        <section
          id="features"
          className="relative isolate mx-auto max-w-7xl scroll-mt-20 px-5 pt-24 sm:px-8 sm:pt-36"
        >
          <span
            aria-hidden="true"
            className="lp-glow start-1/2 top-0 -translate-x-1/2 rtl:translate-x-1/2"
            data-tone="azure"
          />
          <span aria-hidden="true" className="lp-glow -end-[30%] bottom-[5%]" data-tone="turquoise" />
          <span aria-hidden="true" className="lp-glow -start-[30%] bottom-[30%]" data-tone="violet" />
          <span aria-hidden="true" className="lp-glow -end-[20%] top-[38%]" data-tone="amber" />
          <SectionHeading
            h={HUE.sky}
            eyebrow={t("platform.eyebrow")}
            title={t("platform.title")}
            subtitle={t("platform.subtitle")}
          />
          <div className="reveal-3d mt-12 grid gap-4 sm:mt-16 lg:grid-cols-3">
            <Bento
              className="lg:col-span-2"
              Icon={KeyRound}
              h={HUE.azure}
              title={t("platform.planning.title")}
              body={t("platform.planning.body")}
            >
              <Peek name="planning" alt={t("platform.planning.title")} />
            </Bento>
            <Bento
              className="lg:row-span-2"
              Icon={QrCode}
              h={HUE.turquoise}
              title={t("platform.qr.title")}
              body={t("platform.qr.body")}
            >
              <div className="lp-phone">
                <img
                  src={SHOT("g-stay", 390)}
                  srcSet={`${SHOT("g-stay", 390)} 390w, ${SHOT("g-stay", 585)} 585w`}
                  sizes="216px"
                  alt={t("guestShotAlt")}
                  loading="lazy"
                  decoding="async"
                  width={390}
                  height={664}
                />
              </div>
            </Bento>
            <Bento
              Icon={BarChart3}
              h={HUE.violet}
              title={t("platform.reports.title")}
              body={t("platform.reports.body")}
            >
              <Peek name="ledger" alt={t("platform.reports.title")} />
            </Bento>
            <Bento Icon={ChefHat} h={HUE.amber} title={t("platform.kds.title")} body={t("platform.kds.body")}>
              <Peek name="pos" alt={t("platform.kds.title")} />
            </Bento>
          </div>
          {/* ── Every other module, each in its own colour ── */}
          <div className="reveal-3d mt-20 flex flex-wrap items-end justify-between gap-4 sm:mt-24">
            <h3 className="font-display lp-title max-w-xl text-[1.7rem] text-balance sm:text-[2.2rem]">
              {t("platform.modsTitle")}
            </h3>
            <span className="lp-pill lp-pill-blue">
              <span className="lp-dot lp-dot-blue" aria-hidden="true" />
              {t("platform.modsCount", { count: MODULES.length })}
            </span>
          </div>
          <SpotlightGrid className="reveal-3d mt-8 grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:gap-4 lg:grid-cols-4">
            {MODULES.map(({ key, Icon, h }) => (
              <li key={key} className="lp-mod group flex items-start gap-4 min-[420px]:block" style={hue(h)}>
                <span className="lp-mod-icon">
                  <Icon className="size-[1.35rem]" aria-hidden="true" />
                </span>
                <div>
                  <h4 className="text-base font-bold text-white min-[420px]:mt-5 sm:text-[1.075rem]">
                    {t(`platform.mods.${key}.title`)}
                  </h4>
                  <p className="mt-1.5 text-sm leading-6 text-white/60 min-[420px]:mt-2">
                    {t(`platform.mods.${key}.body`)}
                  </p>
                </div>
              </li>
            ))}
          </SpotlightGrid>
        </section>

        {/* ── How it works ────────────────────────────────── */}
        <section
          id="how"
          className="relative isolate mx-auto max-w-7xl scroll-mt-20 px-5 pt-24 sm:px-8 sm:pt-36"
        >
          <span aria-hidden="true" className="lp-glow -start-[25%] top-[20%]" data-tone="violet" />
          <span aria-hidden="true" className="lp-glow -end-[25%] top-[45%]" data-tone="amber" />
          <SectionHeading
            h={HUE.violet}
            eyebrow={t("howEyebrow")}
            title={t("howTitle")}
            subtitle={t("howSubtitle")}
          />
          <ol className="reveal-3d relative mt-12 grid gap-4 sm:mt-16 md:grid-cols-3 md:gap-5">
            <span aria-hidden="true" className="lp-how-line hidden md:block" />
            {STEPS.map(({ key, Icon }, i) => (
              <li
                key={key}
                className="lp-card lp-card-tint group relative overflow-hidden p-7 sm:p-8"
                style={hue([HUE.azure, HUE.violet, HUE.amber][i % 3])}
              >
                <span aria-hidden="true" className="lp-num">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="lp-cube">
                  <Icon className="size-6" aria-hidden="true" />
                </span>
                <h3 className="mt-7 text-xl font-bold text-white">{t(`howSteps.${key}.title`)}</h3>
                <p className="mt-2.5 leading-7 text-white/60">{t(`howSteps.${key}.body`)}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* ── Made for Iran ───────────────────────────────── */}
        <section className="relative mt-24 sm:mt-36">
          <div className="lp-band relative isolate overflow-hidden">
            <div
              aria-hidden="true"
              className="landing-grid lp-lattice pointer-events-none absolute inset-0 -z-10 opacity-60"
            />
            <div className="mx-auto grid max-w-7xl items-center gap-8 px-5 py-20 sm:px-8 sm:py-28 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-12">
              <div>
                <SectionHeading
                  h={HUE.turquoise}
                  align="start"
                  eyebrow={t("iran.eyebrow")}
                  title={t("iran.title")}
                />
                <ul className="reveal-3d mt-10 grid gap-3 sm:grid-cols-2">
                  {MADE_FOR_IRAN.map(({ key, Icon, h }) => (
                    <li key={key} className="lp-tile flex items-start gap-3.5" style={hue(h)}>
                      <span className="lp-mod-icon size-10 shrink-0 rounded-xl">
                        <Icon className="size-5" aria-hidden="true" />
                      </span>
                      <span>
                        <span className="block font-bold text-white">{t(`iran.items.${key}.title`)}</span>
                        <span className="mt-1 block text-sm leading-6 text-white/55">
                          {t(`iran.items.${key}.body`)}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="reveal-3d max-lg:-order-1 lg:-me-8">
                <IranMap3D
                  label={t("iran.map.label")}
                  cityNames={{
                    tehran: t("iran.map.cities.tehran"),
                    tabriz: t("iran.map.cities.tabriz"),
                    mashhad: t("iran.map.cities.mashhad"),
                    isfahan: t("iran.map.cities.isfahan"),
                    shiraz: t("iran.map.cities.shiraz"),
                    kish: t("iran.map.cities.kish"),
                  }}
                />
              </div>
            </div>
          </div>
        </section>

        {/* ── Compared with a classic hotel program ───────── */}
        <section className="relative isolate mx-auto max-w-5xl px-5 pt-24 sm:px-8 sm:pt-36">
          <span
            aria-hidden="true"
            className="lp-glow start-1/2 top-[25%] -translate-x-1/2 rtl:translate-x-1/2"
            data-tone="violet"
          />
          <span aria-hidden="true" className="lp-glow -start-[35%] top-[60%]" data-tone="rose" />
          <SectionHeading h={HUE.rose} eyebrow={t("compare.eyebrow")} title={t("compare.title")} />
          {/* Phones: one card per row, both answers visible, instead of a table that scrolls sideways. */}
          <ul className="reveal-3d mt-10 space-y-2.5 md:hidden">
            {COMPARE.map((k) => (
              <li key={k} className="lp-tile">
                <p className="text-sm font-bold text-white">{t(`compare.rows.${k}.label`)}</p>
                <p className="mt-2 flex items-start gap-2 text-sm text-white/85">
                  <span className="lp-yes mt-0.5">
                    <Check className="size-3" strokeWidth={3} aria-hidden="true" />
                  </span>
                  <span>
                    <span className="font-semibold text-[color:var(--lp-gold-text)]">
                      {t("compare.us")}:{" "}
                    </span>
                    {t(`compare.rows.${k}.us`)}
                  </span>
                </p>
                <p className="mt-1.5 flex items-start gap-2 text-xs leading-5 text-white/45">
                  <span className="lp-no mt-0.5">
                    {COMPARE_NONE.has(k) ? (
                      <X className="size-3" strokeWidth={3} aria-hidden="true" />
                    ) : (
                      <span className="size-1.5 rounded-full bg-current" />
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
          <div className="lp-card reveal-3d mt-14 overflow-hidden max-md:hidden">
            <table className="w-full text-[0.95rem]">
              <thead>
                <tr className="border-b border-white/[0.07]">
                  <th scope="col" className="w-[30%] px-6 py-5 text-start">
                    <span className="sr-only">{t("compare.feature")}</span>
                  </th>
                  <th scope="col" className="lp-us-head px-6 py-5 text-start">
                    {t("compare.us")}
                  </th>
                  <th scope="col" className="px-6 py-5 text-start font-semibold text-white/45">
                    {t("compare.them")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {COMPARE.map((k) => (
                  <tr key={k} className="border-b border-white/[0.06] last:border-b-0">
                    <th scope="row" className="px-6 py-4 text-start font-semibold text-white">
                      {t(`compare.rows.${k}.label`)}
                    </th>
                    <td className="lp-us-cell px-6 py-4 text-white/90">
                      <span className="flex items-start gap-2.5">
                        <span className="lp-yes mt-0.5">
                          <Check className="size-3" strokeWidth={3} aria-hidden="true" />
                        </span>
                        {t(`compare.rows.${k}.us`)}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-white/45">
                      <span className="flex items-start gap-2.5">
                        {COMPARE_NONE.has(k) ? (
                          <span className="lp-no mt-0.5">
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
        <section
          id="faq"
          className="relative isolate mx-auto max-w-7xl scroll-mt-20 px-5 pt-24 sm:px-8 sm:pt-36"
        >
          <span aria-hidden="true" className="lp-glow -end-[25%] top-[15%]" data-tone="turquoise" />
          <span aria-hidden="true" className="lp-glow -start-[30%] top-[55%]" data-tone="emerald" />
          <div className="grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16">
            <div className="lg:sticky lg:top-28 lg:self-start">
              <SectionHeading
                h={HUE.turquoise}
                align="start"
                title={t("faqTitle")}
                subtitle={t("contact.subtitle")}
              />
              <a href="#contact" className="lp-btn-glass mt-8 max-lg:hidden">
                <span className="grid size-8 place-items-center rounded-full bg-white/10">
                  <MessageSquareText className="size-4" aria-hidden="true" />
                </span>
                {t("nav.contact")}
              </a>
            </div>
            <div className="reveal-3d space-y-3">
              {FAQ.map((k) => (
                <details key={k} className="lp-faq group">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[1.05rem] font-semibold text-white">
                    {t(`hotelFaq.${k}.q`)}
                    <span className="lp-faq-icon">
                      <ChevronDown className="size-4" aria-hidden="true" />
                    </span>
                  </summary>
                  <p className="mt-3 leading-8 text-white/60">{t(`hotelFaq.${k}.a`)}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* ── Contact ─────────────────────────────────────── */}
        <section
          id="contact"
          className="relative isolate mx-auto max-w-7xl scroll-mt-20 px-5 pt-24 sm:px-8 sm:pt-36"
        >
          <span aria-hidden="true" className="lp-glow -start-[25%] top-0" data-tone="azure" />
          <span aria-hidden="true" className="lp-glow -end-[25%] top-[20%]" data-tone="violet" />
          <SectionHeading h={HUE.sky} title={t("contact.title")} />
          <div className="reveal-3d mt-12 grid gap-4 sm:grid-cols-3">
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
            ].map(({ key, Icon, value, href, ltr }, i) => (
              <div
                key={key}
                className="lp-tile flex items-start gap-4 p-5 sm:p-6"
                style={hue([HUE.azure, HUE.emerald, HUE.violet][i])}
              >
                <span className="lp-mod-icon size-11 shrink-0 rounded-xl">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm text-white/50">{t(`contact.${key}`)}</span>
                  {href ? (
                    <a
                      href={href}
                      dir={ltr ? "ltr" : undefined}
                      className="mt-1 block font-semibold break-words text-white hover:text-[color:var(--lp-gold-text)]"
                    >
                      {value}
                    </a>
                  ) : (
                    <span className="mt-1 block leading-7 font-semibold text-white">{value}</span>
                  )}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* ── Final call: on a moving floor of light ──────── */}
        <section className="relative px-5 pt-24 pb-24 sm:px-8 sm:pt-36 sm:pb-32">
          <div className="lp-cta reveal-3d relative isolate mx-auto max-w-7xl overflow-hidden rounded-[2rem] px-6 py-16 text-center sm:px-12 sm:py-24">
            <div aria-hidden="true" className="lp-cta-floor" />
            <span aria-hidden="true" className="lp-cta-orb" />
            <h2 className="font-display lp-h2 lp-title mx-auto max-w-3xl text-balance">{t("finalTitle")}</h2>
            <p className="mx-auto mt-5 max-w-xl text-lg leading-8 text-white/65">{t("finalBody")}</p>
            <div className="mt-10 flex flex-wrap justify-center gap-3">
              <Link href="/signup" className="lp-btn-gold">
                {t("ctaPrimary")}
                <ArrowLeft className="size-4 ltr:rotate-180" aria-hidden="true" />
              </Link>
              <a href={getPathname({ href: "/demo", locale })} className="lp-btn-glass ps-6 pe-6">
                <MonitorPlay className="size-4" aria-hidden="true" />
                {t("ctaDemo")}
              </a>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

function SectionHeading({
  eyebrow,
  title,
  subtitle,
  align = "center",
  h,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  align?: "center" | "start";
  /** The section's colour (OKLCH hue): the eyebrow and the end of the title's gradient. */
  h?: number;
}) {
  return (
    <div
      style={h === undefined ? undefined : hue(h)}
      className={cn(
        "reveal-3d",
        h !== undefined && "lp-tinted",
        align === "center" ? "mx-auto max-w-3xl text-center" : "max-w-xl",
      )}
    >
      {eyebrow ? <span className="lp-pill lp-eyebrow">{eyebrow}</span> : null}
      <h2 className={cn("font-display lp-h2 lp-title text-balance", eyebrow && "mt-6")}>{title}</h2>
      {subtitle ? (
        <p
          className={cn(
            "mt-5 text-lg leading-8 text-pretty text-white/60",
            align === "center" && "mx-auto max-w-2xl",
          )}
        >
          {subtitle}
        </p>
      ) : null}
    </div>
  );
}

function Bento({
  Icon,
  title,
  body,
  h,
  className,
  children,
}: {
  Icon: typeof Smartphone;
  title: string;
  body: string;
  /** The card's colour (OKLCH hue). */
  h: number;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <Tilt3D
      max={4}
      style={hue(h)}
      className={cn("lp-card lp-card-tint group flex flex-col overflow-hidden p-6 sm:p-8", className)}
    >
      <span className="lp-mod-icon">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <h3 className="mt-6 text-xl font-bold text-white sm:text-[1.4rem]">{title}</h3>
      <p className="mt-2.5 max-w-xl leading-7 text-white/60">{body}</p>
      <div className="mt-auto pt-8">{children}</div>
    </Tilt3D>
  );
}

/** A real screen of the software rising from the bottom of its card, tilted back in 3D. */
function Peek({ name, alt }: { name: string; alt: string }) {
  return (
    <div className="lp-peek">
      <img
        src={SHOT(name, 960)}
        srcSet={`${SHOT(name, 960)} 960w, ${SHOT(name, 1600)} 1600w`}
        sizes="(min-width: 1024px) 760px, 100vw"
        alt={alt}
        loading="lazy"
        decoding="async"
        width={1600}
        height={1000}
      />
    </div>
  );
}
