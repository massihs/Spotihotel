"use client";

import { useRef, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { BedDouble, Building2, ImagePlus, LoaderCircle, Star, Trash2 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import {
  hotelPhotoCommandAction,
  uploadHotelPhotosAction,
} from "@/app/[locale]/dashboard/[restaurantId]/hotel-actions";
import { FormError } from "./kit";

export type PhotoThumb = { id: string; sm: string; md: string; placeholder: string | null };

/** The booking page's photos: the hotel gallery, then each room type. Upload, choose the cover, delete. */
export function HotelPhotosPanel({
  restaurantId,
  gallery,
  types,
  maxGallery,
  maxRoom,
}: {
  restaurantId: string;
  gallery: PhotoThumb[];
  types: { id: string; name: string; photos: PhotoThumb[] }[];
  maxGallery: number;
  maxRoom: number;
}) {
  const t = useTranslations("pms.photos");
  return (
    <div className="space-y-5">
      <p className="text-sm text-fg-muted">{t("intro")}</p>
      <PhotoSet
        restaurantId={restaurantId}
        roomTypeId={null}
        title={t("gallery")}
        hint={t("galleryHint")}
        icon={<Building2 aria-hidden="true" />}
        photos={gallery}
        max={maxGallery}
      />
      {types.map((rt) => (
        <PhotoSet
          key={rt.id}
          restaurantId={restaurantId}
          roomTypeId={rt.id}
          title={rt.name}
          hint={t("roomHint")}
          icon={<BedDouble aria-hidden="true" />}
          photos={rt.photos}
          max={maxRoom}
        />
      ))}
    </div>
  );
}

function PhotoSet({
  restaurantId,
  roomTypeId,
  title,
  hint,
  icon,
  photos,
  max,
}: {
  restaurantId: string;
  roomTypeId: string | null;
  title: string;
  hint: string;
  icon: React.ReactNode;
  photos: PhotoThumb[];
  max: number;
}) {
  const t = useTranslations("pms.photos");
  const tErr = useTranslations("errorCodes");
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<{ done: number; of: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const room = max - photos.length;

  const upload = (files: File[]) =>
    start(async () => {
      setError(null);
      const list = files.slice(0, Math.max(0, room));
      // One file per request: phone photos are large, the request size is capped.
      for (const [i, file] of list.entries()) {
        setProgress({ done: i, of: list.length });
        const fd = new FormData();
        fd.append("photos", file);
        const res = await uploadHotelPhotosAction(restaurantId, roomTypeId, fd);
        if (res && !res.ok) {
          setError(res.error && tErr.has(res.error) ? tErr(res.error, res.values) : tErr("internal"));
          break;
        }
      }
      if (files.length > list.length) setError(tErr("too_many_photos", { max }));
      setProgress(null);
    });

  const command = (id: string, c: "cover" | "delete") =>
    start(async () => {
      setError(null);
      const res = await hotelPhotoCommandAction(restaurantId, id, c);
      if (res && !res.ok) setError(res.error && tErr.has(res.error) ? tErr(res.error) : tErr("internal"));
    });

  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-surface shadow-[var(--shadow-card)]">
      <header className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-3">
        <span className="shade-soft k-cut grid size-10 shrink-0 place-items-center [&_svg]:size-5">
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold">{title}</h3>
          <p className="text-xs text-fg-muted">
            {hint} · {t("count", { n: photos.length, max })}
          </p>
        </div>
        <input
          ref={input}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
          multiple
          hidden
          onChange={(e) => {
            const files = [...(e.target.files ?? [])];
            e.target.value = "";
            if (files.length) upload(files);
          }}
        />
        <Button size="sm" disabled={pending || room <= 0} onClick={() => input.current?.click()}>
          {progress ? (
            <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <ImagePlus className="size-4" aria-hidden="true" />
          )}
          {progress ? t("uploading", { done: progress.done + 1, of: progress.of }) : t("add")}
        </Button>
      </header>
      {error ? (
        <div className="px-4 pt-3">
          <FormError error={error} />
        </div>
      ) : null}
      {photos.length ? (
        <ul className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-3 lg:grid-cols-4">
          {photos.map((p, i) => (
            <li
              key={p.id}
              className="group relative overflow-hidden rounded-xl bg-surface-2 ring-1 ring-border"
            >
              {}
              <img
                src={p.md}
                alt=""
                loading="lazy"
                className="aspect-[4/3] w-full object-cover"
                style={
                  p.placeholder
                    ? { backgroundImage: `url(${p.placeholder})`, backgroundSize: "cover" }
                    : undefined
                }
              />
              {i === 0 ? (
                <span className="absolute start-2 top-2 inline-flex items-center gap-1 rounded-full bg-black/60 px-2 py-0.5 text-xs font-semibold text-white">
                  <Star className="size-3" aria-hidden="true" />
                  {t("cover")}
                </span>
              ) : null}
              <div
                className={cn(
                  "absolute inset-x-0 bottom-0 flex justify-end gap-1.5 bg-gradient-to-t from-black/60 to-transparent p-2",
                  "opacity-100 transition sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100",
                )}
              >
                {i > 0 ? (
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => command(p.id, "cover")}
                    className="inline-flex h-8 items-center gap-1 rounded-lg bg-white/90 px-2.5 text-xs font-semibold text-fg hover:bg-white"
                  >
                    <Star className="size-3.5" aria-hidden="true" />
                    {t("makeCover")}
                  </button>
                ) : null}
                <button
                  type="button"
                  disabled={pending}
                  aria-label={t("delete")}
                  title={t("delete")}
                  onClick={() => {
                    if (window.confirm(t("deleteConfirm"))) command(p.id, "delete");
                  }}
                  className="grid size-8 place-items-center rounded-lg bg-white/90 text-danger hover:bg-white"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={pending}
          className="m-4 flex w-[calc(100%-2rem)] flex-col items-center gap-2 rounded-xl border-2 border-dashed border-border-strong px-4 py-8 text-sm text-fg-muted hover:border-accent hover:text-fg"
        >
          <ImagePlus className="size-6" aria-hidden="true" />
          {t("empty")}
        </button>
      )}
    </section>
  );
}
