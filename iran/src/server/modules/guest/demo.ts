import { and, eq, inArray, isNull, lt, sql } from "drizzle-orm";
import type { Database } from "@/server/db/client";
import { diningTables, restaurants, stays } from "@/server/db/schema";
import { localDay } from "@/lib/period";
import { addDays } from "@/server/modules/pms/calc";

/** The restaurant behind /demo when there is no demo hotel (seeded with SEED_PUBLIC_DEMO=true). */
export const demoSlug = () => process.env.DEMO_RESTAURANT_SLUG || "restaurant-demo";

/** Hotels whose rooms /demo opens, in order: the configured one, the test hotel, the demo hotel. */
const demoHotelSlugs = () =>
  [process.env.DEMO_HOTEL_SLUG, "parsian-test", "hotel-demo"].filter((s): s is string => Boolean(s));

/**
 * Where /demo seats a visitor, as if they had scanned a QR code:
 * 1. a room of a demo hotel with a guest staying in it (the full guest experience: room service,
 *    minibar, spa, bill), its stay kept running so the demo never shows a finished stay;
 * 2. else a free table of the demo restaurant;
 * null when neither exists.
 */
export async function pickDemoTable(db: Database): Promise<string | null> {
  for (const slug of demoHotelSlugs()) {
    const [hotel] = await db
      .select({ id: restaurants.id, timezone: restaurants.timezone })
      .from(restaurants)
      .where(
        and(eq(restaurants.slug, slug), eq(restaurants.status, "active"), isNull(restaurants.deletedAt)),
      );
    if (!hotel) continue;
    const occupied = await db
      .select({ qrToken: diningTables.qrToken, stayId: stays.id })
      .from(stays)
      .innerJoin(diningTables, eq(diningTables.id, stays.roomId))
      .where(
        and(
          eq(stays.restaurantId, hotel.id),
          eq(stays.status, "in_house"),
          isNull(diningTables.deletedAt),
          eq(diningTables.qrEnabled, true),
        ),
      )
      .limit(50);
    if (!occupied.length) continue;
    const pick = occupied[Math.floor(Math.random() * occupied.length)]!;
    // A demo guest never reaches check-out: the stay ends two days from now at the earliest.
    const soon = addDays(localDay(new Date(), hotel.timezone), 2);
    await db
      .update(stays)
      .set({ departure: soon })
      .where(and(inArray(stays.id, [pick.stayId]), lt(stays.departure, soon)));
    return pick.qrToken;
  }

  const rows = await db
    .select({
      qrToken: diningTables.qrToken,
      busy: sql<boolean>`exists (select 1 from table_sessions s where s.table_id = ${diningTables.id} and s.status = 'open')`,
    })
    .from(diningTables)
    .innerJoin(restaurants, eq(restaurants.id, diningTables.restaurantId))
    .where(
      and(
        eq(restaurants.slug, demoSlug()),
        eq(restaurants.status, "active"),
        isNull(diningTables.deletedAt),
        eq(diningTables.qrEnabled, true),
      ),
    );
  if (rows.length === 0) return null;
  const free = rows.filter((r) => !r.busy);
  const pool = free.length ? free : rows;
  return pool[Math.floor(Math.random() * pool.length)]!.qrToken;
}
