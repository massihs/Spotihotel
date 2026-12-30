import { Suspense } from "react";
import { CheckInHost } from "@/components/pms/check-in-wizard";
import { TOOL_BUTTON } from "@/components/ui/tool-button";
import { cn } from "@/lib/cn";
import { sectionFilterOf } from "@/server/modules/team/sections";
import { getTranslations } from "next-intl/server";
import { AppShell, ShellSkeleton } from "@/components/dashboard/app-shell";
import {
  Apple,
  Download,
  Monitor,
  BookOpenCheck,
  Coins,
  Eye,
  HandCoins,
  ChartSpline,
  UsersRound,
  Building2,
  CalendarRange,
  Contact,
  Flower2,
  Hotel,
  KeyRound,
  NotebookTabs,
  Landmark,
  Boxes,
  HeartHandshake,
  ChartColumn,
  Bike,
  CalendarClock,
  Network,
  BedDouble,
  SprayCan,
  FileBarChart,
  Calculator,
  ConciergeBell,
  CreditCard,
  Headset,
  ChefHat,
  FileText,
  LayoutDashboard,
  LayoutGrid,
  NotebookPen,
  Music,
  QrCode,
  ReceiptText,
  Settings,
  Star,
  Store,
  Shield,
  UtensilsCrossed,
  Users,
  Wallet,
  Shirt,
  ShieldAlert,
  Tv,
  Wifi,
  Wine,
  Wrench,
  Laptop,
} from "@/components/icons";
import { getDisabledModules, logoUrl } from "@/server/modules/restaurants/settings";
import type { ModuleKey } from "@/lib/modules";
import { desktopDownloads } from "@/lib/desktop";
import type { NavItem } from "@/components/dashboard/sidebar-nav";
import type { SearchEntry } from "@/components/dashboard/command-palette";
import { can } from "@/server/tenancy";
import { requireRestaurant } from "@/server/auth/current";
import { Link } from "@/i18n/navigation";
import { db } from "@/server/db/client";
import { listNotifications } from "@/server/modules/notifications/service";
import { LiveProvider } from "@/components/realtime/live";
import { NotificationBell } from "@/components/dashboard/notification-bell";
import { OrderAlerts } from "@/components/dashboard/order-alerts";
import { countNewOrders } from "@/server/modules/orders/service";
import { countLowStock } from "@/server/modules/inventory/service";
import { countToDispatch } from "@/server/modules/delivery/service";
import { getSubscriptionNotice } from "@/server/modules/billing/service";
import { sendDueFeedback } from "@/server/modules/feedback/service";
import { checkKpiAlerts } from "@/server/modules/kpi/service";
import { vapidPublicKey } from "@/server/modules/push/service";
import { after } from "next/server";
import { SubscriptionBanner } from "@/components/dashboard/subscription-banner";
import { countOpenRequests } from "@/server/modules/hotel/requests";
import { deskUnread } from "@/server/modules/support/service";
import { StaffSupport } from "@/components/support/launcher";
import { allTabs, groupsFor, type TabGroupPage } from "@/lib/tab-groups";

/** Where each page sits in a hotel's menu, in this order (the rest keeps its own group). */
const HOTEL_LAYOUT: [page: string, group: HotelGroup][] = [
  ["frontdesk", "reception"],
  ["planning", "reception"],
  ["reservation", "reception"],
  ["stays", "reception"],
  ["blocks", "reception"],
  ["guests", "reception"],
  ["rooms", "rooms"],
  ["housekeeping", "rooms"],
  ["laundry", "rooms"],
  ["damages", "rooms"],
  ["minibar", "rooms"],
  ["internet", "rooms"],
  ["tv", "rooms"],
  ["engineering", "rooms"],
  ["requests", "rooms"],
  ["orders", "rooms"],
  ["wellness", "rooms"],
  ["tips", "rooms"],
  ["tables", "rooms"],
  ["forecast", "revenue"],
  ["hotel-reports", "revenue"],
  ["owner", "revenue"],
  ["shield", "revenue"],
  ["chain", "revenue"],
  ["outlets", "restaurant"],
  ["pos", "restaurant"],
  ["waiter", "restaurant"],
  ["kitchen", "restaurant"],
  ["floor", "restaurant"],
  ["reservations", "restaurant"],
  ["menu", "restaurant"],
  ["inventory", "restaurant"],
  ["reports", "restaurant"],
];
type HotelGroup = "reception" | "rooms" | "revenue" | "restaurant";
/** Restaurant-chain tools a hotel has no use for (the group console replaces branches). */
const HOTEL_HIDDEN = ["callcenter", "delivery", "branches", "music"];
/** Groups top to bottom: the front office first, the restaurant after the money. */
const HOTEL_ORDER = ["", "reception", "rooms", "revenue", "finance", "restaurant", "guests", "manage"];
/** On a phone's bottom bar: home, front desk, planning and the rooms' requests. */
const HOTEL_PRIMARY = ["", "frontdesk", "planning", "requests"];

