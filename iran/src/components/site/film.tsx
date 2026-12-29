"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Play, X } from "@/components/icons";
import { cn } from "@/lib/cn";

/**
 * The presentation film, narrated in Persian ("?v=2": browsers drop the old silent cut), in two
 * sizes: phones and small screens take the 720p file (≈ 11 MB),
 * larger screens the 1080p one. Nothing is downloaded before someone presses play.
 */
export const FILM = {
  sd: "/videos/spotihotel-film-720.mp4?v=2",
  hd: "/videos/spotihotel-film.mp4?v=2",
  poster: "/videos/spotihotel-film.jpg",
} as const;

export function FilmSources() {
  return (
    <>
      <source src={FILM.sd} type="video/mp4" media="(max-width: 900px)" />
      <source src={FILM.hd} type="video/mp4" />
    </>
  );
}

/** A button (the home page's hero) that opens the film full screen. */
export function FilmButton({
  label,
  title,
  className,
}: {
  label: string;
  title: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>
        <span className="grid size-7 place-items-center rounded-full bg-white text-[var(--sidebar)]">
          <Play className="size-3.5 translate-x-px" aria-hidden="true" />
        </span>
        {label}
      </button>
      {open ? <FilmModal title={title} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function FilmModal({ title, onClose }: { title: string; onClose: () => void }) {
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    close.current?.focus();
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-[90] grid place-items-center bg-black/90 p-3 backdrop-blur-sm sm:p-8"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="relative w-full max-w-6xl">
        <button
          ref={close}
          type="button"
          onClick={onClose}
          aria-label="×"
          className="absolute end-0 -top-12 grid size-10 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20"
        >
          <X className="size-5" aria-hidden="true" />
        </button>
        <video
          autoPlay
          controls
          playsInline
          poster={FILM.poster}
          className="aspect-video w-full rounded-2xl bg-black shadow-2xl"
          aria-label={title}
        >
          <FilmSources />
        </video>
      </div>
    </div>,
    document.body,
  );
}

/** The film in the page: its poster (lazy) with a play button; the video loads only on play. */
export function FilmInline({
  title,
  label,
  className,
}: {
  title: string;
  label: string;
  className?: string;
}) {
  const [playing, setPlaying] = useState(false);
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-3xl bg-[var(--sidebar)] shadow-[var(--shadow-float)] ring-1 ring-border",
        className,
      )}
    >
      {playing ? (
        <video
          autoPlay
          controls
          playsInline
          poster={FILM.poster}
          className="aspect-video w-full"
          aria-label={title}
        >
          <FilmSources />
        </video>
      ) : (
        <button
          type="button"
          onClick={() => setPlaying(true)}
          className="group relative block aspect-video w-full"
          aria-label={`${label}: ${title}`}
        >
          {}
          <img
            src={FILM.poster}
            alt=""
            loading="lazy"
            decoding="async"
            className="absolute inset-0 size-full object-cover transition duration-500 group-hover:scale-[1.02]"
          />
          <span className="absolute inset-0 bg-gradient-to-t from-black/45 via-black/5 to-transparent" />
          <span className="absolute start-1/2 top-1/2 grid size-20 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white/95 text-[var(--sidebar)] shadow-2xl transition group-hover:scale-105 sm:size-24 rtl:translate-x-1/2">
            <Play className="size-8 translate-x-0.5 sm:size-9" aria-hidden="true" />
          </span>
          <span className="absolute start-4 bottom-4 rounded-full bg-black/55 px-3.5 py-1.5 text-sm font-semibold text-white backdrop-blur sm:start-6 sm:bottom-6">
            {label}
          </span>
        </button>
      )}
    </div>
  );
}
