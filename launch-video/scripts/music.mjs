// Synthesizes the launch video's music bed and sound effects into public/music.wav.
// Everything is generated here (no samples), at 120 BPM in A minor, with hits placed on the
// scene cuts read from src/timeline.json. Run: node scripts/music.mjs
import { readFileSync, writeFileSync } from "node:fs";

const SR = 48000;
const timeline = JSON.parse(readFileSync(new URL("../src/timeline.json", import.meta.url)));
const FPS = timeline.fps;
const cuts = {};
let acc = 0;
for (const [name, d] of timeline.scenes) {
  cuts[name] = acc / FPS;
  acc += d;
}
const DUR = acc / FPS;
const N = Math.ceil((DUR + 0.05) * SR);
const BEAT = 0.5;

// Buses: dry stereo, a "ducked" stereo bus (pads, bass) pumped by the kick, and a mono reverb send.
const L = new Float32Array(N), R = new Float32Array(N);
const DL = new Float32Array(N), DR = new Float32Array(N);
const REV = new Float32Array(N);
const kicks = [];

let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
const mtof = (m) => 440 * 2 ** ((m - 69) / 12);

class BQ {
  constructor(type, f, q = 0.707) {
    this.type = type;
    this.x1 = this.x2 = this.y1 = this.y2 = 0;
    this.set(f, q);
  }
  set(f, q = this.q) {
    this.q = q;
    const w = (2 * Math.PI * Math.min(f, SR * 0.45)) / SR, c = Math.cos(w), s = Math.sin(w), a = s / (2 * q);
    let b0, b1, b2;
    if (this.type === "lp") [b0, b1, b2] = [(1 - c) / 2, 1 - c, (1 - c) / 2];
    else if (this.type === "hp") [b0, b1, b2] = [(1 + c) / 2, -(1 + c), (1 + c) / 2];
    else [b0, b1, b2] = [a, 0, -a];
    const a0 = 1 + a;
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = (-2 * c) / a0; this.a2 = (1 - a) / a0;
  }
  run(x) {
    const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y;
    return y;
  }
}

/** Write a voice: fn(tt, i) -> sample, over `len` seconds from t. */
function put(t, len, fn, { gain = 1, pan = 0, send = 0, duck = false } = {}) {
  const s0 = Math.round(t * SR), n = Math.round(len * SR);
  const gl = gain * Math.cos(((pan + 1) * Math.PI) / 4), gr = gain * Math.sin(((pan + 1) * Math.PI) / 4);
  const outL = duck ? DL : L, outR = duck ? DR : R;
  for (let i = 0; i < n; i++) {
    const k = s0 + i;
    if (k < 0 || k >= N) continue;
    const x = fn(i / SR, i);
    outL[k] += x * gl; outR[k] += x * gr;
    if (send) REV[k] += x * gain * send;
  }
}

