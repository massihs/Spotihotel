import { LogOut, Smartphone } from "@/components/icons";
import { ShadedMain } from "./shaded-main";
import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { logoutAction } from "@/app/[locale]/(auth)/actions";
import { LanguageSwitcher } from "@/components/language-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import { NavProgress } from "./nav-progress";
import { Logo, LogoMark } from "@/components/ui/logo";
import { Link } from "@/i18n/navigation";
import { CommandPalette, type SearchEntry } from "./command-palette";
import { initialsOf } from "@/components/ui/place-initials";
import { MobileTabBar, NavTrail, SidebarNav, type NavItem } from "./sidebar-nav";
import { NAV_OPEN_COOKIE } from "./nav-cookie";
import { PageIcon } from "./page-icon";
import { SegScroll } from "./seg-scroll";
import { cookies } from "next/headers";

/** Shared chrome for the restaurant dashboard and the super-admin console. */
export async function AppShell({
  title,
  subtitle,
  avatar,
  nav,
  footer,
  user,
  headerExtra,
  brand,
  kind,
  search,
  staysOf,
  children,
}: {
  /** Extra go-anywhere entries (tabs, settings sections) on top of the navigation. */
  search?: SearchEntry[];
  /** A hotel's id: the search also finds its bookings. */
  staysOf?: string;
  /** Restaurant brand color key: scopes the accent (data-brand). */
  brand?: string;
  /** Establishment kind: hotels get their own, quieter navy theme (data-kind). */
  kind?: string;
  title: string;
  subtitle?: string;
  /** Restaurant logo URL, shown in the sidebar identity card. */
  avatar?: string | null;
  nav: NavItem[];
  footer?: ReactNode;
  /** Shown in the top bar on every breakpoint (notifications, live status). */
  headerExtra?: ReactNode;
  user: { fullName: string; email: string; phoneVerified?: boolean };
  children: ReactNode;
}) {
  const [t, jar] = await Promise.all([getTranslations(), cookies()]);
  // Menu sections the person left open on this device.
  const navOpen = decodeURIComponent(jar.get(NAV_OPEN_COOKIE)?.value ?? "")
    .split(",")
    .filter(Boolean);
  const identity = (
    <div className="flex min-w-0 items-center gap-3">
      <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-white text-base font-bold text-accent-text ring-2 ring-accent/60">
        {avatar ? <img src={avatar} alt="" className="size-full object-contain p-0.5" /> : initialsOf(title)}
      </span>
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold">{title}</p>
        {subtitle ? (
          <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-fg-muted">
            <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
            {subtitle}
          </p>
        ) : null}
      </div>
    </div>
  );
  const initials = user.fullName
    .split(/\s+/)
    .map((w) => [...w][0] ?? "")
    .slice(0, 2)
    .join("");
  const account = (
    <div className="rounded-2xl border border-border bg-surface p-3">
      <div className="flex items-center gap-2.5">
        <span
          className="grid size-9 shrink-0 place-items-center rounded-full text-sm font-bold text-white"
          style={{ background: "var(--brand-gradient)" }}
          aria-hidden="true"
        >
          {initials || "•"}
        </span>
        <Link href="/me" className="min-w-0 hover:underline">
          <p className="truncate text-sm font-semibold">{user.fullName}</p>
          <p className="latin-digits truncate text-xs text-fg-muted" dir="ltr">
            {user.email}
          </p>
        </Link>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <LanguageSwitcher />
        <ThemeToggle />
        <form action={logoutAction}>
          <button
            type="submit"
            className="inline-flex h-9 items-center gap-1.5 rounded-md px-3 text-sm font-medium whitespace-nowrap text-fg-muted ring-1 ring-border hover:bg-surface-2 hover:text-fg"
          >
            <LogOut className="size-4" aria-hidden="true" />
            {t("common.logout")}
          </button>
        </form>
      </div>
    </div>
  );

  // Desktop sidebar: one compact row so the navigation keeps the height.
  const accountRow = (
    <div className="flex items-center gap-2.5 rounded-2xl border border-border bg-surface/70 p-2.5">
      <span
        className="grid size-9 shrink-0 place-items-center rounded-full text-sm font-bold text-white"
        style={{ background: "var(--brand-gradient)" }}
        aria-hidden="true"
      >
        {initials || "•"}
      </span>
      <Link href="/me" title={t("me.title")} className="min-w-0 flex-1 hover:underline">
        <p className="truncate text-sm font-semibold">{user.fullName}</p>
        <p className="latin-digits truncate text-xs text-fg-muted" dir="ltr">
          {user.email}
        </p>
      </Link>
      <form action={logoutAction}>
        <button
          type="submit"
          title={t("common.logout")}
          aria-label={t("common.logout")}
          className="grid size-9 place-items-center rounded-full text-fg-muted ring-1 ring-border hover:bg-surface-2 hover:text-fg"
        >
          <LogOut className="size-4" aria-hidden="true" />
        </button>
      </form>
    </div>
  );

  return (
    <div
      data-brand={brand}
      data-kind={kind}
      className="min-h-dvh bg-bg lg:grid lg:grid-cols-[300px_1fr] print:block print:bg-white"
    >
      <NavProgress />
      <SegScroll />
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:start-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2"
      >
        {t("common.skipToContent")}
      </a>

      {/* Desktop sidebar */}
      <div className="on-dark sidebar-shade relative hidden overflow-hidden bg-sidebar lg:block print:hidden">
        {/* Brand glow behind the logo. */}
        <div
          className="brand-glow pointer-events-none absolute -start-20 -top-24 size-72 rounded-full opacity-35 blur-3xl"
          style={{ background: "var(--brand-gradient)" }}
          aria-hidden="true"
        />
        {/* The Persian star lattice in brass, fading down the sidebar, and a fine grain. */}
        <span
          className="texture-khatam texture-fade-b [--tex-color:var(--brass)] [--tex-opacity:0.1] [--tex-size:76px]"
          aria-hidden="true"
        />
        <span className="texture-grain [--grain-opacity:0.1]" aria-hidden="true" />
        <aside className="relative flex flex-col lg:sticky lg:top-0 lg:h-dvh">
          <div className="px-5 pt-6 pb-5">
            <Link href="/dashboard" aria-label="Spotihotel" className="inline-flex">
              <Logo />
            </Link>
          </div>
          <div className="mx-3 rounded-2xl border border-border bg-surface/70 p-2.5 backdrop-blur">
            {identity}
          </div>
          <div className="relative min-h-0 flex-1">
            <div data-nav-scroll="" className="nav-scroll h-full overflow-y-auto px-3 pt-2 pb-8">
              <SidebarNav items={nav} label={title} initialOpen={navOpen} />
              {footer ? <div className="mt-4 border-t border-border pt-4">{footer}</div> : null}
            </div>
            {/* Fades the list out above the account row instead of cutting a label in half. */}
            <div
              className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-sidebar to-transparent"
              aria-hidden="true"
            />
          </div>
          <div className="p-3">{accountRow}</div>
        </aside>
      </div>

      <div className="relative min-w-0">
        {/* Soft brand wash at the top of every page. */}
        <div
          className="brand-wash pointer-events-none absolute inset-x-0 top-0 h-[26rem] bg-gradient-to-b from-accent-soft/80 to-transparent print:hidden"
          aria-hidden="true"
        />
        {/* Top bar */}
        <header className="sticky top-0 z-30 border-b border-border/70 bg-surface/75 backdrop-blur-xl print:hidden">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-8">
            <Link href="/dashboard" aria-label="Spotihotel" className="lg:hidden">
              <LogoMark className="size-8" />
            </Link>
            <div className="min-w-0 flex-1 lg:hidden">
              <p className="truncate text-sm font-semibold">{title}</p>
              {subtitle ? <p className="truncate text-xs text-fg-muted">{subtitle}</p> : null}
            </div>
            <NavTrail items={nav} />
            <div className="ms-auto flex items-center gap-0.5 sm:gap-1">
              <LanguageSwitcher className="hidden lg:inline-flex" />
              <ThemeToggle className="max-lg:hidden" />
              <CommandPalette
                entries={[
                  ...nav.map((n) => ({ href: n.href, label: n.label, hint: n.group, icon: n.icon })),
                  ...(search ?? []),
                ]}
                staysOf={staysOf}
              />
              {headerExtra}
            </div>
          </div>
        </header>
        <ShadedMain className="relative isolate mx-auto max-w-7xl px-4 pt-6 pb-28 sm:px-8 lg:pt-8 lg:pb-12 print:max-w-none print:p-0">
          {/* Without a verified mobile, a forgotten password cannot be recovered: a quiet reminder. */}
          {user.phoneVerified === false ? (
            <Link
              href="/me#phone"
              className="mb-4 flex items-center gap-3 rounded-2xl border border-warning/40 bg-warning-soft px-4 py-3 text-sm hover:border-warning print:hidden"
            >
              <Smartphone className="size-5 shrink-0 text-warning" aria-hidden="true" />
              <span className="min-w-0 flex-1">{t("me.reminder")}</span>
              <span className="shrink-0 font-semibold text-accent-text">{t("me.reminderCta")}</span>
            </Link>
          ) : null}
          {children}
        </ShadedMain>
      </div>

      <MobileTabBar
        items={nav}
        sheet={
          <div className="space-y-3">
            {footer ? <div className="rounded-xl border border-border p-2">{footer}</div> : null}
            {account}
          </div>
        }
      />
    </div>
  );
}

