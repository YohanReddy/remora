import React, { useLayoutEffect, useRef } from "react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { C, sans } from "./theme";

export const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
export const easeOut = Easing.bezier(0.16, 1, 0.3, 1);
export const easeIn = Easing.bezier(0.7, 0, 0.84, 0);
export const easeInOut = Easing.bezier(0.65, 0, 0.35, 1);

/** 0→1 over [start, start+dur] with an expo-out curve. */
export const prog = (f: number, start: number, dur: number, ease = easeOut) => interpolate(f, [start, start + dur], [0, 1], { ...clamp, easing: ease });

export const useSpring = (delay = 0, config: Parameters<typeof spring>[0]["config"] = { damping: 14, stiffness: 120, mass: 0.8 }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: f - delay, fps, config });
};

/** Blur + rise + fade in; optional blur-out exit. The reference's signature move. */
export const BlurIn: React.FC<{
  at?: number;
  dur?: number;
  out?: number;
  outDur?: number;
  y?: number;
  scaleFrom?: number;
  blur?: number;
  style?: React.CSSProperties;
  children: React.ReactNode;
}> = ({ at = 0, dur = 22, out, outDur = 14, y = 30, scaleFrom = 1.06, blur = 24, style, children }) => {
  const f = useCurrentFrame();
  const p = prog(f, at, dur);
  const o = out === undefined ? 0 : prog(f, out, outDur, easeIn);
  const opacity = p * (1 - o);
  const b = blur * (1 - p) + blur * o;
  const ty = y * (1 - p) - y * 0.8 * o;
  const s = scaleFrom + (1 - scaleFrom) * p + 0.04 * o;
  return (
    <span style={{ display: "inline-block", opacity, filter: `blur(${b}px)`, transform: `translateY(${ty}px) scale(${s})`, willChange: "transform, filter", ...style }}>
      {children}
    </span>
  );
};

/** Words that land one after another. */
export const Words: React.FC<{ text: string; at?: number; stagger?: number; out?: number; style?: React.CSSProperties; wordStyle?: (w: string, i: number) => React.CSSProperties | undefined }> = ({
  text,
  at = 0,
  stagger = 4,
  out,
  style,
  wordStyle,
}) => (
  <span style={style}>
    {text.split(" ").map((w, i) => (
      <React.Fragment key={i}>
        <BlurIn at={at + i * stagger} out={out === undefined ? undefined : out + i * 2} style={wordStyle?.(w, i)}>
          {w}
        </BlurIn>{" "}
      </React.Fragment>
    ))}
  </span>
);

/** True in the 9:16 cut. */
export const useV = () => {
  const { width, height } = useVideoConfig();
  return height > width;
};

export const Center: React.FC<{ style?: React.CSSProperties; children: React.ReactNode }> = ({ style, children }) => (
  <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", textAlign: "center", ...style }}>{children}</AbsoluteFill>
);

/** Night background with soft coral light pooling from below, like the reference's gradient glows. */
export const Night: React.FC<{ glow?: number; hue?: string; children?: React.ReactNode }> = ({ glow = 1, hue = C.coral, children }) => {
  const f = useCurrentFrame();
  const drift = Math.sin(f / 50) * 60;
  return (
    <AbsoluteFill style={{ background: C.night, overflow: "hidden" }}>
      <AbsoluteFill
        style={{
          opacity: 0.55 * glow,
          background: `radial-gradient(60% 55% at ${50 + drift / 20}% 115%, ${hue} 0%, rgba(237,107,66,0.25) 45%, transparent 75%)`,
        }}
      />
      <AbsoluteFill style={{ opacity: 0.35 * glow, background: `radial-gradient(40% 40% at ${85 - drift / 30}% 110%, #6b2a8a 0%, transparent 70%)` }} />
      {children}
    </AbsoluteFill>
  );
};

export const Paper: React.FC<{ children?: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <AbsoluteFill style={{ background: C.paper, overflow: "hidden", ...style }}>{children}</AbsoluteFill>
);

/** The Remora mark: coral tile with the sucker-fish silhouette. */
export const Mark: React.FC<{ size?: number; tile?: string; fish?: string }> = ({ size = 120, tile = C.coral, fish = C.paper }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" style={{ display: "block" }}>
    <rect width="24" height="24" rx="6" fill={tile} />
    <path d="M6 15.5c2.5-4.5 6.5-7 12-7.5-2 1.6-3.2 3.4-3.6 5.5 1.3.2 2.5.7 3.6 1.5-4.4.9-8.4 1.1-12 .5Z" fill={fish} />
  </svg>
);

export const LiveDot: React.FC<{ size?: number }> = ({ size = 18 }) => {
  const f = useCurrentFrame();
  const pulse = (f % 60) / 60;
  return (
    <span style={{ position: "relative", display: "inline-block", width: size, height: size, verticalAlign: "middle" }}>
      <span style={{ position: "absolute", inset: 0, borderRadius: 99, background: C.live, opacity: 1 - pulse, transform: `scale(${1 + pulse * 1.6})` }} />
      <span style={{ position: "absolute", inset: 0, borderRadius: 99, background: C.live }} />
    </span>
  );
};