/* ── instruments ── */
function kick(t, g = 1) {
  kicks.push(t);
  let ph = 0;
  put(t, 0.5, (tt) => {
    const f = 46 + 120 * Math.exp(-tt * 32);
    ph += (2 * Math.PI * f) / SR;
    return Math.tanh(1.6 * Math.sin(ph) * Math.exp(-tt * 6.5)) + rnd() * 0.25 * Math.exp(-tt * 400);
  }, { gain: 0.85 * g });
}
function clap(t, g = 1) {
  const bp = new BQ("bp", 1500, 1.2);
  put(t, 0.35, (tt) => {
    const e = [0, 0.011, 0.022].reduce((a, o) => a + (tt >= o ? Math.exp(-(tt - o) * (o === 0.022 ? 18 : 120)) : 0), 0);
    return bp.run(rnd()) * e;
  }, { gain: 0.55 * g, send: 0.25, pan: 0.05 });
}
function hat(t, g = 1, open = false, pan = 0.25) {
  const hp = new BQ("hp", 8500, 0.8);
  put(t, open ? 0.25 : 0.06, (tt) => hp.run(rnd()) * Math.exp(-tt * (open ? 14 : 70)), { gain: 0.15 * g, pan });
}
function snare(t, g = 1) {
  const bp = new BQ("bp", 2200, 0.8);
  let ph = 0;
  put(t, 0.2, (tt) => {
    ph += (2 * Math.PI * 190) / SR;
    return (bp.run(rnd()) * 0.9 + Math.sin(ph) * 0.5) * Math.exp(-tt * 22);
  }, { gain: 0.4 * g, send: 0.15 });
}
function bass(t, m, len, g = 1) {
  const f = mtof(m);
  let ph = 0;
  put(t, len, (tt) => {
    ph += (2 * Math.PI * f) / SR;
    const env = Math.min(1, tt / 0.004) * Math.min(1, (len - tt) / 0.03) * (0.75 + 0.25 * Math.exp(-tt * 8));
    return Math.tanh(1.8 * (Math.sin(ph) + 0.35 * Math.sin(2 * ph))) * env;
  }, { gain: 0.42 * g, duck: true });
}
function pad(t, notes, len, g = 1, bright = 1400) {
  const voices = notes.flatMap((m) => [-8, 0, 7].map((c) => ({ f: mtof(m) * 2 ** (c / 1200), ph: (rnd() + 1) / 2 })));
  const lpL = new BQ("lp", bright, 0.9), lpR = new BQ("lp", bright, 0.9);
  const atk = 0.35, rel = 0.9;
  // two passes so the detuned voices spread across the stereo field
  [[lpL, -0.6, 0], [lpR, 0.6, 1]].forEach(([lp, pan, side]) => {
    put(t, len + rel, (tt, i) => {
      if (i % 64 === 0) lp.set(bright * (0.7 + 0.3 * Math.sin(tt * 1.3 + side)));
      let s = 0;
      voices.forEach((v, k) => {
        if (k % 2 !== side && voices.length > 3) return;
        v.ph = (v.ph + v.f / SR) % 1;
        s += 2 * v.ph - 1;
      });
      const env = Math.min(1, tt / atk) * (tt > len ? Math.max(0, 1 - (tt - len) / rel) : 1);
      return lp.run(s) * env;
    }, { gain: (0.09 * g) / Math.sqrt(notes.length), pan, send: 0.35, duck: true });
  });
}
function pluck(t, m, g = 1, pan = 0) {
  const f = mtof(m);
  const lp = new BQ("lp", 4000, 2);
  let ph = 0;
  put(t, 0.45, (tt, i) => {
    if (i % 32 === 0) lp.set(500 + 4500 * Math.exp(-tt * 18), 2);
    ph = (ph + f / SR) % 1;
    return lp.run((ph < 0.5 ? 1 : -1) * 0.6 + (2 * ph - 1) * 0.4) * Math.exp(-tt * 9);
  }, { gain: 0.13 * g, pan, send: 0.45 });
}
function impact(t, g = 1) {
  let ph = 0;
  const lp = new BQ("lp", 900, 0.7);
  put(t, 2.2, (tt) => {
    ph += (2 * Math.PI * (32 + 60 * Math.exp(-tt * 9))) / SR;
    return Math.tanh(2 * Math.sin(ph) * Math.exp(-tt * 2.2)) * 0.9 + lp.run(rnd()) * Math.exp(-tt * 5) * 0.9;
  }, { gain: 0.7 * g, send: 0.6 });
}
function riser(t0, t1, g = 1) {
  const bp = new BQ("bp", 300, 2);
  let ph = 0;
  const len = t1 - t0;
  put(t0, len, (tt, i) => {
    const p = tt / len;
    if (i % 32 === 0) bp.set(250 * 2 ** (p * 4.5), 2.5);
    ph += (2 * Math.PI * (180 * 2 ** (p * 2))) / SR;
    return (bp.run(rnd()) * 1.4 + Math.sin(ph) * 0.15) * p ** 2.2;
  }, { gain: 0.45 * g, send: 0.4 });
}
function whoosh(tEnd, len = 0.45, g = 1) {
  const bp = new BQ("bp", 400, 1.5);
  put(tEnd - len, len + 0.25, (tt, i) => {
    const p = tt / len;
    if (i % 32 === 0) bp.set(p < 1 ? 400 * 2 ** (p * 3.5) : 4500 * 2 ** (-(p - 1) * 6), 1.5);
    const env = p < 1 ? p ** 2 : Math.exp(-(tt - len) * 18);
    return bp.run(rnd()) * env;
  }, { gain: 0.32 * g, pan: rnd() * 0.4, send: 0.3 });
}
function tick(t, g = 1, f = 2400) {
  put(t, 0.03, (tt) => Math.sin(2 * Math.PI * f * tt) * Math.exp(-tt * 260), { gain: 0.12 * g, pan: rnd() * 0.5 });
}
function key(t, g = 1) {
  const hp = new BQ("hp", 2500, 0.8);
  put(t, 0.04, (tt) => hp.run(rnd()) * Math.exp(-tt * 180), { gain: 0.16 * g, pan: rnd() * 0.3 });
}
function stamp(t, g = 1) {
  let ph = 0;
  const lp = new BQ("lp", 1800, 0.7);
  put(t, 0.22, (tt) => {
    ph += (2 * Math.PI * (90 + 80 * Math.exp(-tt * 40))) / SR;
    return (Math.sin(ph) * 0.9 + lp.run(rnd()) * 0.6) * Math.exp(-tt * 20);
  }, { gain: 0.35 * g, pan: rnd() * 0.6, send: 0.1 });
}
function uiClick(t) {
  put(t, 0.12, (tt) => Math.sin(2 * Math.PI * (1500 - 700 * Math.min(1, tt * 30)) * tt) * Math.exp(-tt * 45), { gain: 0.3, send: 0.3 });
  [88, 93, 100].forEach((m, i) => pluck(t + 0.05 + i * 0.06, m, 0.8, (i - 1) * 0.4));
}
function drone(t0, t1, m, g = 1) {
  const lp = new BQ("lp", 200, 1.5);
  const fs = [mtof(m), mtof(m) * 1.004, mtof(m + 7)];
  const ph = [0, 0.3, 0.6];
  const len = t1 - t0;
  put(t0, len, (tt, i) => {
    if (i % 64 === 0) lp.set(180 + 900 * (tt / len) ** 2, 1.5);
    let s = 0;
    fs.forEach((f, k) => { ph[k] = (ph[k] + f / SR) % 1; s += 2 * ph[k] - 1; });
    return lp.run(s) * Math.min(1, tt / 0.6) * Math.min(1, (len - tt) / 0.05);
  }, { gain: 0.16 * g, send: 0.3 });
}

