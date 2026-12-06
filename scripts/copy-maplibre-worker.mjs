// MapLibre v6 loads its web worker from a separate module; serve it from /public so bundlers don't need to know.
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
const src = "node_modules/maplibre-gl/dist";
if (existsSync(src)) {
  mkdirSync("public/maplibre", { recursive: true });
  for (const f of ["maplibre-gl-worker.mjs", "maplibre-gl-shared.mjs"]) copyFileSync(`${src}/${f}`, `public/maplibre/${f}`);
}
