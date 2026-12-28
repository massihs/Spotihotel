"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { DeviceScene as Scene } from "./device-scene-gl";

export type SceneChip = { icon: ReactNode; label: string; value: string; tone?: "brass" | "blue" | "green" };

/**
 * The hero's 3D scene (see device-scene-gl.ts): three.js loads after the page is shown, then the
 * laptop opens. Three labels float next to the devices, in HTML so they stay sharp and
 * translated. Without WebGL the box shows a still screenshot instead.
 */
export function DeviceScene({
  screens,
  phone,
  alt,
  chips,
  className,
}: {
  /** Laptop screens (wide WebP shots), the first one shown when the lid opens. */
  screens: string[];
  phone: string;
  alt: string;
  chips: SceneChip[];
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const chipRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const screensKey = screens.join("|");

  useEffect(() => {
    const el = box.current;
    const cv = canvas.current;
    if (!el || !cv) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const rtl = getComputedStyle(el).direction === "rtl";
    let scene: Scene | null = null;
    let cancelled = false;
    let visible = true;

    const measure = () => {
      if (!scene) return;
      scene.resize(el.clientWidth, el.clientHeight);
    };
    const onScroll = () => {
      if (!scene) return;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      scene.setScroll((vh * 0.55 - (r.top + r.height / 2)) / vh);
    };
    const onPointer = (e: PointerEvent) => {
      if (!scene || e.pointerType !== "mouse") return;
      scene.setPointer((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
    };

    const start = async () => {
      try {
        const { createDeviceScene } = await import("./device-scene-gl");
        if (cancelled) return;
        // Phones and small tablets: the lighter shots (960 px wide) are sharp enough.
        const small = window.innerWidth < 768;
        scene = createDeviceScene({
          canvas: cv,
          screens: small ? screens.map((u) => u.replace("-1600.", "-960.")) : screens,
          phone,
          rtl,
          still,
          onReady: () => !cancelled && setState("ready"),
          onChips: (poses) =>
            poses.forEach((p, i) => {
              const n = chipRefs.current[i];
              if (!n) return;
              n.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) translate(-50%, -50%)`;
              n.style.opacity = p.o.toFixed(3);
            }),
        });
        scene.setActive(visible);
        measure();
        onScroll();
      } catch {
        if (!cancelled) setState("failed");
      }
    };

    const ro = new ResizeObserver(measure);
    ro.observe(el);
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      scene?.setActive(visible);
    });
    io.observe(el);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pointermove", onPointer, { passive: true });

    // After the first paint and the page's own work: the headline comes first.
    const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 200));
    const cancelIdle = window.cancelIdleCallback ?? window.clearTimeout;
    const handle = idle(() => void start(), { timeout: 1200 });

    return () => {
      cancelled = true;
      cancelIdle(handle);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointermove", onPointer);
      scene?.dispose();
    };
    // The scene is built once per set of screens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screensKey, phone]);

  return (
    <div ref={box} className={cn("lp-scene relative", className)} role="img" aria-label={alt}>
      <span aria-hidden="true" className="lp-scene-glow" />
      <canvas
        ref={canvas}
        aria-hidden="true"
        className={cn(
          "absolute inset-0 size-full transition-opacity duration-700",
          state === "ready" ? "opacity-100" : "opacity-0",
        )}
      />
      {state === "failed" ? (
        <div className="absolute inset-x-[6%] top-[12%] overflow-hidden rounded-xl bg-[#05070c] p-1.5 shadow-2xl ring-1 ring-white/10">
          <img src={screens[0]} alt="" className="w-full rounded-lg" decoding="async" />
        </div>
      ) : null}
      {state === "ready"
        ? chips.map((c, i) => (
            <div
              key={c.label}
              ref={(n) => {
                chipRefs.current[i] = n;
              }}
              aria-hidden="true"
              className="lp-chip pointer-events-none absolute top-0 left-0 opacity-0 will-change-transform"
              data-tone={c.tone ?? "blue"}
            >
              <span className="lp-chip-icon">{c.icon}</span>
              <span className="min-w-0">
                <span className="block text-[11px] leading-4 whitespace-nowrap text-white/60">{c.label}</span>
                <span className="block text-sm leading-5 font-bold whitespace-nowrap text-white">
                  {c.value}
                </span>
              </span>
            </div>
          ))
        : null}
    </div>
  );
}