/* ── arrangement ── */
const C = cuts;
const CHORDS = [
  { root: 33, pad: [57, 60, 64, 67], arp: [69, 72, 76, 79] }, // Am7
  { root: 29, pad: [53, 57, 60, 64], arp: [65, 69, 72, 76] }, // Fmaj7
  { root: 36, pad: [55, 60, 64, 67], arp: [67, 72, 76, 79] }, // C
  { root: 31, pad: [55, 59, 62, 67], arp: [67, 71, 74, 79] }, // G
];
const chordAt = (t) => CHORDS[Math.floor(Math.max(0, t - 6) / 2) % 4];

// A. Hook + stale boards: low drone, clock ticks, stamps, word hits, riser into the logo.
drone(0, C.Logo, 33, 0.55);
for (let t = 0.5; t < C.Stale; t += BEAT) tick(t, 0.8, 1800);
for (let t = C.Stale; t < C.Logo - 0.3; t += BEAT / 2) tick(t, 0.7, 1900);
impact(C.Stale, 0.45);
[4, 24, 44].forEach((fr) => { kick(C.Stale + fr / FPS, 0.9); clap(C.Stale + fr / FPS, 0.6); });
for (let k = 0; k < 9; k++) stamp(C.Stale + (8 + k * 6.5) / FPS, 0.5 + 0.05 * k);
riser(C.Stale + 0.6, C.Logo, 1);

