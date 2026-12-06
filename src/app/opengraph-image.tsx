import { ImageResponse } from "next/og";

export const alt = "Remora — remote jobs and startups, from the source";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OG() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: "#fff", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 36, fontWeight: 700 }}>
          <div style={{ width: 52, height: 52, borderRadius: 12, background: "#0a0a0a" }} />
          Remora
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ fontSize: 68, fontWeight: 700, letterSpacing: -2, lineHeight: 1.05 }}>Discover remote jobs. Explore startups.</div>
          <div style={{ fontSize: 30, color: "#525252" }}>Read straight from company career pages. Verified daily.</div>
        </div>
        <div style={{ display: "flex", gap: 12, fontSize: 24, color: "#0f9d76" }}>remote jobs · startup map · founders · resume checker</div>
      </div>
    ),
    size,
  );
}
