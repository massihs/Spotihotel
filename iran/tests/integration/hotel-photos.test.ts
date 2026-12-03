import sharp from "sharp";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { db } from "@/server/db/client";
import { hotelPhotos, restaurants } from "@/server/db/schema";
import { createRoomType, deleteRoomType } from "@/server/modules/pms/setup";
import {
  addHotelPhoto,
  deleteHotelPhoto,
  listHotelPhotos,
  MAX_ROOM_PHOTOS,
  setCoverPhoto,
} from "@/server/modules/pms/photos";
import { storage, PUBLIC_KEY_RE } from "@/server/infra/storage";
import { addMember, createOwnerWithRestaurant, createUser, contextFor } from "../helpers/factories";

const jpeg = (color: string) =>
  sharp({ create: { width: 800, height: 600, channels: 3, background: color } })
    .jpeg()
    .toBuffer();

async function hotel() {
  const { ctx } = await createOwnerWithRestaurant("Photo Hotel", { plan: "enterprise" });
  await db.update(restaurants).set({ kind: "hotel" }).where(eq(restaurants.id, ctx.restaurant.id));
  const h = { ...ctx, restaurant: { ...ctx.restaurant, kind: "hotel" as const } };
  const type = await createRoomType(db, h, {
    code: "DBL",
    name: "Double",
    baseOccupancy: 2,
    maxOccupancy: 2,
    baseRateCents: 10_000,
  });
  return { h, type };
}

describe("booking-page photos", () => {
  it("stores re-encoded public variants, orders them and changes the cover", async () => {
    const { h, type } = await hotel();
    const a = await addHotelPhoto(db, h, null, await jpeg("#336699"));
    const b = await addHotelPhoto(db, h, null, await jpeg("#993366"));
    await addHotelPhoto(db, h, type.id, await jpeg("#669933"));
    const key = a.lg.replace(/^.*\/files\//, "");
    expect(PUBLIC_KEY_RE.test(key)).toBe(true);
    expect(await storage().get(key)).not.toBeNull();

    let photos = await listHotelPhotos(db, h.restaurant.id);
    expect(photos.gallery.map((p) => p.id)).toEqual([a.id, b.id]);
    expect(photos.byType[type.id]).toHaveLength(1);

    await setCoverPhoto(db, h, b.id);
    photos = await listHotelPhotos(db, h.restaurant.id);
    expect(photos.gallery.map((p) => p.id)).toEqual([b.id, a.id]);

    await deleteHotelPhoto(db, h, b.id);
    photos = await listHotelPhotos(db, h.restaurant.id);
    expect(photos.gallery.map((p) => p.id)).toEqual([a.id]);
  });

  it("rejects non-images and caps each set", async () => {
    const { h, type } = await hotel();
    await expect(addHotelPhoto(db, h, type.id, Buffer.from("<svg/>"))).rejects.toThrow();
    for (let i = 0; i < MAX_ROOM_PHOTOS; i++) await addHotelPhoto(db, h, type.id, await jpeg("#123456"));
    await expect(addHotelPhoto(db, h, type.id, await jpeg("#654321"))).rejects.toThrow("too_many_photos");
  });

  it("keeps staff without rates.manage out, and other hotels' room types out", async () => {
    const { h } = await hotel();
    const other = await hotel();
    await expect(addHotelPhoto(db, h, other.type.id, await jpeg("#000000"))).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    const { user, sessionUser } = await createUser();
    await addMember(h.restaurant.id, user.id, "staff");
    const staff = await contextFor(sessionUser, h.restaurant.id);
    await expect(addHotelPhoto(db, staff, null, await jpeg("#000000"))).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("drops a room type's photos with the type", async () => {
    const { h, type } = await hotel();
    await addHotelPhoto(db, h, type.id, await jpeg("#abcdef"));
    await deleteRoomType(db, h, type.id);
    expect(await db.select().from(hotelPhotos).where(eq(hotelPhotos.roomTypeId, type.id))).toHaveLength(0);
  });
});
