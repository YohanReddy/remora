import React, { useCallback } from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { BlurIn, Center, clamp, easeIn, easeInOut, FrameCanvas, LiveDot, Mark, Night, Paper, prog, screen, seaChart, useSpring, useV, Words, HeroPanel } from "./kit";
import { C, mono, sans, serif } from "./theme";

/* ───────────── 1. Hook: the perfect job that already closed ───────────── */
export const Hook: React.FC = () => {
  const f = useCurrentFrame();
  const v = useV();
  const strike = prog(f, 112, 16);
  return (
    <Night glow={0.7}>
      <Center>
        <div style={{ fontFamily: serif, fontSize: v ? 118 : 150, lineHeight: 1.05, color: C.cream, letterSpacing: -3, maxWidth: v ? 940 : 1700 }}>
          {f < 78 ? (
            <Words text="You found the perfect remote job." at={4} stagger={5} out={64} />
          ) : (
            <>
              <BlurIn at={78}>It</BlurIn>{" "}
              <BlurIn at={83} style={{ position: "relative", color: C.coral, fontStyle: "italic" }}>
                closed
                <span style={{ position: "absolute", left: -6, right: -6, top: "55%", height: 8, background: C.coral, transformOrigin: "left", transform: `scaleX(${strike})` }} />
              </BlurIn>{" "}
              <BlurIn at={90} style={{ color: "rgba(244,238,230,0.55)" }}>
                weeks ago.
              </BlurIn>
            </>
          )}
        </div>
      </Center>
    </Night>
  );
};

/* ───────────── 2. Stale boards: cards stamped CLOSED, then sucked in ───────────── */
const STALE = [
  ["Senior Product Designer", "Posted 47 days ago"],
  ["Backend Engineer, Payments", "Posted 2 months ago"],
  ["Growth Marketing Lead", "Reposted 6 times"],
  ["Staff Frontend Engineer", "Posted 39 days ago"],
  ["Data Analyst", "Posted 3 months ago"],
  ["DevOps Engineer", "Reposted 4 times"],
  ["Customer Success Manager", "Posted 52 days ago"],
  ["iOS Engineer", "Posted 61 days ago"],
  ["Head of Content", "Reposted 3 times"],
  ["Machine Learning Engineer", "Posted 44 days ago"],
  ["Product Manager, Growth", "Posted 2 months ago"],
  ["QA Engineer", "Posted 70 days ago"],
];

export const Stale: React.FC = () => {
  const f = useCurrentFrame();
  const v = useV();
  const suck = prog(f, 72, 26, easeIn);
  const words = ["Copied.", "Reposted.", "Expired."];
  return (
    <Night glow={0.5}>
      <AbsoluteFill style={{ perspective: 1400 }}>
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: "50%",
            width: 2200,
            display: "grid",
            gridTemplateColumns: "repeat(4, 1fr)",
            gap: 28,
            transform: `translate(-50%, -50%) rotateX(28deg) rotateZ(-8deg) translateY(${-f * 2.2}px) scale(${1 - suck * 0.92})`,
            opacity: 1 - suck,
            filter: `blur(${suck * 10}px)`,
          }}
        >
          {[...STALE, ...STALE, ...(v ? [...STALE, ...STALE] : [])].map(([t, meta], i) => {
            const stampAt = 6 + ((i * 7) % 24) * 2.4;
            const s = prog(f, stampAt, 10);
            return (
              <div key={i} style={{ position: "relative", background: C.nightCard, border: `1px solid ${C.nightLine}`, borderRadius: 18, padding: "26px 28px", height: 150 }}>
                <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
                  <div style={{ width: 52, height: 52, borderRadius: 12, background: "rgba(244,238,230,0.08)" }} />
                  <div>
                    <div style={{ fontFamily: sans, fontWeight: 600, fontSize: 26, color: "rgba(244,238,230,0.75)" }}>{t}</div>
                    <div style={{ fontFamily: mono, fontSize: 18, color: "rgba(244,238,230,0.35)", marginTop: 6 }}>{meta}</div>
                  </div>
                </div>
                <div
                  style={{
                    position: "absolute",
                    right: 24,
                    bottom: 18,
                    fontFamily: mono,
                    fontWeight: 500,
                    fontSize: 22,
                    letterSpacing: 4,
                    color: C.coral,
                    border: `3px solid ${C.coral}`,
                    borderRadius: 8,
                    padding: "4px 12px",
                    opacity: s,
                    transform: `rotate(-9deg) scale(${2.2 - 1.2 * s})`,
                  }}
                >
                  CLOSED
                </div>
              </div>
            );
          })}
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{ background: "radial-gradient(50% 50% at 50% 50%, rgba(15,18,24,0.85), rgba(15,18,24,0.2))" }} />
      <Center>
        <div style={{ fontFamily: sans, fontWeight: 800, fontSize: v ? 124 : 150, color: C.cream, letterSpacing: -5, height: 180 }}>
          {words.map((w, i) => {
            const a = 4 + i * 22;
            if (f < a || f >= a + 22) return null;
            return (
              <BlurIn key={w} at={a} dur={10} scaleFrom={1.25} blur={30} style={{ color: i === 2 ? C.coral : C.cream }}>
                {w}
              </BlurIn>
            );
          })}
        </div>
      </Center>
      <AbsoluteFill style={{ background: C.paper, opacity: interpolate(f, [92, 100], [0, 1], clamp) }} />
    </Night>
  );
};

