import { ImageResponse } from "next/og";
import { SITE_NAME, SITE_URL } from "./site";

/**
 * Open Graph cards in the "Reef" look of the landing hero (globals.css, as hex, since Satori has no oklch or CSS
 * variables): a framed coral panel with the sea chart printed across it as a two-ink halftone, Instrument Serif
 * headline in cream. Green stays reserved for "live". The chart is the hero's painter ported to SVG paths.
 */
export const OG_SIZE = { width: 1200, height: 630 };
export const OG_TYPE = "image/png";

const C = { paper: "#fffcf9", ink: "#141619", coral: "#cf5331", cream: "#fff9f1", inkA: "#b23b20", inkB: "#892315", live: "#4ade80" };
const FRAME = 20;
const PANEL = { w: OG_SIZE.width - FRAME * 2, h: OG_SIZE.height - FRAME * 2 };

type Font = { name: string; data: ArrayBuffer; weight: 400 | 500 | 700; style: "normal" };
let fontsP: Promise<Font[]> | null = null;

/** Schibsted Grotesk (the site's sans) and Instrument Serif (its headlines) from Google Fonts, once per instance. Falls back to Satori's bundled font. */
function fonts() {
  const faces = [
    ["Schibsted Grotesk", "Schibsted+Grotesk:wght@500", 500],
    ["Schibsted Grotesk", "Schibsted+Grotesk:wght@700", 700],
    ["Instrument Serif", "Instrument+Serif", 400],
  ] as const;
  fontsP ??= Promise.all(
    faces.map(async ([name, family, weight]) => {
      const css = await fetch(`https://fonts.googleapis.com/css2?family=${family}`).then((r) => r.text());
      const url = css.match(/src: url\((.+?)\) format\('(?:truetype|opentype)'\)/)?.[1];
      if (!url) throw new Error("no ttf in font css");
      return { name, data: await fetch(url).then((r) => r.arrayBuffer()), weight, style: "normal" as const };
    }),
  ).catch(() => {
    fontsP = null; // retry on the next render rather than caching the failure
    return [];
  });
  return fontsP;
}

const pool = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) => Math.exp(-2.2 * (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2));
const n1 = (n: number) => Math.round(n * 10) / 10;

/** The hero's sea chart (components/halftone.tsx) as three SVG paths: first-ink dots, deep-ink dots, contour lines. */
function chart(w: number, h: number) {
  const cx = w * 0.5;
  const cy = h * 1.02;
  const ring = Math.max(w, h) / 22;
  const wobble = (a: number) => 1 + 0.08 * Math.sin(3 * a + 0.4) + 0.05 * Math.sin(7 * a + 1);
  const depthAt = (x: number, y: number) => 0.55 + 0.45 * Math.min(1, pool(x, y, 0, 0, w * 0.45, h * 0.9) + pool(x, y, w, h * 0.15, w * 0.45, h * 0.9) + 0.6 * pool(x, y, w * 0.5, h, w * 0.6, h * 0.5));
  // The water clears around the headline.
  const clearing = (x: number, y: number) => 1 - 0.95 * pool(x, y, w * 0.4, h * 0.5, w * 0.62, h * 0.5);
  const field = (x: number, y: number) => {
    const a = Math.atan2(y - cy, (x - cx) / 1.5);
    const d = (Math.hypot((x - cx) / 1.5, y - cy) * wobble(a)) / ring;
    const band = 0.5 + 0.5 * Math.cos(d * Math.PI * 2);
    return depthAt(x, y) * (0.3 + 0.7 * band ** 2) * clearing(x, y);
  };
  const dots = (step: number, ink: (x: number, y: number) => number, angle: number) => {
    const rMax = step * 0.6;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const reach = Math.hypot(w, h);
    let d = "";
    for (let v = -reach; v < reach; v += step) {
      for (let u = -reach; u < reach; u += step) {
        const x = w / 2 + u * cos - v * sin;
        const y = h / 2 + u * sin + v * cos;
        if (x < -step || y < -step || x > w + step || y > h + step) continue;
        const k = ink(x, y);
        if (k < 0.05) continue;
        const r = n1(rMax * Math.sqrt(Math.min(1, k)) * 10) / 10;
        d += `M${n1(x - r)} ${n1(y)}a${r} ${r} 0 1 0 ${n1(r * 2)} 0a${r} ${r} 0 1 0 ${n1(-r * 2)} 0`;
      }
    }
    return d;
  };
  const first = dots(6, field, Math.PI / 12);
  const second = dots(7.5, (x, y) => Math.max(0, field(x, y) - 0.5) * 2.2, Math.PI / 4);
  let lines = "";
  const far = Math.hypot(w, h) * 1.6;
  for (let n = 1; n < 80; n++) {
    const r0 = (n - 0.5) * ring;
    if (r0 > far) break;
    for (let i = 0; i <= 120; i++) {
      const a = (i / 120) * Math.PI * 2;
      const r = r0 / wobble(a);
      lines += `${i ? "L" : "M"}${n1(cx + Math.cos(a) * r * 1.5)} ${n1(cy + Math.sin(a) * r)}`;
    }
  }
  return { first, second, lines };
}

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

