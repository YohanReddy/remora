import React from "react";
import { HeroPanel, LiveDot, Mark, Pill } from "./kit";
import { C, mono, sans, serif } from "./theme";

/**
 * Instagram Reel cover, 1080×1920. Everything that matters sits inside the middle
 * 1080×1350 (y 285–1635), which is what the profile grid shows; the rest is panel.
 */
const ROWS = [
  { t: "Customs Associate", co: "Flexport", where: "Remote · United States", ago: "3h", tile: "#0b2d4a" },
  { t: "Principal Product Manager", co: "Pair Team", where: "$225k – $260k", ago: "4h", tile: "#1f6f62" },
  { t: "Recruiting Coordinator", co: "Anthropic", where: "Remote · United Kingdom", ago: "4h", tile: "#141619" },
];

export const Cover: React.FC = () => (
  <HeroPanel cy={1.0} ring={100} speed={50} inset={0}>
    {/* lockup */}
    <div style={{ position: "absolute", top: 315, width: "100%", display: "flex", justifyContent: "center", alignItems: "center", gap: 22 }}>
      <Mark size={78} tile={C.heroFg} fish={C.panel} />
      <span style={{ fontFamily: sans, fontWeight: 700, fontSize: 76, letterSpacing: -2.5, lineHeight: 1 }}>Remora</span>
    </div>

    {/* headline */}
    <div style={{ position: "absolute", top: 450, width: "100%", textAlign: "center", fontFamily: serif, fontSize: 158, lineHeight: 0.92, letterSpacing: -4 }}>
      Remote jobs,
      <br />
      the hour they&apos;re
      <br />
      <span style={{ fontStyle: "italic" }}>posted.</span>
    </div>

    <div style={{ position: "absolute", top: 942, width: "100%", textAlign: "center", fontFamily: sans, fontWeight: 600, fontSize: 42, letterSpacing: -0.5 }}>
      Straight from career pages. No reposts.
    </div>

    {/* the product, surfacing */}
    <div
      style={{
        position: "absolute",
        top: 1060,
        left: 90,
        width: 900,
        borderRadius: 30,
        background: C.paper,
        color: C.ink,
        textShadow: "none",
        overflow: "hidden",
        transform: "rotate(-2.5deg)",
        boxShadow: "0 0 0 1.5px rgba(0,0,0,0.08), 0 50px 90px -24px rgba(60,20,10,0.6)",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "20px 30px", borderBottom: `1.5px solid ${C.line}` }}>
        {[0, 1, 2].map((d) => (
          <span key={d} style={{ width: 15, height: 15, borderRadius: 99, background: C.line }} />
        ))}
        <span style={{ marginLeft: 10, fontFamily: mono, fontSize: 24, color: C.muted }}>Newest on company boards</span>
      </div>
      {ROWS.map((j, i) => (
        <div key={j.t} style={{ display: "flex", alignItems: "center", gap: 24, padding: "20px 30px", borderTop: i ? `1.5px solid ${C.line}` : "none" }}>
          <div style={{ width: 66, height: 66, flexShrink: 0, borderRadius: 16, background: j.tile, color: C.paper, fontFamily: sans, fontWeight: 700, fontSize: 30, display: "grid", placeItems: "center" }}>{j.co[0]}</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontFamily: sans, fontWeight: 600, fontSize: 36, letterSpacing: -0.5, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{j.t}</div>
            <div style={{ fontFamily: sans, fontSize: 28, color: C.muted, marginTop: 4 }}>
              {j.co} · {j.where}
            </div>
          </div>
          <span style={{ fontFamily: mono, fontSize: 26, color: C.muted }}>{j.ago}</span>
        </div>
      ))}
    </div>

    {/* live chip over the window's corner */}
    <div style={{ position: "absolute", top: 1018, right: 56, transform: "rotate(3deg)", textShadow: "none" }}>
      <Pill style={{ fontSize: 34, padding: "16px 30px" }}>
        <LiveDot size={18} /> New every hour
      </Pill>
    </div>

    {/* URL, still inside the grid crop */}
    <div style={{ position: "absolute", top: 1556, width: "100%", display: "flex", justifyContent: "center" }}>
      <span style={{ background: C.heroPill, borderRadius: 999, padding: "14px 36px", fontFamily: mono, fontSize: 40, letterSpacing: 1, textShadow: "none" }}>remora.works</span>
    </div>
  </HeroPanel>
);