/* ───────────── 3. Logo reveal: the hero panel prints out from the centre ───────────── */
export const Logo: React.FC = () => {
  const f = useCurrentFrame();
  const v = useV();
  const pop = useSpring(6, { damping: 11, stiffness: 140, mass: 0.7 });
  const slide = prog(f, 30, 30, easeInOut);
  const reveal = prog(f, 0, 55);
  return (
    <HeroPanel cy={0.5} ring={110} speed={22} reveal={reveal}>
      <Center style={{ top: v ? -80 : -60 }}>
        <div style={{ display: "flex", alignItems: "center", transform: `translateX(${(1 - slide) * 370 * (v ? 0.9 : 1)}px) scale(${v ? 0.9 : 1})` }}>
          <div style={{ transform: `scale(${pop}) rotate(${(1 - pop) * -25}deg)`, filter: "drop-shadow(0 24px 30px rgba(70,20,8,0.45))" }}>
            <Mark size={190} tile={C.heroFg} fish={C.panel} />
          </div>
          <div style={{ overflow: "hidden", width: 700 * slide, marginLeft: 40 * slide }}>
            <div style={{ fontFamily: sans, fontWeight: 700, fontSize: 196, letterSpacing: -7, color: C.heroFg, transform: `translateX(${(1 - slide) * -200}px)`, lineHeight: 1.05 }}>Remora</div>
          </div>
        </div>
      </Center>
      <Center style={{ top: v ? 300 : 260 }}>
        <div style={{ fontFamily: serif, fontSize: v ? 84 : 92, lineHeight: 1, letterSpacing: -1.5, color: C.heroFg, maxWidth: v ? 780 : 1500 }}>
          <Words text="Remote jobs, the hour they're posted." at={60} stagger={4} />
        </div>
      </Center>
    </HeroPanel>
  );
};

/* ───────────── 4. Read straight from the source: ATS names cycle in a slot ───────────── */
const ATS = ["Greenhouse", "Lever", "Ashby", "Workable", "Recruitee", "SmartRecruiters", "Personio"];

export const Source: React.FC = () => {
  const f = useCurrentFrame();
  const v = useV();
  const { width: W, height: H } = useVideoConfig();
  const slotStart = 22;
  const per = 16;
  const idx = Math.floor((f - slotStart) / per);
  const finalAt = slotStart + ATS.length * per;
  const draw = useCallback((ctx: CanvasRenderingContext2D, fr: number, w: number, h: number) => {
    ctx.fillStyle = C.coral;
    ctx.globalAlpha = 0.3;
    const field = seaChart(w / 2, h * 1.15, 90, fr / 40, (x, y) => (1 - Math.exp(-(((x - w / 2) / 820) ** 2 + ((y - h * 0.48) / 420) ** 2) * 2)) * (y / h));
    screen(ctx, w, h, 12, field);
  }, []);
  return (
    <Paper>
      <FrameCanvas draw={draw} />
      {/* ATS chips orbiting in toward the centre */}
      {ATS.map((name, i) => {
        const a = (i / ATS.length) * Math.PI * 2 + f / 90;
        const r = interpolate(f, [0, 170], [760, 520], clamp);
        // Vertical: two arcs above and below the copy, so no chip ever sits on the text.
        const x = W / 2 + Math.cos(a) * (v ? 380 : r * 1.15);
        const y = v ? H / 2 + Math.sign(Math.sin(a) || 1) * 470 + Math.sin(a) * 300 * (r / 760) : H / 2 + Math.sin(a) * r * 0.62;
        const lit = idx === i;
        return (
          <div
            key={name}
            style={{
              position: "absolute",
              left: x,
              top: y,
              transform: `translate(-50%, -50%) scale(${lit ? 1.12 : 1})`,
              fontFamily: sans,
              fontWeight: 600,
              fontSize: 30,
              padding: "12px 26px",
              borderRadius: 999,
              background: lit ? C.coralInk : C.paper,
              color: lit ? C.paper : C.ink,
              border: `1.5px solid ${lit ? C.coralInk : C.line}`,
              opacity: prog(f, i * 3, 20),
              boxShadow: "0 10px 30px -12px rgba(20,22,25,0.25)",
            }}
          >
            {name}
          </div>
        );
      })}
      <Center>
        <div style={{ fontFamily: serif, fontSize: v ? 104 : 120, color: C.ink, letterSpacing: -2, lineHeight: 1 }}>
          <Words text="Read straight from" at={2} stagger={4} />
        </div>
        <div style={{ height: 190, marginTop: 10, position: "relative", width: v ? 1040 : 1400 }}>
          {f < finalAt
            ? ATS.map((name, i) => {
                const a = slotStart + i * per;
                if (f < a || f >= a + per) return null;
                return (
                  <div key={name} style={{ position: "absolute", inset: 0, textAlign: "center" }}>
                    <BlurIn at={a} dur={7} y={60} blur={14} scaleFrom={1} style={{ fontFamily: sans, fontWeight: 800, fontSize: v ? 100 : 150, letterSpacing: v ? -4 : -6, color: C.coralInk }}>
                      {name}
                    </BlurIn>
                  </div>
                );
              })
            : (
                <div style={{ position: "absolute", inset: 0, textAlign: "center" }}>
                  <BlurIn at={finalAt} dur={18} scaleFrom={1.2} style={{ fontFamily: serif, fontStyle: "italic", fontSize: v ? 150 : 170, color: C.coralInk, letterSpacing: -3 }}>
                    the source.
                  </BlurIn>
                </div>
              )}
        </div>
        <div style={{ marginTop: 28, fontFamily: sans, fontWeight: 500, fontSize: v ? 40 : 44, color: C.ink, letterSpacing: -0.5, maxWidth: v ? 900 : undefined }}>
          <BlurIn at={finalAt + 12}>819 company career pages. No reposts.</BlurIn>
        </div>
      </Center>
    </Paper>
  );
};

