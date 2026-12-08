"use client";
import { useEffect, useMemo, useRef } from "react";

/**
 * Print-style halftones drawn on canvas, in the coral tint (CSS `color` on the
 * canvas). Nothing is downloaded: each one is a field function sampled on a dot
 * screen, redrawn on resize and when the theme flips.
 */

type Field = (x: number, y: number, w: number, h: number) => number; // 0..1 ink

function useHalftone(draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let frame = 0;
    const paint = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const { width: w, height: h } = canvas.getBoundingClientRect();
        if (!w || !h) return;
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);
        ctx.fillStyle = getComputedStyle(canvas).color;
        draw(ctx, w, h);
      });
    };
    paint();
    const ro = new ResizeObserver(paint);
    ro.observe(canvas);
    // Theme toggles swap the class on <html>; the tint colour changes with it.
    const mo = new MutationObserver(paint);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      mo.disconnect();
    };
  }, [draw]);
  return ref;
}

/**
 * Dots on a screen turned to `angle` (print screens sit at 15° or 45° so the rows
 * don't read as a grid). Radius follows the square root of ink, so area tracks tone.
 */
function screen(ctx: CanvasRenderingContext2D, w: number, h: number, step: number, field: Field, angle = 0) {
  const rMax = step * 0.6;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const reach = Math.hypot(w, h);
  ctx.beginPath();
  for (let v = -reach; v < reach; v += step) {
    for (let u = -reach; u < reach; u += step) {
      const x = w / 2 + u * cos - v * sin;
      const y = h / 2 + u * sin + v * cos;
      if (x < -step || y < -step || x > w + step || y > h + step) continue;
      const ink = field(x, y, w, h);
      if (ink < 0.05) continue;
      const r = rMax * Math.sqrt(Math.min(1, ink));
      ctx.moveTo(x + r, y);
      ctx.arc(x, y, r, 0, Math.PI * 2);
    }
  }
  ctx.fill();
}

const pool = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) => Math.exp(-2.2 * (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2));

/** Same width as the page's max-w-6xl container, so the chart can keep the headline clear. */
const CONTENT = 1152;

/**
 * The sea chart as a two-ink halftone: coral pools in a 15° dot screen, deeper
 * water printed again in the darker ink, depth contours drawn in the clear
 * channels between bands, and soundings (real counts from the board) scattered
 * like depths on a chart. The water thins out behind the headline.
 */
function chartPainter(soundings: number[]) {
  return (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    const small = w < 700;
    const step = small ? 5 : 6.5;
    const cx = w * 0.84;
    const cy = h * 0.2;
    const ring = Math.max(w, h) / (small ? 16 : 26); // spacing between depth bands
    const left = Math.max(16, (w - CONTENT) / 2 + 16);
    const textX = left + Math.min(w - 32, CONTENT) * (small ? 0.5 : 0.27);

    const wobble = (a: number) => 1 + 0.1 * Math.sin(3 * a) + 0.06 * Math.sin(5 * a + 1);
    const depthAt = (x: number, y: number) => 0.95 * pool(x, y, w, 0, w * 0.55, h * 0.8) + 0.85 * pool(x, y, w * 0.08, h * 0.02, w * 0.5, h * 0.9) + 0.5 * pool(x, y, w * 0.55, h, w * 0.4, h * 0.55);
    const clearing = (x: number, y: number) => 1 - 0.9 * pool(x, y, textX, h * 0.5, small ? w * 1.1 : 720, h * 0.95);
    const field = (x: number, y: number) => {
      const a = Math.atan2(y - cy, (x - cx) / 1.15);
      const d = (Math.hypot((x - cx) / 1.15, y - cy) * wobble(a)) / ring;
      const band = 0.5 + 0.5 * Math.cos(d * Math.PI * 2);
      return Math.min(1, depthAt(x, y) * 1.15) * (0.35 + 0.65 * band ** 2) * clearing(x, y);
    };

    const tint = ctx.fillStyle;
    const deep = getComputedStyle(ctx.canvas).getPropertyValue("--tint-ink").trim() || tint;

    // First ink: the whole field.
    screen(ctx, w, h, step, field, Math.PI / 12);
    // Second ink: only the deepest water, on a 45° screen, so pools gain a darker core.
    ctx.fillStyle = deep;
    ctx.globalAlpha = 0.85;
    screen(ctx, w, h, step * 1.25, (x, y) => Math.max(0, field(x, y) - 0.55) * 2.2, Math.PI / 4);
    ctx.globalAlpha = 1;

    // Contours in the channels between bands; every fourth is a heavier index contour.
    ctx.strokeStyle = deep;
    for (let n = 1; n < 60; n++) {
      const r0 = (n - 0.5) * ring;
      if (r0 / 1.3 > Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy)) * 1.3) break;
      ctx.beginPath();
      for (let i = 0; i <= 180; i++) {
        const a = (i / 180) * Math.PI * 2;
        const r = r0 / wobble(a);
        const x = cx + Math.cos(a) * r * 1.15;
        const y = cy + Math.sin(a) * r;
        if (i) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      ctx.lineWidth = n % 4 === 0 ? 1.1 : 0.6;
      ctx.globalAlpha = n % 4 === 0 ? 0.55 : 0.3;
      ctx.stroke();
    }

    // Soundings: small numbers where the water is deep enough to print them.
    if (soundings.length) {
      const font = getComputedStyle(document.documentElement).getPropertyValue("--font-geist-mono").trim() || "ui-monospace";
      ctx.font = `${small ? 9 : 10}px ${font}, ui-monospace, monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = deep;
      ctx.globalAlpha = 0.75;
      let seed = 7;
      const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      let placed = 0;
      for (let tries = 0; tries < 400 && placed < (small ? 6 : 14); tries++) {
        const x = rand() * w;
        const y = rand() * h * 0.85;
        if (field(x, y) < 0.35 || clearing(x, y) < 0.85) continue;
        ctx.fillText(String(soundings[placed % soundings.length]), x, y);
        placed++;
      }
    }
    ctx.globalAlpha = 1;
  };
}

export function HalftoneChart({ className, soundings = [] }: { className?: string; soundings?: number[] }) {
  const key = soundings.join(",");
  // eslint-disable-next-line react-hooks/exhaustive-deps -- repaint only when the numbers change
  const draw = useMemo(() => chartPainter(soundings), [key]);
  const ref = useHalftone(draw);
  return <canvas ref={ref} aria-hidden className={className} />;
}