/**
 * A hotel's menu: the front office and the rooms on top, revenue and finance next, what only
 * its restaurant uses in its own group further down.
 */
function arrangeForHotel(
  nav: NavItem[],
  base: string,
  labels: Record<HotelGroup, string>,
  names: { roomService: string; roomsQr: string; reports: string },
) {
  const page = (i: NavItem) => (i.href === base ? "" : i.href.slice(base.length + 1));
  const kept = nav.filter((i) => !HOTEL_HIDDEN.includes(page(i)));
  const slot = new Map(HOTEL_LAYOUT.map(([p, g], i) => [p, { g, i }]));
  for (const item of kept) {
    const p = page(item);
    const at = slot.get(p);
    if (at) Object.assign(item, { groupKey: at.g, group: labels[at.g] });
    if (p === "orders") item.label = names.roomService;
    if (p === "tables") item.label = names.roomsQr;
    // The till's sales report belongs to the restaurant; the hotel's books are the ledger.
    if (p === "reports") item.label = names.reports;
    item.primary = HOTEL_PRIMARY.includes(p);
  }
  const rank = (i: NavItem) => {
    const g = HOTEL_ORDER.indexOf(i.groupKey ?? "");
    return (g < 0 ? HOTEL_ORDER.length : g) * 100 + (slot.get(page(i))?.i ?? 50);
  };
  const sorted = kept
    .map((item, i) => ({ item, i }))
    .sort((a, b) => rank(a.item) - rank(b.item) || a.i - b.i)
    .map((x) => x.item);
  nav.splice(0, nav.length, ...sorted);
}

export default function RestaurantLayout({
  children,
  params,
}: LayoutProps<"/[locale]/dashboard/[restaurantId]">) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <RestaurantShell params={params}>{children}</RestaurantShell>
    </Suspense>
  );
}

