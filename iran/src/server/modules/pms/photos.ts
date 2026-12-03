import { and, asc, count, eq, inArray, isNull } from "drizzle-orm";
import type { Database, DbOrTx } from "@/server/db/client";
import { hotelPhotos, roomTypes } from "@/server/db/schema";
import { recordAudit } from "@/server/audit";
import { AppError, notFound } from "@/server/errors";
import { assertCan, type RestaurantContext } from "@/server/tenancy";
import { isUuid, randomToken } from "@/lib/ids";
import { processImage, type ImageVariant } from "@/server/infra/images";
import { newAssetBase, storage, variantKey } from "@/server/infra/storage";

/** Hotel and room photos of the booking page: wide enough for a full-width hero on a laptop. */
export const HOTEL_PHOTO_VARIANTS: ImageVariant[] = [
  { suffix: "sm", width: 480, format: "webp" },
  { suffix: "md", width: 960, format: "webp" },
  { suffix: "lg", width: 1920, format: "webp" },
];
export const MAX_GALLERY_PHOTOS = 16;
export const MAX_ROOM_PHOTOS = 8;

export type PhotoView = {
  id: string;
  roomTypeId: string | null;
  width: number;
  height: number;
  placeholder: string | null;
  sm: string;
  md: string;
  lg: string;
};

const keysOf = (base: string) => HOTEL_PHOTO_VARIANTS.map((v) => variantKey(base, v.suffix, "image/webp"));

function view(r: typeof hotelPhotos.$inferSelect): PhotoView {
  const s = storage();
  const url = (suffix: string) => s.publicUrl(variantKey(r.storageKey, suffix, "image/webp"));
  return {
    id: r.id,
    roomTypeId: r.roomTypeId,
    width: r.width,
    height: r.height,
    placeholder: r.placeholder,
    sm: url("sm"),
    md: url("md"),
    lg: url("lg"),
  };
}

/** Every photo of a hotel, gallery first then by room type, each list in its own order. */
export async function listHotelPhotos(db: DbOrTx, restaurantId: string) {
  const rows = await db
    .select()
    .from(hotelPhotos)
    .where(eq(hotelPhotos.restaurantId, restaurantId))
    .orderBy(asc(hotelPhotos.sortOrder), asc(hotelPhotos.createdAt));
  const gallery: PhotoView[] = [];
  const byType: Record<string, PhotoView[]> = {};
  for (const r of rows) {
    if (r.roomTypeId) (byType[r.roomTypeId] ??= []).push(view(r));
    else gallery.push(view(r));
  }
  return { gallery, byType };
}

const owner = (restaurantId: string, roomTypeId: string | null) =>
  and(
    eq(hotelPhotos.restaurantId, restaurantId),
    roomTypeId ? eq(hotelPhotos.roomTypeId, roomTypeId) : isNull(hotelPhotos.roomTypeId),
  );

async function assertRoomType(db: DbOrTx, ctx: RestaurantContext, roomTypeId: string | null) {
  if (!roomTypeId) return;
  if (!isUuid(roomTypeId)) throw notFound();
  const [rt] = await db
    .select({ id: roomTypes.id })
    .from(roomTypes)
    .where(
      and(
        eq(roomTypes.id, roomTypeId),
        eq(roomTypes.restaurantId, ctx.restaurant.id),
        isNull(roomTypes.deletedAt),
      ),
    );
  if (!rt) throw notFound();
}

