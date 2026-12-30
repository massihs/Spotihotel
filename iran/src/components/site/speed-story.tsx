"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { cn } from "@/lib/cn";

export type SpeedItem = {
  key: string;
  metric: string;
  title: string;
  body: string;
  shot: string;
  alt: string;
  /** The step's colour (OKLCH hue): its figure, its rail and the screen's glow. */
  hue: number;
};

/** The screen's pose for each step: it turns a little each time the story moves on. */
const POSES = [
  { y: -16, x: 7 },
  { y: 12, x: 5 },
  { y: -10, x: -3 },
  { y: 14, x: 6 },
];

/**
 * Four everyday tasks told while scrolling: the text goes by on one side, the software's screen
 * stays in place on the other (sticky), turning in 3D and changing to the screen of the step in
 * view. Each step has its own colour, and the screen's light changes with it (--story-h is a
 * registered property, so the colour glides from one step to the next). Phones: each step with
 * its own screenshot, no sticky screen.
 */
export function SpeedStory({ items }: { items: SpeedItem[] }) {
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLLIElement | null)[]>([]);

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.step));
        }
      },
      { rootMargin: "-48% 0px -48% 0px" },
    );
    refs.current.forEach((n) => n && io.observe(n));
    return () => io.disconnect();
  }, []);

  const pose = POSES[active % POSES.length];

  return (
    <div
      className="lp-story grid gap-10 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-16"
      style={{ "--story-h": items[active]?.hue ?? 248 } as CSSProperties}
    >
      <ol className="relative">
        {/* The progress rail beside the steps (wide screens). */}
        <span
          aria-hidden="true"
          className="absolute inset-y-[18vh] start-0 hidden w-px bg-white/10 lg:block"
        />
        {items.map((it, i) => (
          <li
            key={it.key}
            ref={(n) => {
              refs.current[i] = n;
            }}
            data-step={i}
            style={{ "--h": it.hue } as CSSProperties}
            className={cn(
              "relative flex flex-col justify-center py-8 transition-opacity duration-500 lg:min-h-[72vh] lg:ps-10",
              i === active ? "lg:opacity-100" : "lg:opacity-35",
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                "lp-story-rail absolute start-[-3px] top-1/2 hidden h-16 w-[7px] -translate-y-1/2 rounded-full transition-all duration-500 lg:block",
                i === active ? "opacity-100" : "opacity-0",
              )}
            />
            <span className="lp-metric self-start">{it.metric}</span>
            <h3 className="font-display mt-5 text-[1.75rem] leading-snug sm:text-4xl">{it.title}</h3>
            <p className="mt-4 max-w-lg text-[1.05rem] leading-8 text-white/65">{it.body}</p>
            {/* Phones and tablets: the step's own screen. */}
            <div className="lp-frame mt-7 lg:hidden">
              <img
                src={it.shot.replace("-1600", "-960")}
                alt={it.alt}
                loading="lazy"
                decoding="async"
                width={960}
                height={600}
                className="w-full rounded-[10px]"
              />
            </div>
          </li>
        ))}
      </ol>

      <div className="hidden lg:block">
        <div className="sticky top-[calc(50vh-17rem)] h-[34rem]">
          <div className="lp-story-stage size-full">
            <div
              className="lp-story-screen"
              style={{ "--ry": `${pose.y}deg`, "--rx": `${pose.x}deg` } as CSSProperties}
            >
              <span aria-hidden="true" className="lp-story-glow" />
              <div className="lp-frame relative">
                <div className="relative aspect-[16/10] overflow-hidden rounded-[10px] bg-[#0b1020]">
                  {items.map((it, i) => (
                    <img
                      key={it.key}
                      src={it.shot}
                      alt={i === active ? it.alt : ""}
                      aria-hidden={i === active ? undefined : true}
                      loading="lazy"
                      decoding="async"
                      width={1600}
                      height={1000}
                      className={cn(
                        "absolute inset-0 size-full object-cover object-top transition-[opacity,transform] duration-700",
                        i === active ? "scale-100 opacity-100" : "scale-[1.03] opacity-0",
                      )}
                    />
                  ))}
                </div>
              </div>
              {/* The step's figure, floating in front of the screen. */}
              <div className="lp-story-badge">
                {items.map((it, i) => (
                  <span
                    key={it.key}
                    className={cn(
                      "col-start-1 row-start-1 transition-all duration-500",
                      i === active ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0",
                    )}
                  >
                    {it.metric}
                  </span>
                ))}
              </div>
              <ol aria-hidden="true" className="lp-story-dots">
                {items.map((it, i) => (
                  <li key={it.key} data-on={i === active ? "" : undefined} />
                ))}
              </ol>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
