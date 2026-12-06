"use client";

import {
  BedDouble,
  Bike,
  BookOpenCheck,
  Boxes,
  Building2,
  Calculator,
  CalendarClock,
  CalendarRange,
  ChartColumn,
  ChartSpline,
  ChefHat,
  Coins,
  ConciergeBell,
  Contact,
  CreditCard,
  Eye,
  FileBarChart,
  FileText,
  Flower2,
  HandCoins,
  Headset,
  HeartHandshake,
  Hotel,
  KeyRound,
  Landmark,
  LayoutDashboard,
  Laptop,
  LayoutGrid,
  Music,
  Network,
  NotebookPen,
  NotebookTabs,
  QrCode,
  ReceiptText,
  Settings,
  Shirt,
  ShieldAlert,
  SprayCan,
  Star,
  Store,
  Tv,
  Users,
  UsersRound,
  UtensilsCrossed,
  Wallet,
  Wifi,
  Wine,
  Wrench,
  type LucideIcon,
} from "@/components/icons";
import { usePathname } from "next/navigation";

/** The icon of each part of the panel, the same as in the sidebar. */
const ICON_OF: Record<string, LucideIcon> = {
  "": LayoutDashboard,
  frontdesk: KeyRound,
  chain: Building2,
  planning: CalendarRange,
  reservation: BedDouble,
  stays: NotebookTabs,
  blocks: UsersRound,
  forecast: ChartSpline,
  tips: HandCoins,
  support: Headset,
  desktop: Laptop,
  shield: Coins,
  owner: Eye,
  "hotel-reports": FileBarChart,
  guests: Contact,
  wellness: Flower2,
  requests: ConciergeBell,
  rooms: BedDouble,
  housekeeping: SprayCan,
  laundry: Shirt,
  damages: ShieldAlert,
  minibar: Wine,
  internet: Wifi,
  tv: Tv,
  engineering: Wrench,
  outlets: Store,
  pos: Calculator,
  waiter: NotebookPen,
  orders: ReceiptText,
  kitchen: ChefHat,
  floor: LayoutGrid,
  callcenter: Headset,
  delivery: Bike,
  reservations: CalendarClock,
  menu: UtensilsCrossed,
  inventory: Boxes,
  tables: QrCode,
  customers: HeartHandshake,
  feedback: Star,
  music: Music,
  cashier: Landmark,
  ledger: BookOpenCheck,
  reports: ChartColumn,
  payments: Wallet,
  invoices: FileText,
  hotel: Hotel,
  branches: Network,
  team: Users,
  billing: CreditCard,
  settings: Settings,
};

/**
 * The current page's section icon in a khatam medallion (the eight-point star of two squares,
 * lightly glazed, a brass outline) — nothing outside the hotel panel.
 */
export function PageIcon() {
  const parts = usePathname().split("/").filter(Boolean);
  const i = parts.indexOf("dashboard");
  if (i < 0) return null;
  const Icon = ICON_OF[parts[i + 2] ?? ""];
  if (!Icon) return null;
  return (
    <span
      className="relative grid size-12 shrink-0 place-items-center text-[var(--shade,var(--accent))] sm:size-14"
      aria-hidden="true"
    >
      <svg viewBox="0 0 48 48" className="absolute inset-0 size-full" fill="none">
        <path
          d="M10 10h28v28H10z"
          fill="color-mix(in oklch, currentColor 10%, transparent)"
          stroke="var(--brass)"
          strokeWidth="1.25"
        />
        <path
          d="M24 4.2 43.8 24 24 43.8 4.2 24z"
          fill="color-mix(in oklch, currentColor 10%, transparent)"
          stroke="var(--brass)"
          strokeWidth="1.25"
        />
      </svg>
      <Icon className="relative size-5 sm:size-[22px]" />
    </span>
  );
}
