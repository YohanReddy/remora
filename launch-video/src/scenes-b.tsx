import React, { useCallback } from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { BlurIn, Center, clamp, easeInOut, easeOut, FrameCanvas, LiveDot, Mark, Night, Paper, Pill, prog, screen, seaChart, useSpring, useV, Words, HeroPanel } from "./kit";
import { LAND } from "./landmask";
import { C, mono, sans, serif } from "./theme";

/* ───────────── 6. The product: the landing hero, with the live feed surfacing out of it ───────────── */
// The newest postings on www.remora.works on 12 Dec 2026, as the hero shows them.
const FEED = [
  { t: "Customs Associate", co: "Flexport", where: "Remote · United States", pay: "", ago: "3h ago", tile: "#0b2d4a" },
  { t: "Principal Product Manager", co: "Pair Team", where: "Remote · United States", pay: "$225k – $260k", ago: "4h ago", tile: "#1f6f62" },
  { t: "Recruiting Coordinator [contract]", co: "Anthropic", where: "Remote · United Kingdom", pay: "£101k", ago: "4h ago", tile: "#141619" },
  { t: "Principal, Enterprise Strategy & Executive Advisory", co: "Long Term Stock Exchange", where: "Remote · United States", pay: "$200k – $260k", ago: "5h ago", tile: "#141619" },
  { t: "Regional Alliance Manager, Mexico", co: "Okta", where: "Remote · Mexico", pay: "", ago: "5h ago", tile: "#2b4bd8" },
  { t: "Global Benefits Manager", co: "Zip", where: "Remote · United States", pay: "$140k – $170k", ago: "5h ago", tile: "#e0583a" },
  { t: "Senior Product Designer", co: "Cortex", where: "Remote", pay: "$190k – $210k", ago: "6h ago", tile: "#6b4fd8" },
  { t: "Solutions Architect, LATAM", co: "GitLab", where: "Remote · 13 countries", pay: "", ago: "6h ago", tile: "#e2432a" },
];
const POPULAR = ["Next.js", "AI engineer", "Design", "Worldwide", "Rust", "$150k+"];

const SearchBar: React.FC<{ width: number; compact?: boolean; caret?: boolean; pressed?: boolean; fill?: number }> = ({ width, compact, caret, pressed, fill = 0 }) => (
  <div
    style={{
      width,
      height: 96,
      borderRadius: 20,
      background: C.paper,
      color: C.ink,
      textShadow: "none",
      display: "flex",
      alignItems: "center",
      padding: "0 12px 0 30px",
      gap: 20,
      boxShadow: "0 20px 50px -18px rgba(70,20,8,0.55)",
      fontFamily: sans,
      fontSize: 30,
    }}
  >
    <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke={C.muted} strokeWidth="2.2" strokeLinecap="round">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
    <span style={{ flex: 1, color: C.muted, display: "flex", alignItems: "center", whiteSpace: "nowrap", overflow: "hidden" }}>
      {caret && <span style={{ width: 3, height: 36, background: C.ink, marginRight: 4 }} />}
      {compact ? "Role or skill" : "Role, skill or company"}
    </span>
    {!compact && <span style={{ fontFamily: mono, fontSize: 22, color: C.muted, border: `1.5px solid ${C.line}`, borderRadius: 8, padding: "2px 10px" }}>/</span>}
    <span style={{ width: 1.5, height: 48, background: C.line }} />
    <span style={{ color: C.ink, whiteSpace: "nowrap" }}>From anywhere ⌄</span>
    <span
      style={{
        position: "relative",
        overflow: "hidden",
        background: C.ink,
        color: C.paper,
        fontWeight: 600,
        borderRadius: 14,
        padding: "18px 30px",
        display: "flex",
        gap: 12,
        transform: `scale(${pressed ? 0.94 : 1})`,
      }}
    >
      <span style={{ position: "absolute", left: "50%", top: "50%", width: 30, height: 30, borderRadius: 99, background: C.coralInk, transform: `translate(-50%,-50%) scale(${fill * 12})` }} />
      <span style={{ position: "relative" }}>Search</span>
      <span style={{ position: "relative" }}>→</span>
    </span>
  </div>
);

