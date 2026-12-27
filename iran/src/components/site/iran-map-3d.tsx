"use client";

import { useEffect, useRef } from "react";

type MapData = {
  w: number;
  h: number;
  step: number;
  /** Flat list of x, y pairs (one dot per ~12 km cell), in map units 0..w. */
  dots: number[];
  cities: Record<string, [number, number]>;
};

/** Cities lit on the map; Tehran is the hub the others link to. */
const CITIES = ["tehran", "tabriz", "mashhad", "isfahan", "shiraz", "kish"] as const;
export type IranCity = (typeof CITIES)[number];

/**
 * Iran as a field of dots lying in perspective, like a table seen from the side: light waves
 * spread from Tehran, arcs fly to five cities and a column of light stands over each one.
 * Drawn on a canvas with its own small 3D projection; the map tilts with the pointer and only
 * animates while it is on screen. The dots (public/landing/iran-dots.json, Natural Earth, public
 * domain) load when the map comes near the screen. "Reduce motion" draws one still frame.
 */
export function IranMap3D({ cityNames, label }: { cityNames: Record<IranCity, string>; label: string }) {
  const box = useRef<HTMLDivElement>(null);
  const cnv = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = box.current;
    const canvas = cnv.current;
    if (!el || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const rtl = getComputedStyle(el).direction === "rtl";
    const font = getComputedStyle(el).fontFamily;

    let data: MapData | null = null;
    let visible = false;
    let frame = 0;
    let W = 0;
    let H = 0;
    let dpr = 1;
    const target = { x: 0, y: 0 };
    const pose = { x: 0, y: 0 };
    const t0 = performance.now();

    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = el.clientWidth;
      H = Math.round(W * 0.74);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.height = `${H}px`;
      if (still || !frame) draw(performance.now());
    };

    const draw = (now: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      if (!data) return;
      const time = still ? 6 : (now - t0) / 1000;
      pose.x += (target.x - pose.x) * 0.05;
      pose.y += (target.y - pose.y) * 0.05;

      const s = W / 1250;
      const cx = data.w / 2;
      const cy = data.h / 2;
      const tilt = ((54 + pose.y * 6) * Math.PI) / 180;
      const yaw = ((pose.x * 7 + Math.sin(time / 5) * 2) * Math.PI) / 180;
      const ct = Math.cos(tilt);
      const st = Math.sin(tilt);
      const cyw = Math.cos(yaw);
      const syw = Math.sin(yaw);
      const F = 1150;
      const ox = W / 2;
      const oy = H * 0.46;
      // Map units (x, y on the map, z up from it) to screen pixels and a depth scale.
      const project = (x: number, y: number, z: number) => {
        const dx = x - cx;
        const dy = y - cy;
        const rx = dx * cyw - dy * syw;
        const ry = dx * syw + dy * cyw;
        const y2 = ry * ct - z * st;
        const z2 = ry * st + z * ct;
        const k = F / (F - z2);
        return { x: ox + rx * k * s, y: oy + y2 * k * s, k };
      };

      const hub = data.cities.tehran;
      const wave = (time * 210) % 1500;
      const r = Math.max(1.6, 2.7 * s);
      const dots = data.dots;
      for (let i = 0; i < dots.length; i += 2) {
        const x = dots[i];
        const y = dots[i + 1];
        const d = Math.hypot(x - hub[0], y - hub[1]);
        const w = Math.exp(-((d - wave) ** 2) / 7000);
        const p = project(x, y, w * 10);
        const a = 0.34 + 0.26 * Math.max(0, 1 - d / 900) + w * 0.5;
        ctx.fillStyle = w > 0.25 ? `rgba(236,205,140,${a})` : `rgba(214,224,245,${a})`;
        const rr = r * p.k;
        ctx.fillRect(p.x - rr / 2, p.y - rr / 2, rr, rr);
      }

      // Arcs from Tehran, with a pulse travelling along each.
      CITIES.forEach((name, ci) => {
        if (name === "tehran" || !data) return;
        const c = data.cities[name];
        const lift = Math.hypot(c[0] - hub[0], c[1] - hub[1]) * 0.3;
        ctx.beginPath();
        for (let j = 0; j <= 40; j++) {
          const u = j / 40;
          const p = project(
            hub[0] + (c[0] - hub[0]) * u,
            hub[1] + (c[1] - hub[1]) * u,
            Math.sin(u * Math.PI) * lift,
          );
          if (j === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
        ctx.strokeStyle = "rgba(236,205,140,0.38)";
        ctx.lineWidth = Math.max(1, 1.3 * s);
        ctx.stroke();
        const u = (time / 2.4 + ci * 0.21) % 1;
        const p = project(
          hub[0] + (c[0] - hub[0]) * u,
          hub[1] + (c[1] - hub[1]) * u,
          Math.sin(u * Math.PI) * lift,
        );
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 9 * s * p.k);
        g.addColorStop(0, "rgba(255,236,190,0.95)");
        g.addColorStop(1, "rgba(255,236,190,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 9 * s * p.k, 0, Math.PI * 2);
        ctx.fill();
      });

      // A column of light over each city, with its name on top.
      ctx.font = `700 ${Math.max(11, Math.round(15 * s))}px ${font}`;
      ctx.textAlign = "center";
      ctx.direction = rtl ? "rtl" : "ltr";
      CITIES.forEach((name, ci) => {
        if (!data) return;
        const c = data.cities[name];
        const h = name === "tehran" ? 120 : 70;
        const base = project(c[0], c[1], 0);
        const top = project(c[0], c[1], h);
        const lg = ctx.createLinearGradient(base.x, base.y, top.x, top.y);
        lg.addColorStop(0, "rgba(236,205,140,0.9)");
        lg.addColorStop(1, "rgba(236,205,140,0)");
        ctx.strokeStyle = lg;
        ctx.lineWidth = Math.max(2, 3.2 * s * base.k);
        ctx.beginPath();
        ctx.moveTo(base.x, base.y);
        ctx.lineTo(top.x, top.y);
        ctx.stroke();
        const pulse = 0.5 + 0.5 * Math.sin(time * 2.2 + ci);
        const gr = (14 + pulse * 10) * s * base.k;
        const g = ctx.createRadialGradient(base.x, base.y, 0, base.x, base.y, gr);
        g.addColorStop(0, "rgba(255,226,160,0.95)");
        g.addColorStop(0.35, "rgba(236,190,110,0.45)");
        g.addColorStop(1, "rgba(236,190,110,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(base.x, base.y, gr, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.92)";
        ctx.fillText(cityNames[name], top.x, top.y - 6 * s);
      });
    };

    const tick = (now: number) => {
      frame = 0;
      if (!visible) return;
      draw(now);
      frame = requestAnimationFrame(tick);
    };
    const start = () => {
      if (still) draw(performance.now());
      else if (visible && !frame) frame = requestAnimationFrame(tick);
    };

    let requested = false;
    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (visible && !requested) {
          requested = true;
          fetch("/landing/iran-dots.json")
            .then((res) => res.json() as Promise<MapData>)
            .then((d) => {
              data = d;
              start();
            })
            .catch(() => {});
        }
        start();
      },
      { rootMargin: "200px" },
    );
    const onPointer = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const b = el.getBoundingClientRect();
      target.x = Math.max(-1, Math.min(1, ((e.clientX - b.left) / b.width) * 2 - 1));
      target.y = Math.max(-1, Math.min(1, ((e.clientY - b.top) / b.height) * 2 - 1));
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    io.observe(el);
    if (!still) window.addEventListener("pointermove", onPointer, { passive: true });
    resize();
    return () => {
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("pointermove", onPointer);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [cityNames]);

  return (
    <div ref={box} className="iran3d relative w-full">
      <canvas ref={cnv} role="img" aria-label={label} />
    </div>
  );
}
