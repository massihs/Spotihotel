import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { AppShell, ShellSkeleton } from "@/components/dashboard/app-shell";
import type { NavItem } from "@/components/dashboard/sidebar-nav";
import { IconChart, IconStore, IconUsers } from "@/components/ui/icons";
import { requirePlatform } from "@/server/auth/current";
import { Bug, CreditCard, Eye, Headset, LayoutGrid, Music, Shield } from "@/components/icons";
import { platformAccess, platformCaps, type PlatformCap } from "@/lib/platform-roles";
import { db } from "@/server/db/client";
import { platformUnread } from "@/server/modules/support/service";
import { Link } from "@/i18n/navigation";

export default function AdminLayout({ children }: LayoutProps<"/[locale]/admin">) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}

async function AdminShell({ children }: { children: React.ReactNode }) {
  const user = await requirePlatform();
  const caps = platformCaps(user);
  const access = platformAccess(user)!;
  const [t, ta, supportUnread] = await Promise.all([
    getTranslations("nav"),
    getTranslations("admin.team"),
    caps.has("support") ? platformUnread(db) : 0,
  ]);
  const items: (NavItem & { cap: PlatformCap })[] = [
    {
      cap: "overview",
      href: "/admin",
      label: t("adminOverview"),
      icon: <IconChart />,
      exact: true,
      primary: true,
    },
    {
      cap: "restaurants",
      href: "/admin/restaurants",
      label: t("adminRestaurants"),
      icon: <IconStore />,
      primary: true,
    },
    { cap: "users", href: "/admin/users", label: t("adminUsers"), icon: <IconUsers />, primary: true },
    { cap: "music", href: "/admin/music", label: t("adminMusic"), icon: <Music />, primary: true },
    { cap: "plans", href: "/admin/plans", label: t("adminPlans"), icon: <CreditCard />, primary: true },
    { cap: "audience", href: "/admin/audience", label: t("adminAudience"), icon: <Eye />, primary: true },
    { cap: "errors", href: "/admin/errors", label: t("adminErrors"), icon: <Bug />, primary: true },
    {
      cap: "support",
      href: "/admin/support",
      label: t("adminSupport"),
      icon: <Headset />,
      badge: supportUnread,
    },
    { cap: "team", href: "/admin/team", label: t("adminTeam"), icon: <Shield /> },
  ];
  return (
    <AppShell
      title={t("admin")}
      subtitle={ta(`access.${access}`)}
      brand="indigo"
      user={user}
      nav={items.filter((n) => caps.has(n.cap)).map(({ cap: _c, ...n }) => n)}
      footer={
        <Link
          href="/dashboard"
          className="flex h-10 items-center gap-3 rounded-lg px-3 text-sm text-fg-muted hover:bg-surface-2 hover:text-fg"
        >
          <LayoutGrid className="size-4" aria-hidden="true" />
          {t("switchRestaurant")}
        </Link>
      }
    >
      {children}
    </AppShell>
  );
}