export type OgCardProps = {
  /** Small label top-right, e.g. "Remote job". */
  eyebrow?: string;
  title: string;
  subtitle?: string | null;
  /** Bottom row of short facts, e.g. ["Remote · Worldwide", "$140k–$180k"]. */
  facts?: (string | null | undefined | false)[];
  /** A green "live" line, e.g. "1,204 open now". Only for live counts. */
  live?: string | null;
  /** Letter tile beside the title, e.g. a company initial. */
  badge?: string | null;
};

function Mark({ size = 44 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24">
      <rect width="24" height="24" rx="6" fill={C.cream} />
      <path d="M6 15.5c2.5-4.5 6.5-7 12-7.5-2 1.6-3.2 3.4-3.6 5.5 1.3.2 2.5.7 3.6 1.5-4.4.9-8.4 1.1-12 .5Z" fill={C.coral} />
    </svg>
  );
}

let chartCache: ReturnType<typeof chart> | null = null;

const PILL = "rgba(60, 14, 4, 0.28)";

export function OgCard({ eyebrow, title, subtitle, facts = [], live, badge }: OgCardProps) {
  const t = clip(title, 110);
  const size = t.length > 70 ? 66 : t.length > 40 ? 86 : 106;
  const shown = facts.filter((f): f is string => !!f).slice(0, 4);
  const host = SITE_URL.replace(/^https?:\/\//, "");
  const { first, second, lines } = (chartCache ??= chart(PANEL.w, PANEL.h));
  const shadow = "0 2px 3px rgba(70, 20, 8, 0.35)";
  return (
    <div tw="flex h-full w-full" style={{ background: C.paper, padding: FRAME, fontFamily: "Schibsted Grotesk" }}>
      <div tw="relative flex h-full w-full flex-col justify-between overflow-hidden px-[56px] py-[40px]" style={{ background: C.coral, color: C.cream, borderRadius: 28 }}>
        <svg width={PANEL.w} height={PANEL.h} viewBox={`0 0 ${PANEL.w} ${PANEL.h}`} style={{ position: "absolute", left: 0, top: 0 }}>
          <path d={lines} fill="none" stroke={C.inkB} strokeWidth={0.8} strokeOpacity={0.4} />
          <path d={first} fill={C.inkA} />
          <path d={second} fill={C.inkB} fillOpacity={0.9} />
        </svg>

        <div tw="flex w-full items-center justify-between">
          <div tw="flex items-center text-[32px] font-bold" style={{ letterSpacing: -0.5, textShadow: shadow }}>
            <Mark size={42} />
            <span tw="ml-3">{SITE_NAME}</span>
          </div>
          {eyebrow && (
            <div tw="flex rounded-full px-5 py-2 text-[22px] font-medium" style={{ background: PILL }}>
              {eyebrow}
            </div>
          )}
        </div>

        <div tw="flex flex-col items-start" style={{ maxWidth: 980 }}>
          {badge && (
            <div tw="mb-7 flex h-[92px] w-[92px] items-center justify-center rounded-[24px] text-[54px] font-bold" style={{ background: C.cream, color: C.coral }}>
              {badge.slice(0, 1).toUpperCase()}
            </div>
          )}
          <div tw="flex" style={{ fontFamily: "Instrument Serif", fontWeight: 400, fontSize: size, lineHeight: 0.98, letterSpacing: -size * 0.02, textShadow: shadow }}>
            {t}
          </div>
          {subtitle && (
            <div tw="mt-6 flex text-[28px] font-medium" style={{ lineHeight: 1.3, maxWidth: 900, textShadow: shadow }}>
              {clip(subtitle, 110)}
            </div>
          )}
        </div>

        <div tw="flex w-full items-center justify-between text-[22px] font-medium">
          <div tw="flex items-center">
          {live && (
            <div tw="mr-3 flex items-center rounded-full px-5 py-2" style={{ background: PILL }}>
              <div tw="mr-3 flex h-[12px] w-[12px] rounded-full" style={{ background: C.live }} />
              {live}
            </div>
          )}
          {shown.map((f) => (
            <div key={f} tw="mr-3 flex rounded-full px-5 py-2" style={{ background: PILL }}>
              {f}
            </div>
          ))}
          </div>
          <div tw="flex font-bold" style={{ textShadow: shadow }}>{host}</div>
        </div>
      </div>
    </div>
  );
}

export async function ogImage(props: OgCardProps) {
  return new ImageResponse(<OgCard {...props} />, { ...OG_SIZE, fonts: await fonts() });
}
