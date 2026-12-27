"use client";

import { useEffect, useRef } from "react";
import { BedDouble, ConciergeBell, TrendingUp } from "@/components/icons";

export type Hero3DLabels = {
  shotAlt: string;
  guestAlt: string;
  occupancy: string;
  occupancyValue: string;
  arrivals: string;
  arrivalsValue: string;
  order: string;
  orderBody: string;
};

/**
 * The home page hero as a small 3D scene: the real dashboard on a laptop, the guest's room page
 * on a phone and three live cards floating at different depths above a brass floor.
 *
 * Pure CSS 3D (no WebGL, nothing to download beyond the two screenshots). The scene leans toward
 * the pointer, settles flat as the page scrolls and breathes slowly when idle. Sizes and depths
 * are in container units, so the scene keeps its proportions from a phone to a wide screen.
 * With "reduce motion" the scene stays still in its resting pose.
 */
export function Hero3D({ labels }: { labels: Hero3DLabels }) {
  const wrap = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = wrap.current;
    const st = stage.current;
    if (!el || !st) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    // In right-to-left pages the laptop turns the other way, toward the text.
    const dir = getComputedStyle(el).direction === "rtl" ? -1 : 1;
    const target = { x: 0, y: 0 };
    const pose = { x: 0, y: 0, s: 0 };
    let visible = true;
    let frame = 0;
    const t0 = performance.now();

    const onPointer = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      target.x = (e.clientX / window.innerWidth) * 2 - 1;
      target.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    const tick = (now: number) => {
      frame = 0;
      if (!visible) return;
      const r = el.getBoundingClientRect();
      // 0 while the hero fills the screen, 1 once it has scrolled away.
      const scroll = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height)));
      const k = 0.06;
      pose.x += (target.x - pose.x) * k;
      pose.y += (target.y - pose.y) * k;
      pose.s += (scroll - pose.s) * 0.12;
      const idle = Math.sin((now - t0) / 2600);
      const rx = 11 - pose.s * 9 - pose.y * 6 + idle * 0.8;
      const ry = dir * (-17 + pose.s * 12) + pose.x * 9 + idle * 1.4;
      const z = -pose.s * 18;
      st.style.transform = `translateZ(${z}cqw) rotateX(${rx}deg) rotateY(${ry}deg)`;
      el.style.setProperty("--hero-shift", String(pose.x.toFixed(3)));
      frame = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !frame) frame = requestAnimationFrame(tick);
    });
    io.observe(el);
    window.addEventListener("pointermove", onPointer, { passive: true });
    frame = requestAnimationFrame(tick);
    return () => {
      io.disconnect();
      window.removeEventListener("pointermove", onPointer);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div ref={wrap} className="hero3d relative mx-auto w-[84%] max-w-xl max-sm:-mb-10 sm:w-full lg:me-0">
      <div className="hero3d-viewport">
        <div ref={stage} className="hero3d-stage">
          {/* Brass floor grid, with the scene's soft shadow on it. */}
          <div aria-hidden="true" className="hero3d-floor" />
          <div aria-hidden="true" className="hero3d-shadow" />

          {/* Laptop: the screen stands, the keyboard deck lies toward the viewer. */}
          <div className="hero3d-laptop">
            <div className="hero3d-screen">
              <img
                src="/landing/home-960.webp"
                srcSet="/landing/home-960.webp 960w, /landing/home-1600.webp 1600w"
                sizes="(min-width: 1024px) 560px, 90vw"
                alt={labels.shotAlt}
                fetchPriority="high"
                decoding="async"
                width={1600}
                height={1000}
              />
              <span aria-hidden="true" className="hero3d-glare" />
            </div>
            <div aria-hidden="true" className="hero3d-deck" />
          </div>

          {/* Guest phone, in front of the laptop. */}
          <div className="hero3d-phone">
            <img
              src="/landing/guest-360.webp"
              srcSet="/landing/guest-360.webp 360w, /landing/guest-520.webp 520w"
              sizes="160px"
              alt={labels.guestAlt}
              decoding="async"
              width={360}
              height={612}
            />
            <span aria-hidden="true" className="hero3d-glare" />
          </div>

          {/* Live cards, floating at three depths. */}
          <div aria-hidden="true" className="hero3d-card hero3d-card-occ">
            <span className="hero3d-ring">
              <TrendingUp className="size-[1em]" />
            </span>
            <span>
              <span className="hero3d-card-label">{labels.occupancy}</span>
              <span className="hero3d-card-value">{labels.occupancyValue}</span>
            </span>
          </div>
          <div aria-hidden="true" className="hero3d-card hero3d-card-arr">
            <span className="hero3d-ring">
              <BedDouble className="size-[1em]" />
            </span>
            <span>
              <span className="hero3d-card-label">{labels.arrivals}</span>
              <span className="hero3d-card-value">{labels.arrivalsValue}</span>
            </span>
          </div>
          <div aria-hidden="true" className="hero3d-card hero3d-card-order">
            <span className="hero3d-ring hero3d-ring-brass">
              <ConciergeBell className="size-[1em]" />
            </span>
            <span>
              <span className="hero3d-card-label">{labels.order}</span>
              <span className="hero3d-card-body">{labels.orderBody}</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
