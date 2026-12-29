import { LogIn, MonitorPlay } from "@/components/icons";
import { getTranslations } from "next-intl/server";
import { LanguageSwitcher } from "@/components/language-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import { buttonClasses } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/cn";
import { Beacon } from "./beacon";

/** The public site's top bar (landing, pricing). `home`: anchors scroll in place. */
export async function SiteHeader({
  home = false,
  active,
}: {
  home?: boolean;
  active?: "restaurants" | "pricing" | "videos";
}) {
  const t = await getTranslations("landing");
  const anchor = (id: string) => (home ? `#${id}` : `/#${id}`);
  // One look for every link of the bar: a pill that lights up on hover, filled when it is the
  // current page.
  const item = (on = false) =>
    cn(
      "site-nav-link rounded-full px-2 py-1.5 transition-colors xl:px-3",
      on ? "is-active font-semibold text-fg" : "hover:text-fg",
    );
  return (
    <header
      className={cn(
        "site-header sticky top-0 z-40 border-b backdrop-blur-xl",
        // Home: the night page shows through a darker glass.
        home ? "is-home border-white/[0.07] bg-bg/70" : "border-border/70 bg-bg/80",
      )}
    >
      <Beacon />
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-4 sm:h-[4.5rem] sm:gap-3 sm:px-6 xl:px-8">
        <Logo className="site-logo" />
        <nav className="site-nav ms-3 hidden items-center gap-0.5 rounded-full p-1 text-[0.95rem] font-medium whitespace-nowrap text-fg-muted lg:flex xl:ms-6">
          <Link href="/pricing" className={item(active === "pricing")}>
            {t("nav.pricing")}
          </Link>
          <Link href="/videos" className={item(active === "videos")}>
            {t("nav.videos")}
          </Link>
          <a href={anchor("how")} className={item()}>
            {t("nav.how")}
          </a>
          <a href={anchor("features")} className={item()}>
            {t("nav.features")}
          </a>
          <a href={anchor("faq")} className={item()}>
            {t("nav.faq")}
          </a>
          <a href={anchor("contact")} className={item()}>
            {t("nav.contact")}
          </a>
        </nav>
        <div className="ms-auto flex items-center gap-1.5 sm:gap-2">
          {/* The full button on the home page; elsewhere (one more icon there, the day/night
              switch) only its icon, so the bar never overflows. */}
          <Link
            href="/demo"
            title={t("ctaDemo")}
            className={cn(
              "site-ghost hidden h-10 items-center gap-2 rounded-full text-[0.95rem] font-medium whitespace-nowrap text-fg-muted transition-colors hover:text-fg md:inline-flex lg:hidden xl:inline-flex",
              home ? "px-4" : "w-10 justify-center px-0",
            )}
          >
            <MonitorPlay className="size-[1.1rem] shrink-0" aria-hidden="true" />
            <span className={home ? undefined : "sr-only"}>{t("ctaDemo")}</span>
          </Link>
          <LanguageSwitcher className="hidden h-10 rounded-full px-3 text-[0.95rem] sm:inline-flex" />
          {/* The home page is always at night: no day/night switch there. */}
          {home ? null : <ThemeToggle />}
          <Link
            href="/login"
            aria-label={t("ctaSecondary")}
            className="inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-[0.95rem] font-medium whitespace-nowrap text-fg-muted ring-1 ring-border transition-colors hover:text-fg sm:ring-0"
          >
            <LogIn className="size-[1.1rem] sm:hidden" aria-hidden="true" />
            <span className="max-sm:sr-only">{t("ctaSecondary")}</span>
          </Link>
          <Link
            href="/signup"
            className={
              home ? "lp-btn-gold lp-btn-sm" : buttonClasses("accent", "sm", "h-10 px-4 text-[0.95rem]")
            }
          >
            {/* Phones, and the tight 1024–1280 px range: the short label. */}
            <span className="whitespace-nowrap sm:hidden lg:inline xl:hidden">{t("footer.signup")}</span>
            <span className="hidden whitespace-nowrap sm:inline lg:hidden xl:inline">{t("ctaPrimary")}</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
