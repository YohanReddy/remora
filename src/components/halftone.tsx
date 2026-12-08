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
    // Text drawn on canvas needs the web font, which may arrive after first paint.
    document.fonts?.ready.then(paint);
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

/**
 * The sea chart as a two-ink halftone filling the hero panel: depth rings spread
 * up from the bottom centre (where the live feed surfaces), deeper water printed
 * again in the second ink, contours in the channels between bands, and soundings
 * (real counts from the board) scattered like depths on a chart. The water
 * clears around the centred headline.
 */
function chartPainter(soundings: number[]) {
  return (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    const small = w < 700;
    const step = small ? 5 : 6;
    const cx = w * 0.5;
    const cy = h * 1.02;
    const ring = Math.max(w, h) / (small ? 14 : 22); // spacing between depth bands

    const wobble = (a: number) => 1 + 0.08 * Math.sin(3 * a + 0.4) + 0.05 * Math.sin(7 * a + 1);
    const depthAt = (x: number, y: number) =>
      0.55 + 0.45 * Math.min(1, pool(x, y, 0, 0, w * 0.45, h * 0.9) + pool(x, y, w, h * 0.15, w * 0.45, h * 0.9) + 0.6 * pool(x, y, w * 0.5, h, w * 0.6, h * 0.5));
    const clearing = (x: number, y: number) => 1 - 0.92 * pool(x, y, cx, h * 0.3, small ? w * 1.2 : Math.min(w * 0.85, 900), small ? h * 0.75 : h * 0.62);
    const field = (x: number, y: number) => {
      const a = Math.atan2(y - cy, (x - cx) / 1.5);
      const d = (Math.hypot((x - cx) / 1.5, y - cy) * wobble(a)) / ring;
      const band = 0.5 + 0.5 * Math.cos(d * Math.PI * 2);
      return depthAt(x, y) * (0.3 + 0.7 * band ** 2) * clearing(x, y);
    };

    const tint = ctx.fillStyle;
    const deep = getComputedStyle(ctx.canvas).getPropertyValue("--chart-deep").trim() || tint;

    // First ink: the whole field.
    screen(ctx, w, h, step, field, Math.PI / 12);
    // Second ink: only the deepest water, on a 45° screen, so pools gain a darker core.
    ctx.fillStyle = deep;
    ctx.globalAlpha = 0.9;
    screen(ctx, w, h, step * 1.25, (x, y) => Math.max(0, field(x, y) - 0.5) * 2.2, Math.PI / 4);
    ctx.globalAlpha = 1;

    // Contours in the channels between bands; every fourth is a heavier index contour.
    ctx.strokeStyle = deep;
    const far = Math.hypot(w, h) * 1.6;
    for (let n = 1; n < 80; n++) {
      const r0 = (n - 0.5) * ring;
      if (r0 > far) break;
      ctx.beginPath();
      for (let i = 0; i <= 240; i++) {
        const a = (i / 240) * Math.PI * 2;
        const r = r0 / wobble(a);
        const x = cx + Math.cos(a) * r * 1.5;
        const y = cy + Math.sin(a) * r;
        if (i) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      ctx.lineWidth = n % 4 === 0 ? 1.2 : 0.6;
      ctx.globalAlpha = n % 4 === 0 ? 0.6 : 0.35;
      ctx.stroke();
    }

    // Soundings: small numbers where the water is deep enough to print them.
    if (soundings.length) {
      const font = getComputedStyle(document.documentElement).getPropertyValue("--font-geist-mono").trim() || "ui-monospace";
      ctx.font = `${small ? 9 : 10.5}px ${font}, ui-monospace, monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = tint;
      ctx.globalAlpha = 0.9;
      let seed = 7;
      const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      let placed = 0;
      for (let tries = 0; tries < 600 && placed < (small ? 6 : 16); tries++) {
        const x = rand() * w;
        const y = rand() * h * 0.7;
        if (field(x, y) < 0.3 || clearing(x, y) < 0.9) continue;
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

/**
 * The footer's big "remora" wordmark, printed as a halftone: the letters are
 * rasterised off-screen and sampled on a dot screen, with the same depth bands
 * as the hero chart running through them, so the type reads as water on a chart.
 */
function wordmarkPainter(word: string) {
  return (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    const family = getComputedStyle(ctx.canvas).fontFamily || "sans-serif";
    const mask = document.createElement("canvas");
    mask.width = Math.ceil(w);
    mask.height = Math.ceil(h);
    const m = mask.getContext("2d", { willReadFrequently: true });
    if (!m) return;
    // Fit the word to the box: measure at 100px, then scale to whichever side binds.
    m.font = `700 100px ${family}`;
    const box = m.measureText(word);
    const tw = box.actualBoundingBoxLeft + box.actualBoundingBoxRight;
    const th = box.actualBoundingBoxAscent + box.actualBoundingBoxDescent;
    const size = 100 * Math.min(w / tw, h / th);
    m.font = `700 ${size}px ${family}`;
    m.letterSpacing = `${-size * 0.04}px`;
    const fit = m.measureText(word);
    const x = (w - (fit.actualBoundingBoxLeft + fit.actualBoundingBoxRight)) / 2 + fit.actualBoundingBoxLeft;
    m.fillText(word, x, h - fit.actualBoundingBoxDescent);
    const alpha = m.getImageData(0, 0, mask.width, mask.height).data;
    const inText = (px: number, py: number) => {
      const ix = Math.round(px);
      const iy = Math.round(py);
      if (ix < 0 || iy < 0 || ix >= mask.width || iy >= mask.height) return 0;
      return alpha[(iy * mask.width + ix) * 4 + 3] / 255;
    };

    const step = w < 700 ? 4 : 6;
    const cx = w * 0.5;
    const cy = h * 1.6;
    const ring = Math.max(w, h) / 18;
    const band = (px: number, py: number) => 0.5 + 0.5 * Math.cos((Math.hypot((px - cx) / 1.5, py - cy) / ring) * Math.PI * 2);
    // Letters fill from the bottom up, like the hero's water: lighter toward the top.
    const field = (px: number, py: number) => inText(px, py) * (0.45 + 0.35 * band(px, py) + 0.35 * (py / h));

    const deep = getComputedStyle(ctx.canvas).getPropertyValue("--chart-deep").trim() || ctx.fillStyle;
    screen(ctx, w, h, step, field, Math.PI / 12);
    ctx.fillStyle = deep;
    ctx.globalAlpha = 0.9;
    screen(ctx, w, h, step * 1.25, (px, py) => Math.max(0, field(px, py) - 0.75) * 3, Math.PI / 4);
    ctx.globalAlpha = 1;
  };
}

export function HalftoneWordmark({ word, className }: { word: string; className?: string }) {
  const draw = useMemo(() => wordmarkPainter(word), [word]);
  const ref = useHalftone(draw);
  return <canvas ref={ref} aria-hidden className={className} />;
}