// B. Logo bloom: impact, wide chord, sparse plucks.
impact(C.Logo, 0.85);
pad(C.Logo, [45, 57, 64, 67, 71], C.Source - C.Logo + 0.2, 0.8, 1800);
[76, 79, 83, 81, 79, 76].forEach((m, i) => pluck(C.Logo + 0.25 + i * 0.25, m, 0.8, i % 2 ? 0.4 : -0.4));
riser(C.Source - 0.9, C.Source, 0.6);

// C. Groove from "Read straight from" until the punch words.
const grooveEnd = C.Punch;
const breakdown = [C.Globe, C.Globe + 1.0]; // a breath where the globe arrives
for (let t = C.Source; t < grooveEnd - 0.01; t += BEAT) {
  const k = Math.round(t / BEAT);
  const inBreak = t >= breakdown[0] && t < breakdown[1];
  const fill = t >= grooveEnd - 1.0;
  if (!inBreak && !fill) kick(t, 1);
  if (k % 2 === 1 && !inBreak) clap(t, fill ? 0.5 : 1);
  hat(t + BEAT / 2, 1, k % 4 === 3);
  if (!inBreak) hat(t + BEAT / 4, 0.45, false, -0.3);
  const ch = chordAt(t);
  bass(t, ch.root + 12, 0.2, 1);
  bass(t + BEAT / 2, ch.root + 12, 0.2, 0.8);
  const step = (k * 2) % 4;
  pluck(t, ch.arp[step], 0.9, -0.35);
  pluck(t + BEAT / 2, ch.arp[(step + 1) % 4], 0.7, 0.35);
}
for (let bar = 6; bar < grooveEnd; bar += 2) {
  const s = Math.max(bar, C.Source);
  if (s >= grooveEnd) break;
  pad(s, chordAt(bar + 0.01).pad, Math.min(bar + 2, grooveEnd) - s, 1);
}
// snare roll into the punch
for (let i = 0; i < 16; i++) snare(grooveEnd - 1.0 + i * (1.0 / 16), 0.3 + i * 0.05);
riser(grooveEnd - 1.5, grooveEnd, 0.9);
// cut accents
[C.Numbers, C.Product, C.Country, C.Globe, C.Mcp].forEach((t) => { whoosh(t, 0.4, 0.9); impact(t, 0.35); hat(t, 1.2, true); });
// counter ticks while 6,483 counts up
for (let i = 0; i < 22; i++) { const p = i / 21; tick(C.Numbers + (8 + 62 * (1 - (1 - p) ** 0.5)) / FPS, 0.9, 2600); }
[112, 166].forEach((fr) => impact(C.Numbers + fr / FPS, 0.3));
// typing in the product search and the AI prompt
for (let k = 1; k <= 11; k++) key(C.Product + (40 + 4 * k) / FPS, 0.8);
for (let k = 1; k <= 44; k++) key(C.Mcp + (14 + 1.4 * k) / FPS, 0.6);
tick(C.Mcp + 118 / FPS, 1.4, 1600);
// chips popping in the product shot
[95, 125, 155, 185].forEach((fr, i) => pluck(C.Product + fr / FPS, 88 + i * 2, 0.6, i % 2 ? 0.5 : -0.5));

// D. Punch words: three stabs.
[[0, CHORDS[0]], [35, CHORDS[1]], [70, CHORDS[3]]].forEach(([fr, ch]) => {
  const t = C.Punch + fr / FPS;
  kick(t, 1.1); clap(t, 0.9); impact(t, 0.5);
  pad(t, [...ch.pad, ch.pad[0] + 12], 0.35, 1.6, 3000);
  bass(t, ch.root + 12, 0.4, 1.1);
});