export const Product: React.FC = () => {
  const f = useCurrentFrame();
  const v = useV();
  const { width: W } = useVideoConfig();
  const L = v
    ? { pill: 150, head: 240, headSize: 118, sub: 640, subSize: 38, bar: 760, barW: 980, pop: 890, win: 1000, winW: 1000, pan: -580 }
    : { pill: 100, head: 170, headSize: 132, sub: 455, subSize: 38, bar: 540, barW: 1120, pop: 668, win: 770, winW: 1200, pan: -420 };
  const pan = interpolate(f, [120, 185], [0, L.pan], { ...clamp, easing: easeInOut });
  const rise = prog(f, 40, 50);
  const spots = v
    ? [[800, 388], [800, 630], [790, 1080], [600, 1640]]
    : [[175, 390], [1700, 530], [175, 800], [1650, 950]];
  const chips: { at: number; node: React.ReactNode }[] = [
    { at: 175, node: <><LiveDot size={16} /> +99 new today</> },
    { at: 195, node: <span style={{ fontFamily: mono }}>$225k – $260k</span> },
    { at: 215, node: <>Open to Mexico</> },
    { at: 235, node: <>Remote · 13 countries</> },
  ];
  const col: React.CSSProperties = { position: "absolute", left: 0, width: "100%", textAlign: "center" };
  return (
    <HeroPanel ring={95} speed={45}>
      <AbsoluteFill style={{ transform: `translateY(${pan}px)` }}>
        <div style={{ ...col, top: L.pill }}>
          <BlurIn at={0} dur={14} style={{ display: "inline-flex", alignItems: "center", gap: 14, background: C.heroPill, borderRadius: 999, padding: "10px 24px", fontFamily: mono, fontSize: 26, textShadow: "none" }}>
            <LiveDot size={14} /> +99 today <span style={{ opacity: 0.8 }}>· swept 4m ago</span>
          </BlurIn>
        </div>
        <div style={{ ...col, top: L.head, fontFamily: serif, fontSize: L.headSize, lineHeight: 0.95, letterSpacing: -2.5 }}>
          <div style={{ maxWidth: v ? 960 : 1180, margin: "0 auto" }}>
            <Words text="Remote jobs, the hour they're posted." at={4} stagger={4} />
          </div>
        </div>
        <div style={{ ...col, top: L.sub, fontFamily: sans, fontWeight: 500, fontSize: L.subSize, letterSpacing: -0.5 }}>
          <div style={{ maxWidth: v ? 760 : undefined, margin: "0 auto" }}>
            <BlurIn at={28}>Straight from 819 company career pages. No reposts.</BlurIn>
          </div>
        </div>
        <div style={{ position: "absolute", top: L.bar, left: (W - 36 - L.barW) / 2, opacity: prog(f, 36, 16), transform: `translateY(${(1 - prog(f, 36, 22)) * 30}px)` }}>
          <SearchBar width={L.barW} compact={v} caret={f > 52 && f % 40 < 22} />
        </div>
        <div style={{ ...col, top: L.pop, display: "flex", justifyContent: "center", flexWrap: "wrap", gap: "8px 34px", fontFamily: sans, fontWeight: 500, fontSize: 30, padding: "0 60px", boxSizing: "border-box" }}>
          {POPULAR.map((p, i) => (
            <BlurIn key={p} at={46 + i * 2} style={{ textDecoration: "underline", textDecorationColor: "rgba(255,249,241,0.5)", textUnderlineOffset: 8 }}>
              {p}
            </BlurIn>
          ))}
        </div>
        {/* the app window, surfacing from the bottom of the panel */}
        <div
          style={{
            position: "absolute",
            top: L.win,
            left: (W - 36 - L.winW) / 2,
            width: L.winW,
            borderRadius: "26px 26px 0 0",
            background: C.paper,
            color: C.ink,
            textShadow: "none",
            boxShadow: "0 0 0 1.5px rgba(0,0,0,0.08), 0 40px 80px -20px rgba(60,20,10,0.5)",
            transform: `translateY(${(1 - rise) * 260}px)`,
            opacity: rise,
            overflow: "hidden",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "20px 30px", borderBottom: `1.5px solid ${C.line}` }}>
            {[0, 1, 2].map((d) => (
              <span key={d} style={{ width: 16, height: 16, borderRadius: 99, background: C.line }} />
            ))}
            <span style={{ flex: 1, textAlign: "center", fontFamily: mono, fontSize: 24, color: C.muted }}>Newest on company boards</span>
            <span style={{ fontFamily: mono, fontSize: 24, color: C.muted }}>all 6,508 →</span>
          </div>
          {FEED.map((j, i) => {
            const a = prog(f, 70 + i * 8, 24);
            return (
              <div key={j.t} style={{ display: "flex", alignItems: "center", gap: 24, padding: "22px 30px", borderTop: i ? `1.5px solid ${C.line}` : "none", opacity: a, transform: `translateY(${(1 - a) * 30}px)` }}>
                <div style={{ width: 60, height: 60, flexShrink: 0, borderRadius: 14, background: j.tile, color: C.paper, fontFamily: sans, fontWeight: 700, fontSize: 28, display: "grid", placeItems: "center" }}>{j.co[0]}</div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontFamily: sans, fontWeight: 600, fontSize: 32, letterSpacing: -0.5, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{j.t}</div>
                  <div style={{ fontFamily: sans, fontSize: 26, color: C.muted, marginTop: 4, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {j.co} · {j.where}
                    {j.pay && <span style={{ color: C.ink }}> · {j.pay}</span>}
                  </div>
                </div>
                <span style={{ flexShrink: 0, fontFamily: mono, fontSize: 24, color: C.muted }}>{j.ago}</span>
              </div>
            );
          })}
        </div>
      </AbsoluteFill>
      {chips.map((c, i) => {
        const s = prog(f, c.at, 22);
        const bob = Math.sin((f + i * 40) / 24) * 8;
        return (
          <div key={i} style={{ position: "absolute", left: spots[i][0], top: spots[i][1] + bob, transform: `translate(-50%, -50%) scale(${0.6 + 0.4 * s})`, opacity: s, filter: `blur(${(1 - s) * 10}px)`, textShadow: "none" }}>
            <Pill style={{ fontSize: 32 }}>{c.node}</Pill>
          </div>
        );
      })}
    </HeroPanel>
  );
};

/* ───────────── 7. Where you can actually work ───────────── */
const PLACES = ["India", "Brazil", "Germany", "the Philippines", "Nigeria", "Canada", "anywhere."];

export const Country: React.FC = () => {
  const f = useCurrentFrame();
  const v = useV();
  const per = 17;
  const start = 34;
  const i = Math.min(PLACES.length - 1, Math.max(0, Math.floor((f - start) / per)));
  const last = i === PLACES.length - 1;
  const word = PLACES[i];
  const local = f - (start + i * per);
  const pop = prog(local, 0, 9);
  return (
    <Night glow={0.8}>
      <Center>
        <div style={{ fontFamily: serif, fontSize: v ? 98 : 118, lineHeight: 1.08, color: C.cream, letterSpacing: -2 }}>
          <Words text="Remote jobs you can" at={2} stagger={4} />
          <br />
          <Words text="actually take from" at={14} stagger={4} />
        </div>
        <div style={{ height: 200, marginTop: 30, display: "grid", placeItems: "center" }}>
          {f >= start && (
            <span
              style={{
                display: "inline-block",
                fontFamily: last ? serif : sans,
                fontStyle: last ? "italic" : "normal",
                fontWeight: last ? 400 : 700,
                fontSize: last ? 150 : v ? 96 : 110,
                letterSpacing: last ? -2 : -4,
                color: last ? C.coral : C.ink,
                background: last ? "transparent" : C.coral,
                padding: last ? 0 : "8px 54px 18px",
                borderRadius: 999,
                transform: `scale(${(last ? 1.25 : 1.15) - (last ? 0.25 : 0.15) * pop}) translateY(${(1 - pop) * 30}px)`,
                filter: `blur(${(1 - pop) * 16}px)`,
                opacity: pop,
              }}
            >
              {word}
            </span>
          )}
        </div>
        <div style={{ marginTop: 18, fontFamily: sans, fontWeight: 500, fontSize: v ? 38 : 40, color: "rgba(244,238,230,0.88)", maxWidth: v ? 900 : undefined }}>
          <BlurIn at={start + 6 * per + 8}>Every posting's location rules, read into the countries you can apply from.</BlurIn>
        </div>
      </Center>
    </Night>
  );
};

/* ───────────── 8. Halftone globe of startups ───────────── */
const HQ: [number, number][] = [
  [37.77, -122.42], [40.71, -74.0], [51.5, -0.12], [52.52, 13.4], [12.97, 77.59], [1.35, 103.82], [43.65, -79.38], [-23.55, -46.63],
  [6.52, 3.38], [-33.87, 151.2], [32.08, 34.78], [48.85, 2.35], [30.27, -97.74], [47.6, -122.33], [42.36, -71.06], [19.43, -99.13],
  [35.68, 139.69], [25.2, 55.27], [59.33, 18.07], [52.37, 4.9], [28.61, 77.2], [19.07, 72.88], [-34.6, -58.38], [37.57, 126.98],
  [49.28, -123.12], [34.05, -118.24], [41.39, 2.17], [50.08, 14.43], [-1.29, 36.82], [55.75, 37.62], [22.32, 114.17], [31.23, 121.47],
];
const RAD = Math.PI / 180;

export const Globe: React.FC = () => {
  const f = useCurrentFrame();
  const v = useV();
  const count = interpolate(f, [20, 110], [0, 4491], { ...clamp, easing: (t) => 1 - Math.pow(1 - t, 3) });
  const enter = prog(f, 0, 50);
  const draw = useCallback((ctx: CanvasRenderingContext2D, fr: number, w: number, h: number) => {
    const R = 400;
    const cx = w / 2;
    const cy = h / 2;
    const lon0 = (-100 + fr * 0.55) * RAD;
    const lat0 = 18 * RAD;
    const step = 9;
    const sinL = Math.sin(lat0);
    const cosL = Math.cos(lat0);
    // soft shadow disc
    const g = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.35, R * 0.1, cx, cy, R * 1.05);
    g.addColorStop(0, "rgba(249,242,236,1)");
    g.addColorStop(1, "rgba(234,225,218,1)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fill();
    const land = new Path2D();
    const sea = new Path2D();
    for (let y = cy - R; y <= cy + R; y += step) {
      for (let x = cx - R; x <= cx + R; x += step) {
        const px = (x - cx) / R;
        const py = -(y - cy) / R;
        const rr = px * px + py * py;
        if (rr > 1) continue;
        const pz = Math.sqrt(1 - rr);
        // inverse orthographic with tilt lat0 and spin lon0
        const lat = Math.asin(pz * sinL + py * cosL);
        const lon = lon0 + Math.atan2(px, pz * cosL - py * sinL);
        const latD = lat / RAD;
        const lonD = ((lon / RAD + 540) % 360) - 180;
        const r = Math.min(179, Math.max(0, Math.floor(90 - latD)));
        const c = Math.min(359, Math.max(0, Math.floor(lonD + 180)));
        const isLand = LAND[r][c] === "1";
        const shade = 0.35 + 0.65 * pz;
        const rad = (isLand ? step * 0.48 : step * 0.16) * Math.sqrt(shade);
        const p = isLand ? land : sea;
        p.moveTo(x + rad, y);
        p.arc(x, y, rad, 0, Math.PI * 2);
      }
    }
    ctx.fillStyle = "rgba(237,107,66,0.28)";
    ctx.fill(sea);
    ctx.fillStyle = C.coral;
    ctx.fill(land);
    // HQ pins
    HQ.forEach(([la, lo], i) => {
      const at = 30 + i * 3.2;
      if (fr < at) return;
      const phi = la * RAD;
      const lam = lo * RAD - lon0;
      const x3 = Math.cos(phi) * Math.sin(lam);
      const y3 = Math.cos(phi) * Math.cos(lam);
      const z3 = Math.sin(phi);
      // rotate by tilt: screen y = z*cos - y*sin ; depth = z*sin + y*cos
      const sy = z3 * cosL - y3 * sinL;
      const depth = z3 * sinL + y3 * cosL;
      if (depth < 0.05) return;
      const X = cx + x3 * R;
      const Y = cy - sy * R;
      const t = Math.min(1, (fr - at) / 14);
      const ring = ((fr - at) % 70) / 70;
      ctx.globalAlpha = (1 - ring) * 0.7 * depth;
      ctx.strokeStyle = C.ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(X, Y, 8 + ring * 30, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = depth;
      ctx.fillStyle = C.ink;
      ctx.beginPath();
      ctx.arc(X, Y, 7 * (t < 1 ? 1.6 - 0.6 * t : 1), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = C.paper;
      ctx.beginPath();
      ctx.arc(X, Y, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    });
  }, []);
  return (
    <Paper>
      <AbsoluteFill style={{ transform: v ? `translateY(${-330 - (1 - enter) * 200}px) scale(${0.85 + 0.15 * enter})` : `translateX(${360 + (1 - enter) * 300}px) scale(${0.85 + 0.15 * enter})`, opacity: enter }}>
        <FrameCanvas draw={draw} />
      </AbsoluteFill>
      <div style={{ position: "absolute", left: v ? 90 : 130, top: v ? 1170 : 290, width: 900 }}>
        <BlurIn at={8} style={{ fontFamily: mono, fontSize: 26, letterSpacing: 5, color: C.coralInk }}>THE STARTUP MAP</BlurIn>
        <div style={{ fontFamily: serif, fontSize: v ? 230 : 250, lineHeight: 1, letterSpacing: -8, color: C.ink, marginTop: 20, fontVariantNumeric: "tabular-nums" }}>
          <BlurIn at={14} scaleFrom={1.2}>{Math.round(count).toLocaleString("en-US")}</BlurIn>
        </div>
        <div style={{ fontFamily: sans, fontWeight: 600, fontSize: 52, letterSpacing: -1.5, color: C.ink, marginTop: 8 }}>
          <Words text="startups on the map," at={30} stagger={4} /><br /><Words text="and the people who build them." at={42} stagger={3} wordStyle={() => ({ color: C.muted })} />
        </div>
      </div>
    </Paper>
  );
};

/* ───────────── 9. Built for your AI too (MCP) ───────────── */
const RESULTS = [
  ["Senior Rust Engineer", "Remote · India"],
  ["Staff Backend Engineer (Rust)", "Remote · APAC"],
  ["Senior Systems Engineer", "Remote · Worldwide"],
];

export const Mcp: React.FC = () => {
  const f = useCurrentFrame();
  const ask = "Find senior Rust roles I can take from India";
  const typed = ask.slice(0, Math.max(0, Math.floor((f - 14) / 1.4)));
  const call = prog(f, 82, 16);
  const done = f > 118;
  const win = useSpring(0, { damping: 18, stiffness: 90 });
  const v = useV();
  return (
    <Night glow={0.7} hue="#c44323">
      <div style={{ position: "absolute", left: v ? 90 : 130, top: v ? 190 : 330, width: v ? 900 : 640 }}>
        <div style={{ fontFamily: serif, fontSize: 116, lineHeight: 1.02, color: C.cream, letterSpacing: -2 }}>
          <Words text="Your AI can" at={4} stagger={4} />
          <br />
          <Words text="search it too." at={14} stagger={4} wordStyle={(w) => (w === "too." ? { fontStyle: "italic", color: C.coral } : undefined)} />
        </div>
        <BlurIn at={36} style={{ marginTop: 36, fontFamily: mono, fontSize: 34, color: "rgba(244,238,230,0.9)" }}>
          MCP server · remora.works/mcp
        </BlurIn>
      </div>
      <div
        style={{
          position: "absolute",
          left: v ? 70 : 860,
          top: v ? 720 : 170,
          width: 940,
          height: v ? 880 : 740,
          borderRadius: 24,
          background: C.nightCard,
          border: `1px solid ${C.nightLine}`,
          boxShadow: "0 50px 120px -30px rgba(0,0,0,0.7), 0 0 80px -20px rgba(237,107,66,0.35)",
          transform: v ? `perspective(1600px) rotateX(${10 - 6 * win}deg) translateY(${(1 - win) * 400}px)` : `perspective(1600px) rotateY(${-14 + 8 * win}deg) translateX(${(1 - win) * 300}px)`,
          opacity: win,
          padding: 40,
          fontFamily: sans,
          overflow: "hidden",
        }}
      >
        <div style={{ display: "flex", gap: 10, marginBottom: 36 }}>
          {["#ff5f57", "#febc2e", "#28c840"].map((c) => (
            <span key={c} style={{ width: 16, height: 16, borderRadius: 99, background: c, opacity: 0.8 }} />
          ))}
        </div>
        <div style={{ marginLeft: "auto", maxWidth: 720, width: "fit-content", background: "rgba(244,238,230,0.08)", color: C.cream, fontSize: 30, padding: "20px 26px", borderRadius: 20, minHeight: 36 }}>
          {typed}
          {f < 80 && f % 30 < 16 && <span style={{ display: "inline-block", width: 3, height: 30, background: C.cream, marginLeft: 3, verticalAlign: "middle" }} />}
        </div>
        <div style={{ marginTop: 34, opacity: call, transform: `translateY(${(1 - call) * 20}px)`, border: `1px solid ${C.nightLine}`, borderRadius: 16, padding: "18px 22px", fontFamily: mono, fontSize: 26, color: "rgba(244,238,230,0.92)", display: "flex", alignItems: "center", gap: 16 }}>
          <span style={{ width: 30, height: 30, display: "grid", placeItems: "center" }}>
            {done ? (
              <span style={{ color: C.live, fontSize: 28 }}>✓</span>
            ) : (
              <span style={{ width: 22, height: 22, borderRadius: 99, border: `3px solid ${C.coral}`, borderTopColor: "transparent", transform: `rotate(${f * 12}deg)` }} />
            )}
          </span>
          <Mark size={30} />
          <span>
            remora.<span style={{ color: C.coral }}>search_jobs</span>({"{"} query: "rust", level: "senior", country: "IN" {"}"})
          </span>
        </div>
        <div style={{ marginTop: 26 }}>
          {RESULTS.map(([t, w], i) => {
            const a = prog(f, 124 + i * 10, 20);
            return (
              <div key={t} style={{ display: "flex", alignItems: "center", gap: 20, padding: "18px 6px", borderTop: `1px solid ${C.nightLine}`, opacity: a, transform: `translateY(${(1 - a) * 24}px)` }}>
                <div style={{ width: 50, height: 50, borderRadius: 12, background: "rgba(237,107,66,0.18)", border: `1px solid rgba(237,107,66,0.4)` }} />
                <div style={{ flex: 1 }}>
                  <div style={{ color: C.cream, fontWeight: 600, fontSize: 32 }}>{t}</div>
                  <div style={{ color: "rgba(244,238,230,0.78)", fontSize: 26, marginTop: 4 }}>{w}</div>
                </div>
                <span style={{ fontFamily: mono, fontSize: 20, letterSpacing: 2, color: C.live, background: "rgba(0,183,83,0.16)", padding: "6px 12px", borderRadius: 8 }}>OPEN</span>
              </div>
            );
          })}
        </div>
      </div>
    </Night>
  );
};

/* ───────────── 10. Punch words ───────────── */
const PUNCH: { w: string; bg: string; fg: string }[] = [
  { w: "Fresh.", bg: C.paper, fg: C.ink },
  { w: "Direct.", bg: C.panel, fg: C.heroFg },
  { w: "Remote.", bg: C.night, fg: C.cream },
];

export const Punch: React.FC = () => {
  const f = useCurrentFrame();
  const i = Math.min(2, Math.floor(f / 35));
  const p = PUNCH[i];
  const local = f - i * 35;
  const s = prog(local, 0, 14);
  const v = useV();
  return (
    <AbsoluteFill style={{ background: p.bg }}>
      <Center>
        <span style={{ fontFamily: serif, fontStyle: "italic", fontSize: v ? 250 : 340, color: p.fg, letterSpacing: -8, transform: `scale(${1.35 - 0.35 * s + local * 0.002})`, filter: `blur(${(1 - s) * 30}px)`, opacity: s }}>{p.w}</span>
      </Center>
    </AbsoluteFill>
  );
};

/* ───────────── 11. End card: the hero, with the search being pressed ───────────── */
export const End: React.FC = () => {
  const f = useCurrentFrame();
  const lock = useSpring(4, { damping: 13, stiffness: 120 });
  const v = useV();
  const { width: W } = useVideoConfig();
  const PW = W - 36; // panel width (HeroPanel insets 18px)
  const L = v
    ? { lock: 500, head: 700, headSize: 100, bar: 1000, barW: 980, url: 1150 }
    : { lock: 190, head: 390, headSize: 104, bar: 560, barW: 1120, url: 720 };
  const btn = { x: (PW - L.barW) / 2 + L.barW - 104, y: L.bar + 48 };
  const cur = prog(f, 70, 44, easeOut);
  const cx = interpolate(cur, [0, 1], [PW - 120, btn.x - 8]);
  const cy = interpolate(cur, [0, 1], [L.bar + 600, btn.y - 4]);
  const pressed = f >= 118 && f < 128;
  const fill = prog(f, 118, 30);
  const col: React.CSSProperties = { position: "absolute", left: 0, width: "100%", display: "flex", justifyContent: "center", textAlign: "center" };
  return (
    <HeroPanel ring={85} speed={50} reveal={prog(f, 0, 40)}>
      <div style={{ ...col, top: L.lock }}>
        <div style={{ display: "flex", alignItems: "center", gap: 34, transform: `scale(${0.8 + 0.2 * lock})`, opacity: Math.min(1, lock * 1.4) }}>
          <Mark size={130} tile={C.heroFg} fish={C.panel} />
          <span style={{ fontFamily: sans, fontWeight: 700, fontSize: 140, letterSpacing: -5, lineHeight: 1.05 }}>Remora</span>
        </div>
      </div>
      <div style={{ ...col, top: L.head, fontFamily: serif, fontSize: L.headSize, lineHeight: 0.95, letterSpacing: -2 }}>
        <div style={{ maxWidth: v ? 900 : 1700 }}>
          <Words text="Remote jobs, the hour they're posted." at={18} stagger={3} />
        </div>
      </div>
      <div style={{ position: "absolute", top: L.bar, left: (PW - L.barW) / 2, opacity: prog(f, 44, 16), transform: `translateY(${(1 - prog(f, 44, 22)) * 30}px)` }}>
        <SearchBar width={L.barW} compact={v} caret={f > 60 && f < 118 && f % 40 < 22} pressed={pressed} fill={fill} />
      </div>
      <div style={{ ...col, top: L.url }}>
        <BlurIn at={132} style={{ background: C.heroPill, borderRadius: 999, padding: "14px 34px", fontFamily: mono, fontSize: 40, letterSpacing: 1, textShadow: "none" }}>
          remora.works
        </BlurIn>
      </div>
      {f > 66 && (
        <svg width="56" height="56" viewBox="0 0 24 24" style={{ position: "absolute", left: cx, top: cy, transform: `scale(${pressed ? 0.88 : 1})`, filter: "drop-shadow(0 6px 10px rgba(0,0,0,0.35))" }}>
          <path d="M4 2.5 19.5 12l-7 1.6 4.2 7.6-2.9 1.5-4.1-7.7L4.5 20Z" fill={C.ink} stroke={C.paper} strokeWidth="1.4" strokeLinejoin="round" />
        </svg>
      )}
    </HeroPanel>
  );
};