/**
 * The top of every page: a band of the section's blue (the khatam lattice, a glow), the section's
 * icon, the title and what the page is for, the page's actions; `meta` adds chips above the title.
 */
export function PageHeader({
  title,
  description,
  actions,
  meta,
  icon,
  compact = false,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  meta?: ReactNode;
  /** Replaces the section's icon (false: none). */
  icon?: ReactNode | false;
  /**
   * Work screens used all day (front desk, housekeeping, orders…): one slim row, so the work starts
   * at the top of the screen; the description only from laptops up.
   */
  compact?: boolean;
}) {
  if (compact)
    return (
      <div className="page-hero relative isolate mb-4 overflow-hidden rounded-2xl border border-border bg-surface px-4 py-3 shadow-[var(--shadow-card)] sm:px-5 lg:mb-5 print:mb-4 print:border-0 print:p-0 print:shadow-none">
        <div className="relative flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5">
          <div className="flex min-w-0 items-center gap-3">
            <span className="hidden sm:block print:hidden [&>*]:size-10!">
              {icon === false ? null : (icon ?? <PageIcon />)}
            </span>
            <div className="min-w-0">
              {meta ? (
                <div className="mb-1 flex flex-wrap items-center gap-2 text-[12.5px]">{meta}</div>
              ) : null}
              <h1 className="title-ink text-xl leading-tight font-extrabold sm:text-[22px]">{title}</h1>
              {description ? (
                <p className="mt-0.5 hidden max-w-3xl text-[13px] leading-5 text-fg-muted lg:line-clamp-1">
                  {description}
                </p>
              ) : null}
            </div>
          </div>
          {actions ? (
            <div className="flex items-center gap-2 max-sm:-mx-4 max-sm:w-[calc(100%+2rem)] max-sm:[scrollbar-width:none] max-sm:overflow-x-auto max-sm:px-4 sm:flex-wrap print:hidden max-sm:[&>*]:shrink-0">
              {actions}
            </div>
          ) : null}
        </div>
      </div>
    );
  return (
    <div className="page-hero relative isolate mb-5 overflow-hidden rounded-2xl border border-border bg-surface px-4 pt-4 pb-6 shadow-[var(--shadow-card)] sm:px-6 sm:pt-5 sm:pb-7 lg:mb-7 print:mb-4 print:border-0 print:p-0 print:shadow-none">
      <span
        aria-hidden="true"
        className="texture-khatam texture-fade-corner [--tex-color:var(--shade,var(--accent))] [--tex-opacity:0.1] [--tex-size:56px] print:hidden"
      />
      {/* A frieze of tile diamonds along the bottom edge. */}
      <span aria-hidden="true" className="k-frieze absolute inset-x-0 bottom-0 print:hidden" />
      <span
        aria-hidden="true"
        className="home-hero-glow pointer-events-none absolute -end-28 -top-32 size-80 rounded-full print:hidden"
      />
      <div className="relative flex flex-wrap items-end justify-between gap-3 sm:gap-4">
        <div className="flex min-w-0 items-start gap-3.5">
          <span className="print:hidden">{icon === false ? null : (icon ?? <PageIcon />)}</span>
          <div className="min-w-0">
            {meta ? <div className="mb-2 flex flex-wrap items-center gap-2 text-[12.5px]">{meta}</div> : null}
            <h1 className="title-ink text-[23px] leading-tight font-extrabold sm:text-[28px]">{title}</h1>
            {description ? (
              <p className="mt-1 line-clamp-2 max-w-3xl text-[13px] leading-5 text-fg-muted sm:mt-1.5 sm:line-clamp-none sm:text-sm sm:leading-6">
                {description}
              </p>
            ) : null}
          </div>
        </div>
        {/* Phones: one row of actions that scrolls, instead of a stack of pills above the content. */}
        {actions ? (
          <div className="flex items-center gap-2 max-sm:-mx-4 max-sm:w-[calc(100%+2rem)] max-sm:[scrollbar-width:none] max-sm:overflow-x-auto max-sm:px-4 sm:flex-wrap print:hidden max-sm:[&>*]:shrink-0">
            {actions}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function ShellSkeleton() {
  return (
    <div className="min-h-dvh bg-bg lg:grid lg:grid-cols-[300px_1fr]" aria-busy="true">
      <aside className="hidden bg-sidebar lg:block" />
      <div className="px-4 py-8 sm:px-8">
        <div className="h-8 w-56 animate-pulse rounded-full bg-surface-3" />
        <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-32 animate-pulse rounded-2xl bg-surface" />
          ))}
        </div>
      </div>
    </div>
  );
}
