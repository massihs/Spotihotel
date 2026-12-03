"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocale, useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, X } from "@/components/icons";

export type Photo = { id: string; sm: string; md: string; lg: string; placeholder: string | null };

/** Full-screen photo viewer: arrows, swipe, Escape; follows the reading direction. */
export function PhotoLightbox({
  photos,
  start,
  title,
  onClose,
}: {
  photos: Photo[];
  start: number;
  title: string;
  onClose: () => void;
}) {
  const t = useTranslations("onlineBooking");
  const rtl = ["fa", "ar"].includes(useLocale());
  const [i, setI] = useState(start);
  const touch = useRef<number | null>(null);
  const go = (d: number) => setI((x) => (x + d + photos.length) % photos.length);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") go(rtl ? -1 : 1);
      if (e.key === "ArrowLeft") go(rtl ? 1 : -1);
    };
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rtl, photos.length]);

  const p = photos[i]!;
  // On <body>: no ancestor's stacking context or opacity can show the page through.
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-[80] flex flex-col bg-black text-white"
      onTouchStart={(e) => (touch.current = e.touches[0]?.clientX ?? null)}
      onTouchEnd={(e) => {
        if (touch.current === null) return;
        const dx = (e.changedTouches[0]?.clientX ?? touch.current) - touch.current;
        touch.current = null;
        if (Math.abs(dx) > 40) go((dx < 0 ? 1 : -1) * (rtl ? -1 : 1));
      }}
    >
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <p className="min-w-0 truncate text-sm font-semibold">{title}</p>
        <span className="text-sm text-white/70 tabular-nums">
          {i + 1} / {photos.length}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label={t("closePhotos")}
          className="grid size-10 place-items-center rounded-full bg-white/10 hover:bg-white/20"
        >
          <X className="size-5" aria-hidden="true" />
        </button>
      </div>
      <div className="relative flex min-h-0 flex-1 items-center justify-center px-2 pb-4 sm:px-16">
        {}
        <img
          key={p.id}
          src={p.lg}
          srcSet={`${p.md} 960w, ${p.lg} 1920w`}
          sizes="100vw"
          alt=""
          className="size-full rounded-lg object-contain"
        />
        {photos.length > 1 ? (
          <>
            <button
              type="button"
              onClick={() => go(-1)}
              aria-label={t("prevPhoto")}
              className="absolute start-2 top-1/2 hidden size-11 -translate-y-1/2 place-items-center rounded-full bg-white/10 hover:bg-white/20 sm:grid"
            >
              <ChevronLeft className="size-6 rtl:rotate-180" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              aria-label={t("nextPhoto")}
              className="absolute end-2 top-1/2 hidden size-11 -translate-y-1/2 place-items-center rounded-full bg-white/10 hover:bg-white/20 sm:grid"
            >
              <ChevronRight className="size-6 rtl:rotate-180" aria-hidden="true" />
            </button>
          </>
        ) : null}
      </div>
      {photos.length > 1 ? (
        <div className="flex [scrollbar-width:none] gap-2 overflow-x-auto px-4 pb-4">
          {photos.map((x, k) => (
            <button
              key={x.id}
              type="button"
              onClick={() => setI(k)}
              aria-label={`${k + 1}`}
              className={`shrink-0 overflow-hidden rounded-md ring-2 ${k === i ? "ring-white" : "opacity-60 ring-transparent"}`}
            >
              {}
              <img src={x.sm} alt="" className="h-14 w-20 object-cover" loading="lazy" />
            </button>
          ))}
        </div>
      ) : null}
    </div>,
    document.body,
  );
}
