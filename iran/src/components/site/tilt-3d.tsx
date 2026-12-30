"use client";

import { useRef, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * A card that tilts toward the mouse in 3D, with a soft light following the pointer.
 * Mouse only (touch scrolls as usual); "reduce motion" keeps it flat.
 */
export function Tilt3D({
  children,
  className,
  style,
  max = 7,
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  /** Largest tilt, in degrees. */
  max?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = () =>
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  return (
    <div
      ref={ref}
      style={style}
      className={cn("tilt3d relative", className)}
      onPointerMove={(e) => {
        const el = ref.current;
        if (!el || e.pointerType !== "mouse" || reduced()) return;
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        el.dataset.active = "";
        el.style.setProperty("--tilt-y", `${((px - 0.5) * 2 * max).toFixed(2)}deg`);
        el.style.setProperty("--tilt-x", `${((0.5 - py) * 2 * max).toFixed(2)}deg`);
        el.style.setProperty("--tilt-gx", `${(px * 100).toFixed(1)}%`);
        el.style.setProperty("--tilt-gy", `${(py * 100).toFixed(1)}%`);
      }}
      onPointerLeave={() => {
        const el = ref.current;
        if (!el) return;
        delete el.dataset.active;
        el.style.setProperty("--tilt-x", "0deg");
        el.style.setProperty("--tilt-y", "0deg");
      }}
    >
      {children}
      <span aria-hidden="true" className="tilt3d-glare" />
    </div>
  );
}
