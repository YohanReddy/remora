/** The landing hero's backdrop: a sea chart on toned paper (styles in globals.css). */
export function HeroBackdrop() {
  return (
    <div aria-hidden className="hero-backdrop pointer-events-none absolute inset-y-0 left-1/2 -z-10 w-screen -translate-x-1/2 overflow-hidden">
      <div className="hero-wash absolute inset-0" />
      <svg className="hero-contours absolute -top-[20%] right-[-15%] h-[160%] w-auto" viewBox="-300 -300 600 600" fill="none">
        {CONTOURS.map((d, k) => (
          <path key={k} d={d} stroke="currentColor" strokeWidth={k % 4 === 0 ? 1.4 : 0.8} />
        ))}
      </svg>
    </div>
  );
}

/** Closed, wobbly depth rings; every fourth one is a heavier index contour. */
const CONTOURS = Array.from({ length: 14 }, (_, k) => {
  const r = 40 + k * 19;
  const pts: string[] = [];
  for (let i = 0; i <= 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const rr = r * (1 + 0.12 * Math.sin(3 * a + k * 0.35) + 0.07 * Math.sin(5 * a - k * 0.5) + 0.04 * Math.cos(7 * a + 1.3));
    pts.push(`${(Math.cos(a) * rr * 1.15).toFixed(1)},${(Math.sin(a) * rr).toFixed(1)}`);
  }
  return `M${pts.join(" L")}Z`;
});
