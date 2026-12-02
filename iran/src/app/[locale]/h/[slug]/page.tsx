import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getTranslations } from "next-intl/server";
import { db } from "@/server/db/client";
import { onlineHotel } from "@/server/modules/pms/online";
import { getPmsSettings } from "@/server/modules/pms/setup";
import { logoUrl } from "@/server/modules/restaurants/settings";
import { OnlineBooking } from "@/components/pms/online-booking";

type Props = PageProps<"/[locale]/h/[slug]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const [t, hotel] = await Promise.all([getTranslations("onlineBooking"), onlineHotel(db, slug)]);
  if (!hotel) return { title: t("metaTitle") };
  // Shared on messengers and found on search engines under the hotel's own name.
  const title = t("metaTitleHotel", { name: hotel.name });
  const description = t("metaDescription", { name: hotel.name, city: hotel.city ?? "" }).trim();
  const logo = logoUrl(hotel.logoKey, "512");
  return {
    title,
    description,
    alternates: { canonical: `/h/${hotel.slug}` },
    openGraph: { title, description, type: "website", ...(logo ? { images: [{ url: logo }] } : {}) },
  };
}

export default function HotelBookingPage({ params }: Props) {
  return (
    <Suspense fallback={<div className="min-h-dvh animate-pulse bg-surface-2" />}>
      <HotelBooking params={params} />
    </Suspense>
  );
}

/** The hotel's own booking engine: guests book a room directly, without a platform. */
async function HotelBooking({ params }: Pick<Props, "params">) {
  await connection();
  const { slug } = await params;
  const hotel = await onlineHotel(db, slug);
  if (!hotel) notFound();
  const { businessDate } = await getPmsSettings(db, hotel.id, hotel.timezone);
  return (
    <div data-brand={hotel.brandColor} data-kind="hotel">
      <OnlineBooking
        slug={hotel.slug}
        hotel={{ name: hotel.name, city: hotel.city, address: hotel.addressLine1, phone: hotel.phone }}
        currency={hotel.currency}
        today={businessDate}
      />
    </div>
  );
}