/* ───────────── 5. Live numbers ───────────── */
const fmt = (n: number) => Math.round(n).toLocaleString("en-US");

export const Numbers: React.FC = () => {
  const f = useCurrentFrame();
  const count = interpolate(f, [8, 70], [0, 6508], { ...clamp, easing: (t) => 1 - Math.pow(1 - t, 4) });
  const draw = useCallback((ctx: CanvasRenderingContext2D, fr: number, w: number, h: number) => {
    ctx.fillStyle = C.coral;
    ctx.globalAlpha = 0.22;
    screen(ctx, w, h, 13, seaChart(w * 0.5, h * 1.3, 120, -fr / 60, (x, y) => Math.max(0, y / h - 0.25)), Math.PI / 4);
  }, []);
  const beat = f < 112 ? 0 : f < 166 ? 1 : 2;
  return (
    <Night glow={0.9}>
      <FrameCanvas draw={draw} />
      <Center>
        {beat === 0 && (
          <>
            <BlurIn at={0} dur={14} style={{ fontFamily: mono, fontSize: 40, letterSpacing: 8, color: C.live, marginBottom: 10, display: "flex", alignItems: "center", gap: 18 }}>
              <LiveDot size={20} /> OPEN RIGHT NOW
            </BlurIn>
            <BlurIn at={4} dur={16} out={100} scaleFrom={1.3} style={{ fontFamily: serif, fontSize: 380, lineHeight: 0.95, color: C.cream, letterSpacing: -10, fontVariantNumeric: "tabular-nums" }}>
              {fmt(count)}
            </BlurIn>
            <BlurIn at={22} out={100} style={{ fontFamily: sans, fontWeight: 600, fontSize: 64, color: C.cream, letterSpacing: -2 }}>
              remote roles
            </BlurIn>
          </>
        )}
        {beat === 1 && (
          <>
            <BlurIn at={112} dur={12} scaleFrom={1.4} blur={30} style={{ fontFamily: serif, fontSize: 380, lineHeight: 0.95, color: C.cream, letterSpacing: -10 }}>
              553
            </BlurIn>
            <BlurIn at={118} dur={14} style={{ fontFamily: sans, fontWeight: 600, fontSize: 64, color: C.cream, letterSpacing: -2 }}>
              companies hiring
            </BlurIn>
          </>
        )}
        {beat === 2 && (
          <>
            <BlurIn at={166} dur={12} scaleFrom={1.4} blur={30} style={{ fontFamily: serif, fontSize: 380, lineHeight: 0.95, color: C.live, letterSpacing: -10 }}>
              +99
            </BlurIn>
            <BlurIn at={172} dur={14} style={{ fontFamily: sans, fontWeight: 600, fontSize: 64, color: C.cream, letterSpacing: -2 }}>
              new in the last 24 hours
            </BlurIn>
          </>
        )}
      </Center>
    </Night>
  );
};
