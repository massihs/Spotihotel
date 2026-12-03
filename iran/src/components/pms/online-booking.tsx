"use client";

import {
  BedDouble,
  CalendarCheck,
  Check,
  ChevronLeft,
  Clock,
  Coffee,
  Images,
  LoaderCircle,
  MapPin,
  Minus,
  Phone,
  Plus,
  ShieldCheck,
  Users,
} from "@/components/icons";
import { useTranslations } from "next-intl";
import { useEffect, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { LanguageSwitcher } from "@/components/language-switcher";
import { DateInput } from "@/components/ui/date-input";
import { useMoney } from "@/components/ui/use-money";
import { cn } from "@/lib/cn";
import { normalizeDigits } from "@/lib/money";
import { isIranNationalCode } from "@/lib/iran-id";
import { hotelBookAction, hotelOffersAction } from "@/app/[locale]/h/actions";
import { FormError, Label, inputCls, useDay } from "./kit";
import { Empty } from "@/components/ui/empty";
import { PhotoLightbox, type Photo } from "./photo-lightbox";

type HotelInfo = {
  name: string;
  city: string | null;
  address: string | null;
  phone: string | null;
  tagline: string | null;
  checkIn: string;
  checkOut: string;
  lat: number | null;
  lng: number | null;
};
type Viewer = { photos: Photo[]; index: number; title: string };

type Offer = {
  ratePlanId: string | null;
  name: string | null;
  mealPlan: string;
  refundable: boolean;
  cancelHours: number;
  totalCents: number;
  perNightCents: number;
  discountCents: number;
};
type RoomType = {
  id: string;
  name: string;
  description: string | null;
  maxOccupancy: number;
  amenities: string[];
  left: number;
  fits: boolean;
  closed: boolean;
  minStay: number;
  restricted: boolean;
  offers: Offer[];
  fromCents: number | null;
};
type Results = {
  arrival: string;
  departure: string;
  nights: number;
  types: RoomType[];
  promo: { code: string; valid: boolean } | null;
};
type Booked = {
  number: number;
  arrival: string;
  departure: string;
  totalCents: number;
  planName: string | null;
  refundable: boolean;
  cancelHours: number;
  precheckin: string;
};

const add = (d: string, n: number) => {
  const x = new Date(`${d}T12:00:00Z`);
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
};
const diff = (a: string, b: string) =>
  Math.round((new Date(`${b}T12:00:00Z`).getTime() - new Date(`${a}T12:00:00Z`).getTime()) / 86_400_000);

/** The hotel's own booking page: dates and guests, rooms and prices, details, done. */
export function OnlineBooking({
  slug,
  hotel,
  currency,
  today,
  photos,
}: {
  slug: string;
  hotel: HotelInfo;
  currency: string;
  today: string;
  photos: { gallery: Photo[]; byType: Record<string, Photo[]> };
}) {
  const t = useTranslations("onlineBooking");
  const [viewer, setViewer] = useState<Viewer | null>(null);
  const lightbox = viewer ? (
    <PhotoLightbox
      photos={viewer.photos}
      start={viewer.index}
      title={viewer.title}
      onClose={() => setViewer(null)}
    />
  ) : null;
  const tMeal = useTranslations("pms.meal");
  const tErr = useTranslations("errorCodes");
  const money = useMoney(currency);
  const day = useDay();

  const [arrival, setArrival] = useState(today);
  const [nights, setNights] = useState(1);
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const [promo, setPromo] = useState("");
  const departure = add(arrival, nights);

  const [results, setResults] = useState<Results | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searching, startSearch] = useTransition();
  useEffect(() => {
    const id = setTimeout(
      () =>
        startSearch(async () => {
          const res = await hotelOffersAction(slug, {
            arrival,
            departure,
            adults,
            children,
            promoCode: promo.trim() || undefined,
          });
          if (!res) return;
          if (!res.ok) {
            setSearchError(res.error);
            return;
          }
          setSearchError(null);
          setResults(res.data as Results);
        }),
      200,
    );
    return () => clearTimeout(id);
  }, [slug, arrival, departure, adults, children, promo]);

  const [picked, setPicked] = useState<{ type: RoomType; offer: Offer } | null>(null);
  const [booked, setBooked] = useState<Booked | null>(null);
  // Prices change with the dates: a choice made for other dates is dropped.
  const fresh = picked && results && results.arrival === arrival && results.departure === departure;

  if (booked)
    return (
      <Shell hotel={hotel} t={t} gallery={[]} onOpen={() => {}}>
        <section className="animate-pop-in mx-auto max-w-2xl rounded-3xl border border-border bg-surface p-6 text-center shadow-[var(--shadow-soft)] sm:p-8">
          <span className="mx-auto grid size-14 place-items-center rounded-full bg-success text-white">
            <Check className="size-7" aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-2xl font-bold">{t("doneTitle")}</h2>
          <p className="mt-1 text-fg-muted">{t("doneNumber", { number: booked.number })}</p>
          <dl className="mx-auto mt-6 max-w-sm space-y-2 text-start text-sm">
            <Line k={t("dates")} v={`${day(booked.arrival)} → ${day(booked.departure)}`} />
            {booked.planName ? <Line k={t("offer")} v={booked.planName} /> : null}
            <Line k={t("total")} v={money(booked.totalCents)} strong />
            <Line
              k={t("cancellation")}
              v={booked.refundable ? t("freeCancel", { h: booked.cancelHours }) : t("nonRefundable")}
            />
          </dl>
          <div className="mx-auto mt-6 max-w-sm rounded-2xl bg-brand-50 p-4 text-start text-sm ring-1 ring-brand-200">
            <p className="font-semibold">{t("precheckinTitle")}</p>
            <p className="mt-1 text-fg-muted">{t("precheckinBody")}</p>
            <a
              href={booked.precheckin}
              className="k-cut mt-3 inline-flex h-10 w-full items-center justify-center gap-2 bg-brand-700 px-4 font-semibold text-white hover:bg-brand-800"
            >
              <ShieldCheck className="size-4" aria-hidden="true" />
              {t("precheckinCta")}
            </a>
          </div>
          <p className="mt-5 text-xs text-fg-subtle">{t("payAtHotel")}</p>
        </section>
      </Shell>
    );

  const search = (
    <section className="rounded-3xl border border-border bg-surface p-4 shadow-[var(--shadow-soft)] sm:p-5">
      <h2 className="mb-3 font-bold">{t("searchTitle")}</h2>
      <div className="grid grid-cols-2 items-end gap-3">
        <label className="min-w-0">
          <Label>{t("arrival")}</Label>
          <DateInput
            className={inputCls}
            min={today}
            value={arrival}
            onChange={(v) => v && setArrival(v < today ? today : v)}
            required
          />
        </label>
        <label className="min-w-0">
          <Label>{t("departure")}</Label>
          <DateInput
            className={inputCls}
            min={add(arrival, 1)}
            value={departure}
            onChange={(v) => v && v > arrival && setNights(Math.min(30, diff(arrival, v)))}
            required
          />
        </label>
      </div>
      <div className="mt-3 grid grid-cols-3 items-end gap-2">
        <Stepper label={t("nights")} value={nights} min={1} max={30} onChange={setNights} />
        <Stepper
          label={t("adults")}
          value={adults}
          min={1}
          max={8}
          onChange={setAdults}
          icon={<Users className="size-3.5" />}
        />
        <Stepper label={t("children")} value={children} min={0} max={8} onChange={setChildren} />
      </div>
      <label className="mt-3 block">
        <Label>{t("promoCode")}</Label>
        <input
          value={promo}
          onChange={(e) => setPromo(e.target.value)}
          maxLength={32}
          dir="ltr"
          className={cn(inputCls, results?.promo && !results.promo.valid && "border-danger")}
        />
      </label>
    </section>
  );

  return (
    <Shell
      hotel={hotel}
      t={t}
      gallery={photos.gallery}
      onOpen={(index) => setViewer({ photos: photos.gallery, index, title: hotel.name })}
    >
      {lightbox}
      {fresh && picked ? (
        <GuestStep
          slug={slug}
          type={picked.type}
          offer={picked.offer}
          arrival={arrival}
          departure={departure}
          nights={nights}
          adults={adults}
          kids={children}
          promoCode={results?.promo?.valid ? results.promo.code : ""}
          currency={currency}
          cover={photos.byType[picked.type.id]?.[0] ?? null}
          back={() => setPicked(null)}
          done={setBooked}
        />
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
          <aside className="space-y-4 lg:sticky lg:top-4 lg:order-last">
            {search}
            <div className="hidden lg:block">
              <HotelCard hotel={hotel} />
            </div>
          </aside>
          <section aria-busy={searching} className="min-w-0 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold">{t("roomsTitle")}</h2>
              {searching ? (
                <span className="inline-flex items-center gap-2 text-sm text-fg-muted">
                  <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                  {t("searching")}
                </span>
              ) : results ? (
                <span className="text-sm text-fg-muted">
                  {day(results.arrival)} → {day(results.departure)} | {t("nightsN", { n: results.nights })}
                </span>
              ) : null}
            </div>
            {results?.promo ? (
              <p
                className={cn("text-sm font-semibold", results.promo.valid ? "text-success" : "text-danger")}
              >
                {results.promo.valid ? t("promoApplied", { code: results.promo.code }) : t("promoInvalid")}
              </p>
            ) : null}
            {searchError ? (
              <FormError error={tErr.has(searchError) ? tErr(searchError) : tErr("internal")} />
            ) : null}
            {results && !results.types.some((x) => x.offers.length) && !searching ? (
              <Empty icon={<BedDouble aria-hidden="true" />}>{t("noRooms")}</Empty>
            ) : null}
            <div className={cn("space-y-3 transition-opacity", searching && "opacity-60")}>
              {results?.types.map((rt) => (
                <article
                  key={rt.id}
                  className="overflow-hidden rounded-3xl border border-border bg-surface shadow-[var(--shadow-card)]"
                >
                  <div className="flex flex-col sm:flex-row">
                    {photos.byType[rt.id]?.length ? (
                      <RoomPhoto
                        photos={photos.byType[rt.id]!}
                        label={t("photosN", { n: photos.byType[rt.id]!.length })}
                        onOpen={() => setViewer({ photos: photos.byType[rt.id]!, index: 0, title: rt.name })}
                      />
                    ) : null}
                    <div className="flex min-w-0 flex-1 flex-wrap items-start justify-between gap-3 p-4 sm:p-5">
                      <div className="flex min-w-0 gap-3.5">
                        {photos.byType[rt.id]?.length ? null : (
                          <span className="relative isolate grid size-16 shrink-0 place-items-center overflow-hidden rounded-2xl bg-[linear-gradient(150deg,var(--brand-100),var(--brand-50)_55%,var(--brand-100))] ring-1 ring-brand-200 ring-inset">
                            <span
                              aria-hidden="true"
                              className="texture-khatam [--tex-color:var(--brand-600)] [--tex-opacity:0.14] [--tex-size:34px]"
                            />
                            <span className="relative grid size-10 place-items-center rounded-full bg-surface text-brand-700 shadow-[var(--shadow-soft)] ring-1 ring-brand-200">
                              <BedDouble className="size-5" aria-hidden="true" />
                            </span>
                          </span>
                        )}
                        <div className="min-w-0">
                          <h3 className="font-display text-[1.45rem] leading-tight">{rt.name}</h3>
                          <p className="text-sm text-fg-muted">{t("upTo", { n: rt.maxOccupancy })}</p>
                          {rt.description ? (
                            <p className="mt-1 text-sm text-fg-muted">{rt.description}</p>
                          ) : null}
                          {rt.amenities.length ? (
                            <ul className="mt-2 flex flex-wrap gap-1.5">
                              {rt.amenities.slice(0, 8).map((a) => (
                                <li
                                  key={a}
                                  className="k-cut k-sm bg-surface-2 px-2.5 py-0.5 text-xs text-fg-muted"
                                >
                                  {a}
                                </li>
                              ))}
                            </ul>
                          ) : null}
                        </div>
                      </div>
                      {rt.offers.length && rt.left <= 3 ? (
                        <span className="k-cut k-sm bg-warning-soft px-2.5 py-1 text-xs font-semibold">
                          {t("lastRooms", { n: rt.left })}
                        </span>
                      ) : null}
                    </div>
                  </div>
                  {rt.offers.length ? (
                    <ul className="divide-y divide-border border-t border-border">
                      {rt.offers.map((o) => (
                        <li
                          key={o.ratePlanId ?? "base"}
                          className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold">{o.name ?? t("roomOnly")}</p>
                            <p className="mt-0.5 flex flex-wrap gap-1.5 text-xs">
                              <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2 py-0.5 text-brand-700">
                                <Coffee className="size-3" aria-hidden="true" />
                                {tMeal.has(o.mealPlan as "RO") ? tMeal(o.mealPlan as "RO") : o.mealPlan}
                              </span>
                              <span
                                className={cn(
                                  "rounded-full px-2 py-0.5",
                                  o.refundable
                                    ? "bg-success-soft text-success"
                                    : "bg-surface-2 text-fg-muted",
                                )}
                              >
                                {o.refundable ? t("freeCancel", { h: o.cancelHours }) : t("nonRefundable")}
                              </span>
                            </p>
                          </div>
                          <div className="flex items-center gap-3">
                            <div className="text-end">
                              {o.discountCents ? (
                                <p className="text-xs text-fg-subtle tabular-nums line-through">
                                  {money(o.totalCents + o.discountCents)}
                                </p>
                              ) : null}
                              <p className="text-lg font-bold tabular-nums">{money(o.totalCents)}</p>
                              <p className="text-xs text-fg-muted">
                                {t("perNight", { price: money(o.perNightCents) })}
                              </p>
                            </div>
                            <Button size="md" onClick={() => setPicked({ type: rt, offer: o })}>
                              {t("choose")}
                            </Button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="border-t border-border px-5 py-3 text-sm text-fg-muted">
                      {!rt.fits
                        ? t("tooMany", { n: rt.maxOccupancy })
                        : rt.minStay
                          ? t("minStay", { n: rt.minStay })
                          : rt.restricted
                            ? t("restricted")
                            : t("soldOut")}
                    </p>
                  )}
                </article>
              ))}
            </div>
            <div className="lg:hidden">
              <HotelCard hotel={hotel} />
            </div>
          </section>
        </div>
      )}
    </Shell>
  );
}

/** The cover of a room type, with the count of its photos; opens the viewer. */
function RoomPhoto({ photos, label, onOpen }: { photos: Photo[]; label: string; onOpen: () => void }) {
  const p = photos[0]!;
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group relative aspect-[16/10] w-full shrink-0 overflow-hidden bg-surface-2 sm:aspect-auto sm:min-h-48 sm:w-64"
    >
      {}
      <img
        src={p.md}
        srcSet={`${p.sm} 480w, ${p.md} 960w`}
        sizes="(min-width: 640px) 256px, 100vw"
        alt=""
        loading="lazy"
        className="absolute inset-0 size-full object-cover transition duration-300 group-hover:scale-[1.03]"
        style={
          p.placeholder ? { backgroundImage: `url(${p.placeholder})`, backgroundSize: "cover" } : undefined
        }
      />
      <span className="absolute start-2 bottom-2 inline-flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-1 text-xs font-semibold text-white">
        <Images className="size-3.5" aria-hidden="true" />
        {label}
      </span>
    </button>
  );
}

/** Practical details: check-in and check-out hours, address with map links, phone. */
function HotelCard({ hotel }: { hotel: HotelInfo }) {
  const t = useTranslations("onlineBooking");
  const where = [hotel.address, hotel.city].filter(Boolean).join("، ");
  const geo = hotel.lat !== null && hotel.lng !== null ? `${hotel.lat},${hotel.lng}` : null;
  const link =
    "inline-flex h-9 items-center rounded-lg px-3 text-sm font-semibold ring-1 ring-border hover:bg-surface-2";
  return (
    <section className="space-y-3 rounded-3xl border border-border bg-surface p-4 text-sm shadow-[var(--shadow-soft)] sm:p-5">
      <h2 className="font-bold">{t("aboutTitle")}</h2>
      <div className="grid grid-cols-2 gap-2">
        <p className="rounded-xl bg-surface-2 p-3">
          <span className="flex items-center gap-1.5 text-xs text-fg-muted">
            <Clock className="size-3.5" aria-hidden="true" />
            {t("checkInFrom")}
          </span>
          <b className="mt-1 block text-base tabular-nums">{hotel.checkIn}</b>
        </p>
        <p className="rounded-xl bg-surface-2 p-3">
          <span className="flex items-center gap-1.5 text-xs text-fg-muted">
            <Clock className="size-3.5" aria-hidden="true" />
            {t("checkOutUntil")}
          </span>
          <b className="mt-1 block text-base tabular-nums">{hotel.checkOut}</b>
        </p>
      </div>
      {where ? (
        <p className="flex items-start gap-2 text-fg-muted">
          <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {where}
        </p>
      ) : null}
      {geo || hotel.phone ? (
        <div className="flex flex-wrap gap-2">
          {geo ? (
            <>
              <a
                className={link}
                target="_blank"
                rel="noopener"
                href={`https://balad.ir/location?latitude=${hotel.lat}&longitude=${hotel.lng}&zoom=16`}
              >
                {t("mapBalad")}
              </a>
              <a
                className={link}
                target="_blank"
                rel="noopener"
                href={`https://www.google.com/maps/search/?api=1&query=${geo}`}
              >
                {t("mapGoogle")}
              </a>
            </>
          ) : null}
          {hotel.phone ? (
            <a className={cn(link, "gap-1.5")} href={`tel:${hotel.phone.replace(/\s/g, "")}`} dir="ltr">
              <Phone className="size-4" aria-hidden="true" />
              {hotel.phone}
            </a>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

function Shell({
  hotel,
  t,
  gallery,
  onOpen,
  children,
}: {
  hotel: HotelInfo;
  t: ReturnType<typeof useTranslations<"onlineBooking">>;
  gallery: Photo[];
  onOpen: (index: number) => void;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-bg">
      <header className="sidebar-shade relative isolate overflow-hidden bg-[var(--sidebar)] text-[var(--sidebar-fg)]">
        <span
          aria-hidden="true"
          className="texture-khatam texture-fade-b [--tex-color:var(--brass)] [--tex-opacity:0.14] [--tex-size:68px]"
        />
        <span aria-hidden="true" className="texture-grain [--grain-opacity:0.12]" />
        <div
          className={cn("relative mx-auto max-w-6xl px-4 pt-8 sm:px-6", gallery.length ? "pb-20" : "pb-16")}
        >
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-semibold text-[var(--brass)] ltr:tracking-[0.2em] ltr:uppercase">
              {t("eyebrow")}
            </p>
            {/* Foreign guests book too: Persian, English or Arabic. */}
            <LanguageSwitcher className="bg-white/10 text-[var(--sidebar-fg)] ring-1 ring-white/15 hover:bg-white/15" />
          </div>
          <h1 className="font-display mt-2 text-[2.4rem] leading-[1.15] text-balance sm:text-5xl">
            {hotel.name}
          </h1>
          {hotel.tagline ? <p className="mt-2 max-w-2xl text-base opacity-85">{hotel.tagline}</p> : null}
          <span aria-hidden="true" className="ornament mt-4 [--ornament-width:4rem]" />
          <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm opacity-80">
            {hotel.address || hotel.city ? (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="size-4" aria-hidden="true" />
                {[hotel.address, hotel.city].filter(Boolean).join("، ")}
              </span>
            ) : null}
            {hotel.phone ? (
              <a
                href={`tel:${hotel.phone.replace(/\s/g, "")}`}
                className="inline-flex items-center gap-1.5"
                dir="ltr"
              >
                <Phone className="size-4" aria-hidden="true" />
                {hotel.phone}
              </a>
            ) : null}
          </p>
          <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-white/[0.08] px-3 py-1 text-xs ring-1 ring-white/15 backdrop-blur">
            <CalendarCheck className="size-3.5 text-[var(--brass)]" aria-hidden="true" />
            {t("promise")}
          </p>
        </div>
      </header>
      {gallery.length ? <Mosaic gallery={gallery} onOpen={onOpen} t={t} /> : null}
      <main
        className={cn(
          "relative mx-auto max-w-6xl space-y-5 px-4 pb-16 sm:px-6",
          gallery.length ? "mt-6" : "-mt-8",
        )}
      >
        {children}
      </main>
    </div>
  );
}

/** Up to five hotel photos over the header's edge: one large, the others in a grid; all in the viewer. */
const MOSAIC: Record<number, string[]> = {
  1: ["md:col-span-4 md:row-span-2"],
  2: ["md:col-span-2 md:row-span-2", "md:col-span-2 md:row-span-2"],
  3: ["md:col-span-2 md:row-span-2", "md:col-span-2", "md:col-span-2"],
  4: ["md:col-span-2 md:row-span-2", "md:col-span-2", "", ""],
  5: ["md:col-span-2 md:row-span-2", "", "", "", ""],
};

function Mosaic({
  gallery,
  onOpen,
  t,
}: {
  gallery: Photo[];
  onOpen: (index: number) => void;
  t: ReturnType<typeof useTranslations<"onlineBooking">>;
}) {
  const shown = gallery.slice(0, 5);
  const cells = MOSAIC[shown.length]!;
  return (
    <div className="relative mx-auto -mt-12 max-w-6xl px-4 sm:px-6">
      <div className="relative grid h-56 grid-cols-1 gap-2 overflow-hidden rounded-3xl shadow-[var(--shadow-float)] ring-1 ring-black/5 sm:h-72 md:h-[380px] md:grid-cols-4 md:grid-rows-2">
        {shown.map((p, k) => (
          <button
            key={p.id}
            type="button"
            onClick={() => onOpen(k)}
            className={cn("group relative overflow-hidden bg-surface-2", cells[k], k > 0 && "max-md:hidden")}
          >
            {}
            <img
              src={k === 0 ? p.lg : p.md}
              srcSet={`${p.md} 960w, ${p.lg} 1920w`}
              sizes={k === 0 ? "(min-width: 768px) 50vw, 100vw" : "25vw"}
              alt=""
              fetchPriority={k === 0 ? "high" : undefined}
              className="absolute inset-0 size-full object-cover transition duration-300 group-hover:scale-[1.03]"
              style={
                p.placeholder
                  ? { backgroundImage: `url(${p.placeholder})`, backgroundSize: "cover" }
                  : undefined
              }
            />
          </button>
        ))}
        <button
          type="button"
          onClick={() => onOpen(0)}
          className="absolute end-3 bottom-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3.5 py-2 text-sm font-semibold text-fg shadow-[var(--shadow-soft)] hover:bg-white"
        >
          <Images className="size-4" aria-hidden="true" />
          {t("allPhotos", { n: gallery.length })}
        </button>
      </div>
    </div>
  );
}

function GuestStep({
  slug,
  type,
  offer,
  arrival,
  departure,
  nights,
  adults,
  kids,
  promoCode,
  currency,
  cover,
  back,
  done,
}: {
  slug: string;
  type: RoomType;
  offer: Offer;
  arrival: string;
  departure: string;
  nights: number;
  adults: number;
  kids: number;
  promoCode: string;
  currency: string;
  cover: Photo | null;
  back: () => void;
  done: (b: Booked) => void;
}) {
  const t = useTranslations("onlineBooking");
  const tMeal = useTranslations("pms.meal");
  const tErr = useTranslations("errorCodes");
  const money = useMoney(currency);
  const day = useDay();
  const [foreign, setForeign] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const codeBad = !foreign && code.length > 0 && !isIranNationalCode(normalizeDigits(code));

  return (
    <form
      className="grid items-start gap-5 md:grid-cols-[minmax(0,1fr)_340px]"
      action={(fd) =>
        start(async () => {
          setError(null);
          const res = await hotelBookAction(slug, {
            arrival,
            departure,
            adults,
            children: kids,
            roomTypeId: type.id,
            ratePlanId: offer.ratePlanId,
            firstName: String(fd.get("firstName") ?? ""),
            lastName: String(fd.get("lastName") ?? ""),
            phone: String(fd.get("phone") ?? ""),
            email: String(fd.get("email") ?? ""),
            foreign,
            nationalCode: foreign ? "" : code,
            eta: String(fd.get("eta") ?? ""),
            notes: String(fd.get("notes") ?? ""),
            website: String(fd.get("website") ?? ""),
            promoCode,
          });
          if (!res) return;
          if (!res.ok) {
            setError(res.error);
            return;
          }
          done(res.data as Booked);
        })
      }
    >
      <section className="space-y-4 rounded-3xl border border-border bg-surface p-4 shadow-[var(--shadow-soft)] sm:p-5">
        <button
          type="button"
          onClick={back}
          className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline"
        >
          <ChevronLeft className="size-4 rtl:rotate-180" aria-hidden="true" />
          {t("otherRooms")}
        </button>
        <h2 className="text-lg font-bold">{t("guestTitle")}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label>
            <Label>{t("firstName")}</Label>
            <input name="firstName" required maxLength={80} autoComplete="given-name" className={inputCls} />
          </label>
          <label>
            <Label>{t("lastName")}</Label>
            <input name="lastName" required maxLength={80} autoComplete="family-name" className={inputCls} />
          </label>
          <label>
            <Label>{t("phone")}</Label>
            <input
              name="phone"
              required
              inputMode="tel"
              autoComplete="tel"
              dir="ltr"
              placeholder="09…"
              className={inputCls}
            />
          </label>
          <label>
            <Label>{t("email")}</Label>
            <input name="email" type="email" autoComplete="email" dir="ltr" className={inputCls} />
          </label>
        </div>
        <div role="radiogroup" aria-label={t("nationality")} className="flex flex-wrap gap-2">
          {[false, true].map((f) => (
            <button
              key={String(f)}
              type="button"
              role="radio"
              aria-checked={foreign === f}
              onClick={() => setForeign(f)}
              className={cn(
                "h-9 rounded-md px-4 text-sm font-semibold ring-1 transition",
                foreign === f
                  ? "bg-brand-700 text-white ring-brand-700"
                  : "bg-surface text-fg-muted ring-border hover:bg-brand-50",
              )}
            >
              {f ? t("foreignGuest") : t("iranianGuest")}
            </button>
          ))}
        </div>
        {!foreign ? (
          <label className="block">
            <Label hint={t("optional")}>{t("nationalCode")}</Label>
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              inputMode="numeric"
              dir="ltr"
              maxLength={12}
              aria-invalid={codeBad}
              className={cn(inputCls, codeBad && "border-danger")}
            />
            {codeBad ? <span className="mt-1 block text-xs text-danger">{t("badNationalCode")}</span> : null}
          </label>
        ) : null}
        <div className="grid gap-3 sm:grid-cols-[10rem_1fr]">
          <label>
            <Label hint={t("optional")}>{t("eta")}</Label>
            <input name="eta" type="time" dir="ltr" className={inputCls} />
          </label>
          <label>
            <Label hint={t("optional")}>{t("notes")}</Label>
            <input name="notes" maxLength={500} placeholder={t("notesHint")} className={inputCls} />
          </label>
        </div>
        {/* Bots fill every field; people never see this one. */}
        <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      </section>

      <aside className="space-y-4 overflow-hidden rounded-3xl border border-border bg-surface p-4 shadow-[var(--shadow-soft)] sm:p-5 md:sticky md:top-4">
        {cover ? (
          <img
            src={cover.md}
            alt=""
            className="-mx-4 -mt-4 aspect-[16/9] w-[calc(100%+2rem)] max-w-none object-cover sm:-mx-5 sm:-mt-5 sm:w-[calc(100%+2.5rem)]"
          />
        ) : null}
        <div>
          <p className="font-bold">{type.name}</p>
          <p className="text-sm text-fg-muted">
            {offer.name ?? t("roomOnly")} |{" "}
            {tMeal.has(offer.mealPlan as "RO") ? tMeal(offer.mealPlan as "RO") : offer.mealPlan}
          </p>
        </div>
        <dl className="space-y-1.5 text-sm">
          <Line k={t("dates")} v={`${day(arrival)} → ${day(departure)}`} />
          <Line k={t("nights")} v={t("nightsN", { n: nights })} />
          <Line k={t("guests")} v={t("guestsN", { n: adults + kids })} />
        </dl>
        <div className="flex items-baseline justify-between border-t border-border pt-3">
          <span className="font-semibold">{t("total")}</span>
          <span className="text-xl font-bold tabular-nums">{money(offer.totalCents)}</span>
        </div>
        <p
          className={cn(
            "rounded-xl px-3 py-2 text-xs",
            offer.refundable ? "bg-success-soft text-success" : "bg-surface-2 text-fg-muted",
          )}
        >
          {offer.refundable ? t("policyFree", { h: offer.cancelHours }) : t("policyNonRefundable")}
        </p>
        {error ? <FormError error={tErr.has(error) ? tErr(error) : tErr("internal")} /> : null}
        <Button type="submit" size="lg" className="w-full" disabled={pending || codeBad}>
          {pending ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : null}
          {t("confirm")}
        </Button>
        <p className="text-center text-xs text-fg-subtle">{t("payAtHotel")}</p>
      </aside>
    </form>
  );
}

function Line({ k, v, strong }: { k: string; v: string; strong?: boolean }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-fg-muted">{k}</dt>
      <dd className={cn("text-end", strong && "font-bold")}>{v}</dd>
    </div>
  );
}

function Stepper({
  label,
  value,
  min,
  max,
  onChange,
  icon,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (n: number) => void;
  icon?: React.ReactNode;
}) {
  return (
    <div>
      <Label>
        <span className="inline-flex items-center gap-1">
          {icon}
          {label}
        </span>
      </Label>
      <div className="flex h-11 items-center justify-between rounded-xl border border-border-strong bg-surface">
        <button
          type="button"
          onClick={() => onChange(Math.max(min, value - 1))}
          disabled={value <= min}
          aria-label={`${label} −`}
          className="grid h-full w-9 shrink-0 place-items-center text-fg-muted hover:text-fg disabled:opacity-40"
        >
          <Minus className="size-4" />
        </button>
        <span className="min-w-6 text-center font-semibold tabular-nums">{value}</span>
        <button
          type="button"
          onClick={() => onChange(Math.min(max, value + 1))}
          disabled={value >= max}
          aria-label={`${label} +`}
          className="grid h-full w-9 shrink-0 place-items-center text-fg-muted hover:text-fg disabled:opacity-40"
        >
          <Plus className="size-4" />
        </button>
      </div>
    </div>
  );
}
