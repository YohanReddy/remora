import { ImageResponse } from "next/og";
import { SITE_NAME, SITE_URL } from "./site";

/**
 * Open Graph cards, styled with Satori's Tailwind `tw` prop. Colours are the "Reef" light theme
 * (globals.css) as hex, since Satori has no oklch or CSS variables: warm paper, near-black ink,
 * coral for accents, green only for "live".
 */
export const OG_SIZE = { width: 1200, height: 630 };
export const OG_TYPE = "image/png";

const C = { paper: "#fffcf9", ink: "#141619", muted: "#6d6059", line: "#eae1da", wash: "#f9f2ec", coral: "#cf5331", coralInk: "#c44323", live: "#00b753" };

let fontsP: Promise<{ name: string; data: ArrayBuffer; weight: 500 | 700; style: "normal" }[]> | null = null;

/** Schibsted Grotesk (the site font) from Google Fonts, once per instance. Falls back to Satori's bundled font. */
function fonts() {
  fontsP ??= Promise.all(
    ([500, 700] as const).map(async (weight) => {
      const css = await fetch(`https://fonts.googleapis.com/css2?family=Schibsted+Grotesk:wght@${weight}`).then((r) => r.text());
      const url = css.match(/src: url\((.+?)\) format\('(?:truetype|opentype)'\)/)?.[1];
      if (!url) throw new Error("no ttf in font css");
      return { name: "Schibsted Grotesk", data: await fetch(url).then((r) => r.arrayBuffer()), weight, style: "normal" as const };
    }),
  ).catch(() => {
    fontsP = null; // retry on the next render rather than caching the failure
    return [];
  });
  return fontsP;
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
      <rect width="24" height="24" rx="6" fill={C.coral} />
      <path d="M6 15.5c2.5-4.5 6.5-7 12-7.5-2 1.6-3.2 3.4-3.6 5.5 1.3.2 2.5.7 3.6 1.5-4.4.9-8.4 1.1-12 .5Z" fill={C.paper} />
    </svg>
  );
}

export function OgCard({ eyebrow, title, subtitle, facts = [], live, badge }: OgCardProps) {
  const t = clip(title, 110);
  const size = t.length > 70 ? 56 : t.length > 40 ? 68 : 80;
  const shown = facts.filter((f): f is string => !!f).slice(0, 4);
  const host = SITE_URL.replace(/^https?:\/\//, "");
  return (
    <div tw="relative flex h-full w-full flex-col justify-between overflow-hidden px-[72px] py-[64px]" style={{ background: C.paper, color: C.ink, fontFamily: "Schibsted Grotesk" }}>
      {/* Sea-chart rings, top right: the hero's motif. */}
      <div tw="absolute flex" style={{ right: -260, top: -300, width: 820, height: 820 }}>
        {[820, 660, 500, 340, 180].map((d, i) => (
          <div key={d} tw="absolute flex rounded-full" style={{ width: d, height: d, left: (820 - d) / 2, top: (820 - d) / 2, border: `2px ${i % 2 ? "dashed" : "solid"} ${C.coral}`, opacity: 0.12 + i * 0.05 }} />
        ))}
      </div>
      <div tw="absolute bottom-0 left-0 flex w-full" style={{ height: 8, background: C.coral }} />

      <div tw="flex items-center justify-between">
        <div tw="flex items-center text-[34px] font-bold" style={{ letterSpacing: -0.5 }}>
          <Mark />
          <span tw="ml-4">{SITE_NAME}</span>
        </div>
        {eyebrow && (
          <div tw="flex rounded-full px-5 py-2 text-[22px] font-medium" style={{ background: C.wash, color: C.coralInk, border: `1px solid ${C.line}` }}>
            {eyebrow}
          </div>
        )}
      </div>

      <div tw="flex items-center">
        {badge && (
          <div tw="mr-8 flex h-[112px] w-[112px] shrink-0 items-center justify-center rounded-[28px] text-[60px] font-bold" style={{ background: C.ink, color: C.paper }}>
            {badge.slice(0, 1).toUpperCase()}
          </div>
        )}
        <div tw="flex flex-col" style={{ maxWidth: badge ? 900 : 1040 }}>
          <div tw="flex font-bold" style={{ fontSize: size, lineHeight: 1.04, letterSpacing: -size * 0.035 }}>
            {t}
          </div>
          {subtitle && (
            <div tw="mt-5 flex text-[30px]" style={{ color: C.muted, lineHeight: 1.3 }}>
              {clip(subtitle, 120)}
            </div>
          )}
        </div>
      </div>

      <div tw="flex items-center justify-between text-[24px] font-medium">
        <div tw="flex items-center">
          {live && (
            <div tw="mr-7 flex items-center" style={{ color: C.ink }}>
              <div tw="mr-3 flex h-[14px] w-[14px] rounded-full" style={{ background: C.live }} />
              {live}
            </div>
          )}
          {shown.map((f, i) => (
            <div key={f} tw="flex items-center" style={{ color: C.muted }}>
              {(i > 0 || live) && <span tw="mr-7" style={{ color: C.line }}>/</span>}
              <span tw="mr-7">{f}</span>
            </div>
          ))}
        </div>
        <div tw="flex" style={{ color: C.muted }}>
          {host}
        </div>
      </div>
    </div>
  );
}

export async function ogImage(props: OgCardProps) {
  return new ImageResponse(<OgCard {...props} />, { ...OG_SIZE, fonts: await fonts() });
}

/** The square brand mark, for icon.tsx / apple-icon.tsx. */
export function markImage(px: number) {
  return new ImageResponse(
    (
      <div tw="flex h-full w-full">
        <Mark size={px} />
      </div>
    ),
    { width: px, height: px },
  );
}