/** Validates and re-encodes an upload (never trusted as is), stores its variants, appends it. */
export async function addHotelPhoto(
  db: Database,
  ctx: RestaurantContext,
  roomTypeId: string | null,
  file: Buffer,
) {
  assertCan(ctx, "rates.manage");
  await assertRoomType(db, ctx, roomTypeId);
  const max = roomTypeId ? MAX_ROOM_PHOTOS : MAX_GALLERY_PHOTOS;
  const [c] = await db.select({ n: count() }).from(hotelPhotos).where(owner(ctx.restaurant.id, roomTypeId));
  if ((c?.n ?? 0) >= max) throw new AppError("CONFLICT", "too_many_photos", { max });

  // Heavy work outside the transaction.
  const image = await processImage(file, HOTEL_PHOTO_VARIANTS);
  const base = newAssetBase(ctx.restaurant.id, "hotel-photo", randomToken(16));
  await Promise.all(
    image.variants.map((v) =>
      storage().put(variantKey(base, v.suffix, v.contentType), v.body, v.contentType),
    ),
  );
  try {
    return await db.transaction(async (tx) => {
      const [n] = await tx
        .select({ n: count() })
        .from(hotelPhotos)
        .where(owner(ctx.restaurant.id, roomTypeId));
      if ((n?.n ?? 0) >= max) throw new AppError("CONFLICT", "too_many_photos", { max });
      const [row] = await tx
        .insert(hotelPhotos)
        .values({
          restaurantId: ctx.restaurant.id,
          roomTypeId,
          storageKey: base,
          width: image.width,
          height: image.height,
          placeholder: image.placeholder,
          sortOrder: n?.n ?? 0,
        })
        .returning();
      await recordAudit(tx, {
        action: "hotel.photo_added",
        actorUserId: ctx.user.id,
        restaurantId: ctx.restaurant.id,
        entityType: roomTypeId ? "room_type" : "restaurant",
        entityId: roomTypeId ?? ctx.restaurant.id,
      });
      return view(row!);
    });
  } catch (e) {
    await storage()
      .delete(keysOf(base))
      .catch(() => {});
    throw e;
  }
}

async function loadPhoto(db: DbOrTx, ctx: RestaurantContext, id: string) {
  if (!isUuid(id)) throw notFound();
  const [p] = await db
    .select()
    .from(hotelPhotos)
    .where(and(eq(hotelPhotos.id, id), eq(hotelPhotos.restaurantId, ctx.restaurant.id)));
  if (!p) throw notFound();
  return p;
}

async function renumber(tx: DbOrTx, ids: string[]) {
  for (const [i, id] of ids.entries())
    await tx.update(hotelPhotos).set({ sortOrder: i }).where(eq(hotelPhotos.id, id));
}

export async function deleteHotelPhoto(db: Database, ctx: RestaurantContext, id: string) {
  assertCan(ctx, "rates.manage");
  const photo = await db.transaction(async (tx) => {
    const p = await loadPhoto(tx, ctx, id);
    await tx.delete(hotelPhotos).where(eq(hotelPhotos.id, p.id));
    const rest = await tx
      .select({ id: hotelPhotos.id })
      .from(hotelPhotos)
      .where(owner(ctx.restaurant.id, p.roomTypeId))
      .orderBy(asc(hotelPhotos.sortOrder));
    await renumber(
      tx,
      rest.map((r) => r.id),
    );
    return p;
  });
  await storage()
    .delete(keysOf(photo.storageKey))
    .catch((e) => console.error("[storage] failed to delete hotel photo", e));
}

/** Moves a photo first: the cover of the hotel page or of its room type. */
export async function setCoverPhoto(db: Database, ctx: RestaurantContext, id: string) {
  assertCan(ctx, "rates.manage");
  await db.transaction(async (tx) => {
    const p = await loadPhoto(tx, ctx, id);
    const all = await tx
      .select({ id: hotelPhotos.id })
      .from(hotelPhotos)
      .where(owner(ctx.restaurant.id, p.roomTypeId))
      .orderBy(asc(hotelPhotos.sortOrder));
    await renumber(tx, [p.id, ...all.map((a) => a.id).filter((x) => x !== p.id)]);
  });
}

/** When a room type is deleted (soft), its photos go too. */
export async function deleteRoomTypePhotos(db: Database, restaurantId: string, roomTypeIds: string[]) {
  if (!roomTypeIds.length) return;
  const rows = await db
    .delete(hotelPhotos)
    .where(and(eq(hotelPhotos.restaurantId, restaurantId), inArray(hotelPhotos.roomTypeId, roomTypeIds)))
    .returning({ key: hotelPhotos.storageKey });
  await storage()
    .delete(rows.flatMap((r) => keysOf(r.key)))
    .catch(() => {});
}