// E. End card: final hit, open chord, shimmer, the button click.
impact(C.End, 0.9);
kick(C.End, 1.1);
pad(C.End, [45, 57, 64, 67, 71, 76], DUR - C.End - 1.2, 0.9, 1600);
bass(C.End, 33 + 12, 2.5, 0.9);
[76, 79, 83, 88].forEach((m, i) => pluck(C.End + 0.4 + i * 0.32, m, 0.7, (i % 2 ? 1 : -1) * 0.4));
uiClick(C.End + 118 / FPS);

/* ── mixdown ── */
// sidechain envelope from kick times
const duck = new Float32Array(N).fill(1);
for (const t of kicks) {
  const s0 = Math.round(t * SR);
  for (let i = 0; i < SR * 0.3; i++) {
    const k = s0 + i;
    if (k >= N) break;
    duck[k] = Math.min(duck[k], 1 - 0.55 * Math.exp(-i / SR / 0.07));
  }
}
// Schroeder reverb on the send
function reverb(input, combs, aps) {
  const out = new Float32Array(N);
  for (const [d, fb] of combs) {
    const buf = new Float32Array(d);
    let idx = 0, lpz = 0;
    for (let i = 0; i < N; i++) {
      const y = buf[idx];
      lpz = y * 0.7 + lpz * 0.3;
      buf[idx] = input[i] + lpz * fb;
      out[i] += y;
      idx = (idx + 1) % d;
    }
  }
  for (const d of aps) {
    const buf = new Float32Array(d);
    let idx = 0;
    for (let i = 0; i < N; i++) {
      const b = buf[idx];
      const y = -out[i] + b;
      buf[idx] = out[i] + b * 0.5;
      out[i] = y;
      idx = (idx + 1) % d;
    }
  }
  return out;
}
const revL = reverb(REV, [[1557, 0.84], [1617, 0.84], [1491, 0.84], [1422, 0.84]], [225, 556]);
const revR = reverb(REV, [[1580, 0.84], [1640, 0.84], [1514, 0.84], [1445, 0.84]], [248, 579]);

const outL = new Float32Array(N), outR = new Float32Array(N);
let peak = 0;
for (let i = 0; i < N; i++) {
  const t = i / SR;
  const fade = Math.min(1, t / 0.05) * Math.min(1, (DUR - t) / 0.9);
  outL[i] = Math.tanh((L[i] + DL[i] * duck[i] + revL[i] * 0.22) * 1.1) * fade;
  outR[i] = Math.tanh((R[i] + DR[i] * duck[i] + revR[i] * 0.22) * 1.1) * fade;
  peak = Math.max(peak, Math.abs(outL[i]), Math.abs(outR[i]));
}
const norm = 0.89 / peak;

const data = Buffer.alloc(N * 4);
for (let i = 0; i < N; i++) {
  data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, outL[i] * norm)) * 32767), i * 4);
  data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, outR[i] * norm)) * 32767), i * 4 + 2);
}
const hdr = Buffer.alloc(44);
hdr.write("RIFF", 0); hdr.writeUInt32LE(36 + data.length, 4); hdr.write("WAVE", 8);
hdr.write("fmt ", 12); hdr.writeUInt32LE(16, 16); hdr.writeUInt16LE(1, 20); hdr.writeUInt16LE(2, 22);
hdr.writeUInt32LE(SR, 24); hdr.writeUInt32LE(SR * 4, 28); hdr.writeUInt16LE(4, 32); hdr.writeUInt16LE(16, 34);
hdr.write("data", 36); hdr.writeUInt32LE(data.length, 40);
writeFileSync(new URL("../public/music.wav", import.meta.url), Buffer.concat([hdr, data]));
console.log(`music.wav: ${DUR.toFixed(2)}s, peak ${peak.toFixed(2)} → normalized`, cuts);