async function RestaurantShell({
  children,
  params,
}: {
  children: React.ReactNode;
  params: LayoutProps<"/[locale]/dashboard/[restaurantId]">["params"];
}) {
  const { restaurantId } = await params;
  const ctx = await requireRestaurant(restaurantId);
  const t = await getTranslations();
  // Sub-pages of a page with categories of tabs: in the page's order, each under its category.
  const grouped = (page: TabGroupPage, path: string, tabs: readonly string[], label: (k: string) => string) =>
    groupsFor(page, tabs).flatMap((g) =>
      g.tabs.map((k) => ({
        href: `${path}?tab=${k}`,
        label: label(k),
        group: t(`tabGroups.${page}.${g.key}` as "tabGroups.cashier.desk"),
      })),
    );
  const base = `/dashboard/${ctx.restaurant.id}`;
  const downloads = desktopDownloads();

  const hotel = ctx.restaurant.kind === "hotel";
  const [{ unread }, newOrders, lowStock, undeliveredCount, disabled, notice, openRequests, guestChats] =
    await Promise.all([
      listNotifications(db, ctx, 1),
      countNewOrders(db, ctx),
      countLowStock(db, ctx),
      countToDispatch(db, ctx),
      getDisabledModules(db, ctx),
      can(ctx, "restaurant.manage") ? getSubscriptionNotice(db, ctx.restaurant.id) : null,
      hotel && can(ctx, "orders.view") ? countOpenRequests(db, ctx.restaurant.id) : 0,
      deskUnread(db, ctx.restaurant.id),
    ]);
  // Satisfaction texts that are due go out after this page is sent (no cron needed).
  after(() => sendDueFeedback(db, ctx.restaurant.id).catch(() => 0));
  // Missed targets (kitchen time, rating, takings) become notifications.
  after(() => checkKpiAlerts(db, ctx.restaurant).catch(() => []));
  const off = new Set(disabled);
  const on = (m: ModuleKey) => !off.has(m);
  const g = {
    sales: t("nav.groups.sales"),
    catalog: t("nav.groups.catalog"),
    guests: t("nav.groups.guests"),
    finance: t("nav.groups.finance"),
    manage: t("nav.groups.manage"),
  };
  type Item = NavItem & { show: boolean };
  const nav: NavItem[] = (
    [
      {
        show: true,
        href: base,
        label: t("nav.overview"),
        icon: <LayoutDashboard />,
        exact: true,
        primary: true,
      },
      // Hotels: the front desk (PMS) and the guests' requests from their rooms come first.
      {
        show: hotel && can(ctx, "frontdesk.view"),
        href: `${base}/frontdesk`,
        label: t("nav.frontdesk"),
        icon: <KeyRound />,
        primary: true,
        groupKey: "reception",
        group: "",
      },
      {
        show: hotel && ctx.role !== "staff",
        href: `${base}/chain`,
        label: t("nav.chain"),
        icon: <Building2 />,
        groupKey: "reception",
        group: "",
      },
      {
        show: hotel && can(ctx, "frontdesk.view"),
        href: `${base}/planning`,
        label: t("nav.planning"),
        icon: <CalendarRange />,
        groupKey: "reception",
        group: "",
      },
      // رزرواسیون: the bookings desk and its lists.
      {
        show: hotel && can(ctx, "frontdesk.view"),
        href: `${base}/reservation`,
        label: t("nav.reservation"),
        icon: <BedDouble />,
        groupKey: "reception",
        group: "",
        children: (["list", "rack", "cancelled", "noshow", "guaranteed", "settings"] as const).map((k) => ({
          href: `${base}/reservation?tab=${k}`,
          label: t(`deskReports.reservation.tabs.${k}`),
        })),
      },
      {
        show: hotel && can(ctx, "frontdesk.view"),
        href: `${base}/stays`,
        label: t("nav.stays"),
        icon: <NotebookTabs />,
        groupKey: "reception",
        group: "",
      },
      {
        show: hotel && can(ctx, "frontdesk.view"),
        href: `${base}/blocks`,
        label: t("nav.blocks"),
        icon: <UsersRound />,
        groupKey: "reception",
        group: "",
      },
      {
        show: hotel && can(ctx, "frontdesk.view"),
        href: `${base}/forecast`,
        label: t("nav.forecast"),
        icon: <ChartSpline />,
        groupKey: "reception",
        group: "",
      },
      {
        show: hotel && can(ctx, "folio.post"),
        href: `${base}/tips`,
        label: t("nav.tips"),
        icon: <HandCoins />,
        groupKey: "reception",
        group: "",
      },
      {
        show: hotel && can(ctx, "frontdesk.view"),
        href: `${base}/shield`,
        label: t("nav.shield"),
        icon: <Coins />,
        groupKey: "reception",
        group: "",
      },
      {
        show: hotel && can(ctx, "analytics.view"),
        href: `${base}/owner`,
        label: t("nav.owner"),
        icon: <Eye />,
        groupKey: "reception",
        group: "",
      },
      {
        show: hotel && can(ctx, "analytics.view"),
        href: `${base}/hotel-reports`,
        label: t("nav.hotelReports"),
        icon: <FileBarChart />,
        groupKey: "reception",
        group: "",
        children: grouped("hotelReports", `${base}/hotel-reports`, allTabs("hotelReports"), (k) =>
          t(`hotelReports.tabs.${k}` as "hotelReports.tabs.manager"),
        ),
      },
      {
        show: hotel && can(ctx, "frontdesk.view"),
        href: `${base}/guests`,
        label: t("nav.hotelGuests"),
        icon: <Contact />,
        groupKey: "reception",
        group: "",
      },
      {
        show: hotel && can(ctx, "frontdesk.view"),
        href: `${base}/wellness`,
        label: t("nav.wellness"),
        icon: <Flower2 />,
        groupKey: "reception",
        group: "",
      },
      {
        show: hotel && can(ctx, "orders.view"),
        href: `${base}/requests`,
        label: t("nav.requests"),
        icon: <ConciergeBell />,
        primary: true,
        badge: openRequests,
        groupKey: "reception",
        group: "",
      },
      {
        show: hotel && can(ctx, "tables.view"),
        href: `${base}/rooms`,
        label: t("nav.rooms"),
        icon: <BedDouble />,
        groupKey: "reception",
        group: "",
      },
      {
        show: hotel && can(ctx, "tables.view"),
        href: `${base}/housekeeping`,
        label: t("nav.housekeeping"),
        icon: <SprayCan />,
        groupKey: "reception",
        group: "",
        children: grouped(
          "housekeeping",
          `${base}/housekeeping`,
          can(ctx, "tables.manage")
            ? ["base", "plan", "log", "operations", "rack", "reports", "settings", "mine", "maintenance"]
            : ["plan", "log", "rack", "mine", "maintenance"],
          (k) => t(`housekeeping.tabs.${k}` as "housekeeping.tabs.plan"),
        ),
      },
      {
        show: hotel && can(ctx, "frontdesk.view"),
        href: `${base}/laundry`,
        label: t("nav.laundry"),
        icon: <Shirt />,
        groupKey: "reception",
        group: "",
        children: (["register", "tickets", "base", "cashbox", "reports", "settings"] as const).map((k) => ({
          href: `${base}/laundry?tab=${k}`,
          label: t(`laundry.tabs.${k}`),
        })),
      },
      {
        show: hotel && can(ctx, "frontdesk.view"),
        href: `${base}/damages`,
        label: t("nav.damages"),
        icon: <ShieldAlert />,
        groupKey: "reception",
        group: "",
        children: (["register", "tickets", "base", "cashbox", "reports", "settings"] as const).map((k) => ({
          href: `${base}/damages?tab=${k}`,
          label: t(`damages.tabs.${k}`),
        })),
      },
      {
        show: hotel && can(ctx, "frontdesk.view"),
        href: `${base}/minibar`,
        label: t("nav.minibar"),
        icon: <Wine />,
        groupKey: "reception",
        group: "",
        children: (["register", "base", "reports", "settings"] as const).map((k) => ({
          href: `${base}/minibar?tab=${k}`,
          label: t(`minibarx.tabs.${k}`),
        })),
      },
      {
        show: hotel && can(ctx, "frontdesk.view"),
        href: `${base}/internet`,
        label: t("nav.internet"),
        icon: <Wifi />,
        groupKey: "reception",
        group: "",
        children: (["users", "profiles", "settings"] as const).map((k) => ({
          href: `${base}/internet?tab=${k}`,
          label: t(`internet.tabs.${k}`),
        })),
      },
      {
        show: hotel && can(ctx, "frontdesk.view"),
        href: `${base}/tv`,
        label: t("nav.tv"),
        icon: <Tv />,
        groupKey: "reception",
        group: "",
        children: (["rooms", "activity", "settings"] as const).map((k) => ({
          href: `${base}/tv?tab=${k}`,
          label: t(`tv.tabs.${k}`),
        })),
      },
      {
        show: hotel && can(ctx, "tables.view"),
        href: `${base}/engineering`,
        label: t("nav.engineering"),
        icon: <Wrench />,
        groupKey: "reception",
        group: "",
        children: (["orders", "equipment", "preventive", "reports", "settings"] as const).map((k) => ({
          href: `${base}/engineering?tab=${k}`,
          label: t(`engineering.tabs.${k}`),
        })),
      },
      // Hotels: their restaurants, cafés and bars, each with its tables, menu and till.
      {
        show: hotel && can(ctx, "tables.view"),
        href: `${base}/outlets`,
        label: t("nav.outlets"),
        icon: <Store />,
        groupKey: "reception",
        group: "",
      },
      // Sales & service: everything that happens during a shift.
      {
        show: on("pos") && can(ctx, "orders.create"),
        href: `${base}/pos`,
        label: t("nav.pos"),
        icon: <Calculator />,
        primary: true,
        groupKey: "sales",
        group: g.sales,
      },
      {
        show: on("floor") && can(ctx, "orders.create") && can(ctx, "tables.view"),
        href: `${base}/waiter`,
        label: t("nav.waiter"),
        icon: <NotebookPen />,
        primary: true,
        groupKey: "sales",
        group: g.sales,
      },
      {
        show: can(ctx, "orders.view"),
        href: `${base}/orders`,
        label: t("nav.orders"),
        icon: <ReceiptText />,
        primary: true,
        badge: newOrders,
        groupKey: "sales",
        group: g.sales,
      },
      {
        show: on("kitchen") && can(ctx, "orders.view"),
        href: `${base}/kitchen`,
        label: t("nav.kitchen"),
        icon: <ChefHat />,
        primary: true,
        badge: newOrders,
        groupKey: "sales",
        group: g.sales,
      },
      {
        show: on("floor") && can(ctx, "tables.view"),
        href: `${base}/floor`,
        label: t("nav.floor"),
        icon: <LayoutGrid />,
        groupKey: "sales",
        group: g.sales,
      },
      {
        show: on("branches") && can(ctx, "orders.create") && can(ctx, "customers.view"),
        href: `${base}/callcenter`,
        label: t("nav.callcenter"),
        icon: <Headset />,
        groupKey: "sales",
        group: g.sales,
      },
      {
        show: on("delivery") && can(ctx, "orders.view"),
        href: `${base}/delivery`,
        label: t("nav.delivery"),
        icon: <Bike />,
        badge: undeliveredCount,
        groupKey: "sales",
        group: g.sales,
      },
      {
        show: on("reservations") && can(ctx, "orders.view"),
        href: `${base}/reservations`,
        label: t("nav.reservations"),
        icon: <CalendarClock />,
        groupKey: "sales",
        group: g.sales,
      },
      // Menu & stock: what the restaurant sells and where it is served.
      {
        show: can(ctx, "menu.view"),
        href: `${base}/menu`,
        label: t("nav.menu"),
        icon: <UtensilsCrossed />,
        primary: true,
        groupKey: "catalog",
        group: g.catalog,
      },
      {
        show: on("inventory") && can(ctx, "inventory.view"),
        href: `${base}/inventory`,
        label: t("nav.inventory"),
        icon: <Boxes />,
        badge: lowStock,
        groupKey: "catalog",
        group: g.catalog,
      },
      {
        show: can(ctx, "tables.view"),
        href: `${base}/tables`,
        label: ctx.restaurant.kind === "hotel" ? t("nav.tablesHotel") : t("nav.tables"),
        icon: <QrCode />,
        groupKey: "catalog",
        group: g.catalog,
      },
      // Guests & experience.
      {
        show: on("customers") && can(ctx, "customers.view"),
        href: `${base}/customers`,
        label: t("nav.customers"),
        icon: <HeartHandshake />,
        groupKey: "guests",
        group: g.guests,
      },
      {
        show: on("customers") && can(ctx, "customers.view"),
        href: `${base}/feedback`,
        label: t("nav.feedback"),
        icon: <Star />,
        groupKey: "guests",
        group: g.guests,
      },
      {
        show: on("music") && can(ctx, "restaurant.view"),
        href: `${base}/music`,
        label: t("nav.music"),
        icon: <Music />,
        groupKey: "guests",
        group: g.guests,
      },
      // Finance. صندوق: the front desk cashier comes first for a hotel.
      {
        show: hotel && can(ctx, "folio.post"),
        href: `${base}/cashier`,
        label: t("nav.cashier"),
        icon: <Landmark />,
        groupKey: "finance",
        group: g.finance,
        children: grouped("cashier", `${base}/cashier`, allTabs("cashier"), (k) =>
          t(`deskReports.cashier.tabs.${k}` as "deskReports.cashier.tabs.handover"),
        ),
      },
      {
        show: can(ctx, "accounting.manage"),
        href: `${base}/ledger`,
        label: t("nav.ledger"),
        icon: <BookOpenCheck />,
        groupKey: "finance",
        group: g.finance,
      },
      {
        show: can(ctx, "accounting.manage"),
        href: `${base}/reports`,
        label: t("nav.reports"),
        icon: <ChartColumn />,
        groupKey: "finance",
        group: g.finance,
      },
      {
        show: can(ctx, "payments.view"),
        href: `${base}/payments`,
        label: t("nav.payments"),
        icon: <Wallet />,
        groupKey: "finance",
        group: g.finance,
      },
      {
        show: on("invoices") && can(ctx, "invoices.view"),
        href: `${base}/invoices`,
        label: t("nav.invoices"),
        icon: <FileText />,
        groupKey: "finance",
        group: g.finance,
      },
      // Management.
      {
        show: hotel && can(ctx, "rates.manage"),
        href: `${base}/hotel`,
        label: t("nav.hotelSetup"),
        icon: <Hotel />,
        groupKey: "manage",
        group: g.manage,
      },
      {
        show: on("branches") && ctx.role !== "staff",
        href: `${base}/branches`,
        label: t("nav.branches"),
        icon: <Network />,
        groupKey: "manage",
        group: g.manage,
      },
      {
        show: can(ctx, "members.manage"),
        href: `${base}/team`,
        label: t("nav.team"),
        icon: <Users />,
        groupKey: "manage",
        group: g.manage,
      },
      {
        show: can(ctx, "restaurant.manage"),
        href: `${base}/billing`,
        label: t("nav.billing"),
        icon: <CreditCard />,
        groupKey: "manage",
        group: g.manage,
      },
      {
        show: can(ctx, "restaurant.view"),
        href: `${base}/support`,
        label: t("nav.support"),
        icon: <Headset />,
        badge: guestChats,
        groupKey: "manage",
        group: g.manage,
      },
      {
        show: can(ctx, "restaurant.view"),
        href: `${base}/settings`,
        label: t("nav.settings"),
        icon: <Settings />,
        groupKey: "manage",
        group: g.manage,
      },
      // Its own category, always unfolded at the foot of the menu: download the PC software.
      {
        show: can(ctx, "restaurant.view"),
        href: `${base}/desktop`,
        label: t("nav.desktop"),
        icon: <Laptop />,
        groupKey: "download",
      },
    ] satisfies Item[]
  )
    .filter((i) => i.show)
    .map(({ show: _show, ...i }) => i);
  if (hotel)
    arrangeForHotel(
      nav,
      base,
      {
        reception: t("nav.groups.frontOffice"),
        rooms: t("nav.groups.roomsServices"),
        revenue: t("nav.groups.revenue"),
        restaurant: t("nav.groups.hotelRestaurant"),
      },
      {
        roomService: t("nav.roomService"),
        roomsQr: t("nav.roomsQr"),
        reports: t("nav.restaurantReports"),
      },
    );

  // Go-anywhere search also reaches the tabs inside pages and the settings sections.
  const visible = new Set(nav.map((n) => n.href));
  const sub = (page: string, ns: string, tabs: readonly string[], key = "tab") =>
    visible.has(`${base}/${page}`)
      ? tabs.map((k) => ({
          href: `${base}/${page}?${key}=${k}`,
          label: t(`${ns}.tabs.${k}`),
          hint: t(`nav.${page}`),
        }))
      : [];
  const search: SearchEntry[] = [
    ...sub("reports", "reports", ["sales", "products", "expenses", "security"]),
    ...sub("inventory", "inventory", ["purchases", "recipes", "suppliers", "movements"]),
    ...sub("customers", "customers", ["coupons", "campaigns", "loyalty"]),
    ...sub("delivery", "delivery", ["settlement", "settings"]),
    ...sub("reservations", "reservations", ["queue", "settings"]),
    ...(hotel
      ? nav
          .filter((n) => n.children?.length)
          .flatMap((n) => n.children!.map((c) => ({ href: c.href, label: c.label, hint: n.label })))
      : []),
    ...(visible.has(`${base}/settings`)
      ? (["profile", "service", "payments", "taxes", "legal", "modules", "printers", "listing"] as const).map(
          (k) => ({
            href: `${base}/settings#${k}`,
            label: t(`settings.${k}`),
            hint: t("nav.settings"),
          }),
        )
      : []),
  ];

  return (
    <LiveProvider url={`/api/v1/realtime/restaurant/${ctx.restaurant.id}`}>
      <AppShell
        title={ctx.restaurant.name}
        subtitle={t(`roles.${ctx.role}`)}
        avatar={logoUrl(ctx.restaurant.logoKey)}
        brand={ctx.restaurant.brandColor}
        kind={ctx.restaurant.kind}
        nav={nav}
        search={search}
        staysOf={hotel && can(ctx, "frontdesk.view") ? ctx.restaurant.id : undefined}
        user={ctx.user}
        headerExtra={
          <>
            {/* Super admins reach the platform admin from every page, not only the sidebar's end. */}
            {ctx.user.isSuperAdmin ? (
              <Link
                href="/admin"
                title={t("nav.admin")}
                aria-label={t("nav.admin")}
                className={cn(TOOL_BUTTON, "max-lg:hidden")}
              >
                <Shield className="size-4" aria-hidden="true" />
              </Link>
            ) : null}
            <StaffSupport restaurantId={ctx.restaurant.id} className={TOOL_BUTTON} />
            <OrderAlerts
              restaurantId={ctx.restaurant.id}
              newOrders={newOrders}
              kitchen={ctx.job === "kitchen" || ctx.job === "bar"}
              sections={sectionFilterOf(ctx)}
            />
            <NotificationBell
              restaurantId={ctx.restaurant.id}
              timeZone={ctx.restaurant.timezone}
              initialUnread={unread}
              pushKey={vapidPublicKey()}
            />
          </>
        }
        footer={
          <div className="space-y-1">
            {downloads.windows || downloads.mac ? (
              <div className="mb-3 rounded-xl border border-[rgb(201_169_106/0.35)] bg-[linear-gradient(160deg,rgb(40_60_110/0.55),rgb(15_26_49/0.4))] p-3">
                <p className="flex items-center gap-2 text-sm font-semibold">
                  <Download className="size-4 text-[#e9cf95]" aria-hidden="true" />
                  {t("nav.desktopGet")}
                </p>
                <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                  {(["windows", "mac"] as const).map((p) =>
                    downloads[p] ? (
                      <a
                        key={p}
                        href={downloads[p]}
                        download
                        className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[linear-gradient(180deg,#f3dca5,#c9a96a)] text-[13px] font-bold text-[#1c1609] hover:brightness-105"
                      >
                        {p === "mac" ? (
                          <Apple className="size-3.5" aria-hidden="true" />
                        ) : (
                          <Monitor className="size-3.5" aria-hidden="true" />
                        )}
                        {t(p === "mac" ? "nav.desktopMac" : "nav.desktopWindows")}
                      </a>
                    ) : null,
                  )}
                </div>
              </div>
            ) : null}
            <Link
              href="/dashboard"
              className="flex h-10 items-center gap-3 rounded-lg px-3 text-sm text-fg-muted hover:bg-surface-2 hover:text-fg"
            >
              <LayoutGrid className="size-4" aria-hidden="true" />
              {t("nav.switchRestaurant")}
            </Link>
            {ctx.user.isSuperAdmin ? (
              <Link
                href="/admin"
                className="flex h-10 items-center gap-3 rounded-lg px-3 text-sm text-fg-muted hover:bg-surface-2 hover:text-fg"
              >
                <Shield className="size-4" aria-hidden="true" />
                {t("nav.admin")}
              </Link>
            ) : null}
          </div>
        }
      >
        {notice ? <SubscriptionBanner restaurantId={ctx.restaurant.id} notice={notice} /> : null}
        {children}
        {hotel ? <CheckInHost /> : null}
      </AppShell>
    </LiveProvider>
  );
}
