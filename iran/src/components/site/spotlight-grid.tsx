"use client";

import { useRef, type ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * A grid whose cards light up around the pointer: one listener for the whole grid gives each
 * card the pointer's position in its own box (--mx, --my), so the glow runs along the edges of
 * neighbouring cards as the mouse moves (the CSS draws it). Touch: nothing, the cards stay still.
 */
export function SpotlightGrid({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLUListElement>(null);
  return (
    <ul
      ref={ref}
      className={cn("lp-mods", className)}
      onPointerMove={(e) => {
        if (e.pointerType !== "mouse" || !ref.current) return;
        for (const el of Array.from(ref.current.children) as HTMLElement[]) {
          const r = el.getBoundingClientRect();
          el.style.setProperty("--mx", `${(e.clientX - r.left).toFixed(0)}px`);
          el.style.setProperty("--my", `${(e.clientY - r.top).toFixed(0)}px`);
        }
      }}
    >
      {children}
    </ul>
  );
}
