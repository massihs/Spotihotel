"use client";

import { useRef, useState } from "react";
import { Play } from "@/components/icons";
import { FilmSources } from "./film";

/** A film with its chapters: a chapter starts the video at its moment. */
export function ChapterVideo({
  poster,
  title,
  chapters,
}: {
  poster: string;
  title: string;
  chapters: { at: number; label: string }[];
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [now, setNow] = useState(0);
  const current = chapters.findLastIndex((c) => now >= c.at - 0.2);
  const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="overflow-hidden rounded-3xl bg-black shadow-[var(--shadow-float)] ring-1 ring-border">
        <video
          ref={ref}
          poster={poster}
          controls
          playsInline
          preload="metadata"
          aria-label={title}
          onTimeUpdate={(e) => setNow(e.currentTarget.currentTime)}
          className="aspect-video w-full"
        >
          <FilmSources />
        </video>
      </div>
      <ol className="max-h-[min(70vh,520px)] space-y-1 overflow-y-auto rounded-3xl border border-border bg-surface p-2 shadow-[var(--shadow-card)]">
        {chapters.map((c, i) => (
          <li key={c.at}>
            <button
              type="button"
              onClick={() => {
                const v = ref.current;
                if (!v) return;
                v.currentTime = c.at;
                void v.play();
              }}
              className={`flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-start text-sm transition ${
                i === current && now > 0
                  ? "bg-accent-soft font-semibold text-accent-text"
                  : "hover:bg-surface-2"
              }`}
            >
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-surface-2 text-fg-muted">
                <Play className="size-3.5" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">{c.label}</span>
              <span className="latin-digits text-xs text-fg-subtle tabular-nums" dir="ltr">
                {clock(c.at)}
              </span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}