export const Pill: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <span
    style={{
      display: "inline-flex",
      alignItems: "center",
      gap: 12,
      padding: "14px 26px",
      borderRadius: 999,
      fontFamily: sans,
      fontWeight: 600,
      fontSize: 30,
      background: C.paper,
      color: C.ink,
      boxShadow: "0 18px 50px -18px rgba(20,22,25,0.35), 0 0 0 1px rgba(20,22,25,0.06)",
      whiteSpace: "nowrap",
      ...style,
    }}
  >
    {children}
  </span>
);

/** A canvas redrawn every frame. */
export const FrameCanvas: React.FC<{ width?: number; height?: number; draw: (ctx: CanvasRenderingContext2D, f: number, w: number, h: number) => void; style?: React.CSSProperties }> = ({
  width,
  height,
  draw,
  style,
}) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const f = useCurrentFrame();
  const cfg = useVideoConfig();
  width ??= cfg.width;
  height ??= cfg.height;
  useLayoutEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);
    draw(ctx, f, width, height);
  }, [f, draw, width, height]);
  return <canvas ref={ref} width={width} height={height} style={{ position: "absolute", left: 0, top: 0, ...style }} />;
};

/** Dots on a rotated print screen; radius follows sqrt(ink) so area tracks tone (same as the site's halftone.tsx). */
export function screen(ctx: CanvasRenderingContext2D, w: number, h: number, step: number, field: (x: number, y: number) => number, angle = Math.PI / 12, rScale = 0.6) {
  const rMax = step * rScale;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const reach = Math.hypot(w, h) / 2 + step;
  ctx.beginPath();
  for (let v = -reach; v < reach; v += step) {
    for (let u = -reach; u < reach; u += step) {
      const x = w / 2 + u * cos - v * sin;
      const y = h / 2 + u * sin + v * cos;
      if (x < -step || y < -step || x > w + step || y > h + step) continue;
      const ink = field(x, y);
      if (ink < 0.05) continue;
      const r = rMax * Math.sqrt(Math.min(1, ink));
      ctx.moveTo(x + r, y);
      ctx.arc(x, y, r, 0, Math.PI * 2);
    }
  }
  ctx.fill();
}

export const pool = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) => Math.exp(-2.2 * (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2));

/** Sea-chart depth rings spreading from (cx, cy), drifting outward with time t. */
export const seaChart =
  (cx: number, cy: number, ring: number, t: number, clear?: (x: number, y: number) => number) =>
  (x: number, y: number) => {
    const a = Math.atan2(y - cy, (x - cx) / 1.4);
    const wob = 1 + 0.08 * Math.sin(3 * a + 0.4 + t * 0.3) + 0.05 * Math.sin(7 * a + 1);
    const d = (Math.hypot((x - cx) / 1.4, y - cy) * wob) / ring - t;
    const band = 0.5 + 0.5 * Math.cos(d * Math.PI * 2);
    return (0.25 + 0.75 * band ** 2) * (clear ? clear(x, y) : 1);
  };

/**
 * The landing hero: a framed coral panel with the sea chart printed in two tonal inks, so cream
 * type always reads on it. `reveal` (0..1) grows the print out from the centre.
 */
export const HeroPanel: React.FC<{ cy?: number; ring?: number; speed?: number; reveal?: number; inset?: number; children?: React.ReactNode }> = ({
  cy = 1.02,
  ring = 90,
  speed = 50,
  reveal = 1,
  inset = 18,
  children,
}) => {
  const { width: W, height: H } = useVideoConfig();
  const draw = React.useCallback(
    (ctx: CanvasRenderingContext2D, fr: number, w: number, h: number) => {
      const reach = reveal * Math.hypot(w, h);
      const field = seaChart(w / 2, h * cy, ring, fr / speed, (x, y) => {
        const d = Math.hypot(x - w / 2, y - h * cy);
        return d < reach ? 1 : Math.max(0, 1 - (d - reach) / 140);
      });
      ctx.fillStyle = C.panelInk;
      screen(ctx, w, h, 11, field);
      ctx.fillStyle = C.panelDeep;
      ctx.globalAlpha = 0.7;
      screen(ctx, w, h, 14, (x, y) => Math.max(0, field(x, y) - 0.55) * 2.2, Math.PI / 4);
      ctx.globalAlpha = 1;
    },
    [cy, ring, speed, reveal],
  );
  return (
    <AbsoluteFill style={{ background: C.paper }}>
      <div style={{ position: "absolute", inset, borderRadius: inset ? 40 : 0, overflow: "hidden", background: C.panel, color: C.heroFg, textShadow: C.heroShadow }}>
        <FrameCanvas width={W - inset * 2} height={H - inset * 2} draw={draw} />
        {children}
      </div>
    </AbsoluteFill>
  );
};
