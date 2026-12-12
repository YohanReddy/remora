import { loadFont as loadSans } from "@remotion/google-fonts/SchibstedGrotesk";
import { loadFont as loadSerif } from "@remotion/google-fonts/InstrumentSerif";
import { loadFont as loadMono } from "@remotion/google-fonts/GeistMono";

/** Remora's "Reef" theme as hex (see src/app/globals.css and src/lib/og.tsx in the app). */
export const C = {
  paper: "#fffcf9",
  wash: "#f9f2ec",
  line: "#eae1da",
  ink: "#141619",
  muted: "#6d6059",
  coral: "#ed6b42",
  coralInk: "#c44323",
  deep: "#93321d",
  live: "#00b753",
  night: "#0f1218",
  nightCard: "#171b22",
  nightLine: "rgba(244,238,230,0.1)",
  cream: "#f4eee6",
  // The landing hero panel (globals.css .hero-panel, Dec 2026): coral panel, tonal darker-coral
  // dots, deep second ink, cream type with a small crisp shadow.
  panel: "#cf5331",
  panelInk: "#b23b20",
  panelDeep: "#892315",
  heroFg: "#fff9f1",
  heroShadow: "0 2px 4px rgba(70,20,8,0.35)",
  heroPill: "rgba(0,0,0,0.18)",
};

export const sans = loadSans("normal", { weights: ["400", "500", "600", "700", "800"], subsets: ["latin"] }).fontFamily;
export const serif = loadSerif("normal", { subsets: ["latin"] }).fontFamily;
loadSerif("italic", { subsets: ["latin"] });
export const mono = loadMono("normal", { weights: ["400", "500"], subsets: ["latin"] }).fontFamily;
