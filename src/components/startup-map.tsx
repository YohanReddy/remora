"use client";
import "maplibre-gl/dist/maplibre-gl.css";
import * as maplibregl from "maplibre-gl";
import type { GeoJSONSource, LayerSpecification, Map as MLMap } from "maplibre-gl";
import Link from "next/link";
import { Loader2, LocateFixed, Search, X } from "lucide-react";
import { useTheme } from "next-themes";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CITIES, COUNTRIES } from "@/lib/geo";
import { LAND_MASK, dotGrid } from "@/lib/land-dots";
import { STAGES, STARTUP_INDUSTRIES, TEAM_SIZES } from "@/lib/taxonomy";
import { CompanyLogo } from "./company-logo";
import { OptionSelect } from "./option-select";
import { Button } from "./ui/button";
import { Checkbox } from "./ui/checkbox";
import { Input } from "./ui/input";
import { Label } from "./ui/label";

type Point = [number, number, number, 0 | 1, number];
type Card = { id: number; slug: string; name: string; logo: string | null; oneLiner: string | null; city: string | null; country: string | null; teamSize: number | null; remoteJobs: number; industry: string | null; batch: string | null };

const styleUrl = (dark: boolean) => `https://tiles.openfreemap.org/styles/${dark ? "dark" : "positron"}`;

/** Our marker layers, coloured for the basemap underneath. Green = hiring; ink rings otherwise, so they read on the coral land dots. */
const coral = (dark: boolean) => (dark ? "#f5785a" : "#ee6c4d");
function startupLayers(dark: boolean): LayerSpecification[] {
  const ink = dark ? "#f3efe9" : "#1d2026";
  const green = dark ? "#22c55e" : "#16a34a";
  const paper = dark ? "#15181d" : "#fdfbf8";
  const fill = ["case", [">", ["get", "hiring"], 0], green, ink] as const;
  return [
    {
      id: "point-halo",
      type: "circle",
      source: "startups",
      filter: ["!", ["has", "point_count"]],
      paint: { "circle-radius": 11, "circle-color": "rgba(0,0,0,0)", "circle-stroke-width": 1, "circle-stroke-color": dark ? "rgba(243,239,233,0.45)" : "rgba(29,32,38,0.35)" },
    },
    {
      id: "clusters",
      type: "circle",
      source: "startups",
      filter: ["has", "point_count"],
      paint: {
        "circle-color": fill as unknown as string,
        "circle-radius": ["step", ["get", "point_count"], 13, 25, 16, 100, 21, 500, 27],
        "circle-stroke-width": 3,
        "circle-stroke-color": paper,
      },
    },
    {
      id: "cluster-count",
      type: "symbol",
      source: "startups",
      filter: ["has", "point_count"],
      layout: { "text-field": ["get", "point_count_abbreviated"], "text-size": 11, "text-font": ["Noto Sans Bold"] },
      paint: { "text-color": paper },
    },
    {
      id: "point",
      type: "circle",
      source: "startups",
      filter: ["!", ["has", "point_count"]],
      paint: { "circle-color": ["case", ["==", ["get", "hiring"], 1], green, ink], "circle-radius": 4.5, "circle-stroke-width": 2.5, "circle-stroke-color": paper },
    },
  ];
}

/**
 * The zoomed-out globe: a paper layer laid over the basemap with a halftone of land
 * dots on top, all fading away between zoom 3.4 and 4.2 so the street map takes over.
 */
const FADE: [number, number] = [3.4, 4.2];
const fadeOut = (v: number) => ["interpolate", ["linear"], ["zoom"], FADE[0], v, FADE[1], 0] as unknown as number;
// Dots are a fine print screen: they swell only while the whole globe is still small,
// then shrink as you zoom in, so the halftone thins out and dissolves into the street map.
const dotRadius = (k: number) => ["interpolate", ["linear"], ["zoom"], 0, k * 0.3, 2, k, FADE[1], k * 0.6] as unknown as number;
function globeLayers(dark: boolean): LayerSpecification[] {
  return [
    { id: "globe-paper", type: "background", paint: { "background-color": dark ? "#1c2026" : "#efebe5", "background-opacity": fadeOut(1) } },
    {
      id: "globe-sea",
      type: "circle",
      source: "land-dots",
      filter: ["==", ["get", "land"], 0],
      paint: { "circle-color": dark ? "#2b3038" : "#dcd5cd", "circle-radius": dotRadius(0.6), "circle-opacity": fadeOut(1), "circle-pitch-alignment": "viewport" },
    },
    {
      id: "globe-land",
      type: "circle",
      source: "land-dots",
      filter: ["==", ["get", "land"], 1],
      paint: { "circle-color": coral(dark), "circle-radius": dotRadius(1.9), "circle-opacity": fadeOut(1), "circle-pitch-alignment": "viewport" },
    },
  ];
}
const overlayLayers = (dark: boolean) => [...globeLayers(dark), ...startupLayers(dark)];

/** Every grid dot, flagged land or sea from the baked mask. */
function landDots() {
  const mask = Uint8Array.from(atob(LAND_MASK), (c) => c.charCodeAt(0));
  const features = [];
  let i = 0;
  for (const [lng, lat] of dotGrid()) {
    const land = (mask[i >> 3] >> (i & 7)) & 1;
    i++;
    features.push({ type: "Feature" as const, properties: { land }, geometry: { type: "Point" as const, coordinates: [lng, lat] } });
  }
  return { type: "FeatureCollection" as const, features };
}

const OUR_LAYERS = new Set([...overlayLayers(false).map((l) => l.id)]);
const OUR_SOURCES = ["startups", "land-dots"] as const;
maplibregl.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");

/** Basemap labels we keep: a few names, only once zoomed in: countries from zoom 3, cities from 6, towns from 9. Everything else is hidden. */
const KEEP_LABELS: Record<string, number> = { label_country_1: 3, label_country_2: 3, label_country_3: 3, label_city: 6, label_town: 9, place_country_major: 3, place_country_minor: 4, place_country_other: 5, place_city_large: 5, place_city: 6, place_town: 9 };
/** Whether a point faces the viewer on a globe centred at `c` (within 75° of the centre, short of the limb). */
function nearSide(c: { lng: number; lat: number }, lng: number, lat: number) {
  const r = Math.PI / 180;
  const cos = Math.sin(c.lat * r) * Math.sin(lat * r) + Math.cos(c.lat * r) * Math.cos(lat * r) * Math.cos((lng - c.lng) * r);
  return cos > Math.cos(75 * r);
}

const isLabel = (l: { type: string; id: string }) => l.type === "symbol" && !OUR_LAYERS.has(l.id);
const quietLabels = (layers: LayerSpecification[]) =>
  layers.map((l) => {
    if (!isLabel(l)) return l;
    if (!(l.id in KEEP_LABELS)) return { ...l, layout: { ...l.layout, visibility: "none" } } as LayerSpecification;
    return { ...l, minzoom: Math.max(l.minzoom ?? 0, KEEP_LABELS[l.id]) } as LayerSpecification;
  });

/** Zoom-out-and-spin button, sits in the same control group as the zoom buttons. */
class GlobeControl implements maplibregl.IControl {
  private el = document.createElement("div");
  constructor(private onClick: () => void) {
    this.el.className = "maplibregl-ctrl maplibregl-ctrl-group";
    const b = document.createElement("button");
    b.type = "button";
    b.title = "Back to globe";
    b.setAttribute("aria-label", "Back to globe");
    b.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#333" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="margin:auto"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></svg>';
    b.addEventListener("click", this.onClick);
    this.el.append(b);
  }
  onAdd() {
    return this.el;
  }
  onRemove() {
    this.el.remove();
  }
}

const WORLD = { center: [-20, 28] as [number, number], zoom: 2.2 };
export type MapStart = { center: [number, number]; zoom: number };

export function StartupMap({ start = WORLD }: { start?: MapStart }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<MLMap | null>(null);
  const startAt = useRef(start); // read once at init; later prop changes must not rebuild the map
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [loaded, setLoaded] = useState<{ qs: string; points: Point[] } | null>(null);
  const filterQs = new URLSearchParams(filters).toString();
  const points = loaded?.qs === filterQs ? loaded.points : null;
  const [visible, setVisible] = useState<Card[]>([]);
  const [visibleCount, setVisibleCount] = useState(0);
  const [selected, setSelected] = useState<Card | null>(null);
  const [place, setPlace] = useState("");
  const [placeError, setPlaceError] = useState<string | null>(null);
  const [listed, setListed] = useState(false); // the list has been computed for the map at least once
  const [ready, setReady] = useState(false);
  const cache = useRef(new Map<number, Card>());
  const { resolvedTheme } = useTheme();
  const dark = resolvedTheme === "dark";
  const spinning = useRef(false); // idle globe spin; the globe button turns it back on
  const shownDark = useRef<boolean | null>(null); // which basemap the map currently has

  const fetchCards = useCallback(async (ids: number[]) => {
    const missing = ids.filter((id) => !cache.current.has(id));
    if (missing.length) {
      const res: Card[] = await fetch(`/api/companies?ids=${missing.slice(0, 50).join(",")}`).then((r) => r.json());
      res.forEach((c) => cache.current.set(c.id, c));
    }
    return ids.map((id) => cache.current.get(id)).filter(Boolean) as Card[];
  }, []);

  // Load points whenever filters change
  useEffect(() => {
    let live = true;
    fetch(`/api/map/points?${filterQs}`)
      .then((r) => r.json())
      .then((p: Point[]) => live && setLoaded({ qs: filterQs, points: p }));
    return () => {
      live = false;
    };
  }, [filterQs]);

  const geojson = useMemo(
    () => ({
      type: "FeatureCollection" as const,
      features: (points ?? []).map(([id, lng, lat, hiring, size]) => ({ type: "Feature" as const, properties: { id, hiring, size }, geometry: { type: "Point" as const, coordinates: [lng, lat] } })),
    }),
    [points],
  );

  const refreshVisible = useCallback(async () => {
    const m = map.current;
    if (!m || !points) return;
    // Zoomed out, the globe's bounds cover the whole world, so keep what is on the near side instead.
    const inView = m.getZoom() < 3 ? points.filter(([, lng, lat]) => nearSide(m.getCenter(), lng, lat)) : points.filter(([, lng, lat]) => m.getBounds().contains([lng, lat]));
    setVisibleCount(inView.length);
    setListed(true);
    const top = inView.sort((a, b) => b[3] - a[3] || b[4] - a[4]).slice(0, 12);
    setVisible(await fetchCards(top.map((p) => p[0])));
  }, [points, fetchCards]);

  // Init map once
  useEffect(() => {
    if (!el.current || map.current) return;
    const isDark = document.documentElement.classList.contains("dark");
    shownDark.current = isDark;
    const m = new maplibregl.Map({ container: el.current, style: styleUrl(isDark), center: startAt.current.center, zoom: startAt.current.zoom, attributionControl: { compact: true } });
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), "bottom-right");
    m.addControl(
      new GlobeControl(() => {
        // Resume the spin only once the fly-out lands, or the first spin frame would cancel it.
        m.flyTo({ ...WORLD, essential: true });
        m.once("moveend", () => (spinning.current = true));
      }),
      "bottom-right",
    );
    map.current = m;
    m.on("load", () => {
      m.setProjection({ type: "globe" });
      m.addSource("startups", { type: "geojson", data: { type: "FeatureCollection", features: [] }, cluster: true, clusterRadius: 44, clusterMaxZoom: 13, clusterProperties: { hiring: ["+", ["get", "hiring"]] } });
      for (const l of m.getStyle().layers) {
        if (!isLabel(l)) continue;
        if (l.id in KEEP_LABELS) m.setLayerZoomRange(l.id, Math.max(l.minzoom ?? 0, KEEP_LABELS[l.id]), l.maxzoom ?? 24);
        else m.setLayoutProperty(l.id, "visibility", "none");
      }
      m.addSource("land-dots", { type: "geojson", data: landDots() });
      for (const l of overlayLayers(isDark)) m.addLayer(l);
      m.on("click", "clusters", async (e) => {
        const f = m.queryRenderedFeatures(e.point, { layers: ["clusters"] })[0];
        const src = m.getSource("startups") as GeoJSONSource;
        const zoom = await src.getClusterExpansionZoom(f.properties.cluster_id);
        m.easeTo({ center: (f.geometry as unknown as { coordinates: [number, number] }).coordinates, zoom });
      });
      m.on("click", "point", async (e) => {
        const id = e.features?.[0]?.properties?.id as number;
        const [card] = await fetchCards([id]);
        setSelected(card ?? null);
      });
      for (const l of ["clusters", "point"]) {
        m.on("mouseenter", l, () => (m.getCanvas().style.cursor = "pointer"));
        m.on("mouseleave", l, () => (m.getCanvas().style.cursor = ""));
      }
      setReady(true);
    });
    // Slow spin while the whole globe is in view; stops for good once the user touches the map.
    let frame = 0;
    let last = 0;
    spinning.current = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const stop = () => (spinning.current = false);
    for (const ev of ["mousedown", "touchstart", "wheel"] as const) m.on(ev, stop);
    const tick = (t: number) => {
      const dt = Math.min(t - last, 100);
      last = t;
      if (spinning.current && !document.hidden && m.getZoom() < 3.5) {
        const c = m.getCenter();
        m.jumpTo({ center: [c.lng + dt * 0.004, c.lat] }, { spin: true });
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      m.remove();
      map.current = null;
    };
  }, [fetchCards]);

  // Swap basemap and marker colours with the theme, keeping our source and its data.
  useEffect(() => {
    const m = map.current;
    if (!m || !ready || !resolvedTheme || shownDark.current === dark) return;
    shownDark.current = dark;
    m.setStyle(styleUrl(dark), {
      transformStyle: (prev, next) => ({
        ...next,
        projection: { type: "globe" },
        sources: { ...next.sources, ...Object.fromEntries(OUR_SOURCES.filter((k) => prev?.sources[k]).map((k) => [k, prev!.sources[k]])) },
        layers: [...quietLabels(next.layers.filter((l) => !OUR_LAYERS.has(l.id))), ...overlayLayers(dark)],
      }),
    });
    m.once("style.load", () => (m.getSource("startups") as GeoJSONSource | undefined)?.setData(geojson));
  }, [dark, resolvedTheme, ready, geojson]);

  // Push data into the map
  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    (m.getSource("startups") as GeoJSONSource | undefined)?.setData(geojson);
    refreshVisible();
  }, [geojson, refreshVisible, ready]);

  useEffect(() => {
    const m = map.current;
    if (!m) return;
    // The idle spin moves the map every frame; refresh the list for it only every couple of seconds.
    let lastSpin = 0;
    const onMoveEnd = (e: { spin?: boolean } & object) => {
      if ((e as { spin?: boolean }).spin) {
        const now = performance.now();
        if (now - lastSpin < 2000) return;
        lastSpin = now;
      }
      refreshVisible();
    };
    m.on("moveend", onMoveEnd as () => void);
    return () => {
      m.off("moveend", onMoveEnd as () => void);
    };
  }, [refreshVisible]);

  const flyTo = (q: string) => {
    const s = q.trim().toLowerCase();
    if (!s) return;
    // Stop the idle spin first: its next frame would otherwise cancel the flight.
    spinning.current = false;
    const city = CITIES[s] ?? Object.entries(CITIES).find(([k]) => k.startsWith(s))?.[1];
    const c = city ? null : COUNTRIES.find((c) => c.name.toLowerCase().startsWith(s) || c.code.toLowerCase() === s || c.aliases?.includes(s));
    if (!city && !c) return setPlaceError(`No city or country called “${q.trim()}” on the map.`);
    setPlaceError(null);
    if (city) map.current?.flyTo({ center: [city[2], city[1]], zoom: 10, essential: true });
    else if (c) map.current?.flyTo({ center: [c.lng, c.lat], zoom: c.code === "US" || c.code === "CA" || c.code === "AU" || c.code === "BR" || c.code === "IN" || c.code === "CN" ? 3.2 : 5, essential: true });
  };

  const sel = "w-full bg-card";
  const set = (k: string, v: string) => setFilters((f) => { const n = { ...f }; if (v) n[k] = v; else delete n[k]; return n; });

  return (
    <div className="relative grid h-full grid-cols-1 md:grid-cols-[320px_1fr]">
      <aside className="order-2 flex min-h-0 flex-col border-r bg-background md:order-1">
        <div className="flex flex-col gap-2 border-b p-3">
          <form onSubmit={(e) => { e.preventDefault(); flyTo(place); }} className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={place}
              onChange={(e) => {
                const v = e.target.value;
                setPlace(v);
                setPlaceError(null);
                // Picking a suggestion from the list goes there straight away.
                const k = v.trim().toLowerCase();
                if (e.nativeEvent instanceof InputEvent && e.nativeEvent.inputType === "insertReplacementText" && (CITIES[k] || COUNTRIES.some((c) => c.name.toLowerCase() === k))) flyTo(v);
              }}
              placeholder="Go to a city or country…"
              className="h-9 bg-card pr-9 pl-8"
              aria-label="Search location"
              aria-invalid={!!placeError}
              aria-describedby={placeError ? "place-error" : undefined}
              list="places"
            />
            <datalist id="places">
              {COUNTRIES.map((c) => <option key={c.code} value={c.name} />)}
              {Object.keys(CITIES).filter((k) => !k.includes(",")).map((k) => <option key={k} value={k.replace(/\b\w/g, (m) => m.toUpperCase())} />)}
            </datalist>
            <Button type="button" variant="ghost" size="icon-sm" aria-label="Reset view" onClick={() => map.current?.flyTo(WORLD)} className="absolute top-1/2 right-1 -translate-y-1/2 text-muted-foreground">
              <LocateFixed />
            </Button>
          </form>
          {placeError && <p id="place-error" role="status" className="-mt-1 text-xs text-muted-foreground">{placeError}</p>}
          <div className="grid grid-cols-2 gap-2">
            <OptionSelect aria-label="Industry" className={sel} anyLabel="All industries" value={filters.industry} onValueChange={(v) => set("industry", v ?? "")} options={STARTUP_INDUSTRIES.map((i) => ({ value: i.slug, label: i.name }))} />
            <OptionSelect aria-label="Team size" className={sel} anyLabel="Any size" value={filters.size} onValueChange={(v) => set("size", v ?? "")} options={TEAM_SIZES.map((s) => ({ value: s.slug, label: s.name }))} />
            <OptionSelect aria-label="Stage" className={sel} anyLabel="Any stage" value={filters.stage} onValueChange={(v) => set("stage", v ?? "")} options={STAGES.map((s) => ({ value: s, label: s }))} />
            <Label className="h-8 rounded-lg border border-input bg-card px-2.5 font-normal">
              <Checkbox checked={!!filters.hiring} onCheckedChange={(c) => set("hiring", c === true ? "1" : "")} /> Hiring
            </Label>
          </div>
        </div>
        <div className="flex items-center justify-between px-3 py-2 text-xs text-muted-foreground">
          <span className="font-mono">{points && listed ? `${visibleCount.toLocaleString()} startups in view` : "Loading startups…"}</span>
          <span className="flex items-center gap-1"><span className="size-1.5 rounded-full bg-live" /> hiring</span>
        </div>
        <ul className="min-h-0 flex-1 overflow-y-auto">
          {visible.map((c) => (
            <li key={c.id}>
              <Link href={`/startups/company/${c.slug}`} className="flex items-center gap-3 border-t px-3 py-2.5 hover:bg-subtle">
                <CompanyLogo name={c.name} src={c.logo} size={32} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{c.name}</div>
                  <div className="truncate text-xs text-muted-foreground">{c.city}{c.remoteJobs ? ` · ${c.remoteJobs} remote roles` : ""}</div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </aside>
      <div className="relative order-1 h-[55dvh] md:order-2 md:h-auto">
        <div ref={el} style={{ position: "absolute", inset: 0 }} />
        {!points && (
          <div className="absolute top-3 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full bg-card px-3 py-1.5 text-xs shadow-[0_0_0_1px_var(--border),0_4px_12px_-4px_rgb(0_0_0/0.12)]">
            <Loader2 className="size-3.5 animate-spin" /> Loading startups
          </div>
        )}
        {selected && (
          <div className="absolute right-3 bottom-3 left-3 rounded-2xl bg-card p-4 shadow-[0_0_0_1px_var(--border),0_12px_32px_-12px_rgb(0_0_0/0.25)] md:right-auto md:left-3 md:w-80">
            <Button variant="ghost" size="icon" className="absolute top-2 right-2 text-muted-foreground" onClick={() => setSelected(null)} aria-label="Close"><X /></Button>
            <div className="flex items-center gap-3">
              <CompanyLogo name={selected.name} src={selected.logo} size={40} />
              <div className="min-w-0">
                <div className="truncate font-medium">{selected.name}</div>
                <div className="text-xs text-muted-foreground">{[selected.city, selected.industry, selected.teamSize ? `${selected.teamSize} ppl` : null].filter(Boolean).join(" · ")}</div>
              </div>
            </div>
            {selected.oneLiner && <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{selected.oneLiner}</p>}
            <div className="mt-3 flex gap-2">
              <Button asChild size="lg" className="flex-1"><Link href={`/startups/company/${selected.slug}`}>View profile</Link></Button>
              {selected.remoteJobs > 0 && <Button asChild size="lg" variant="outline" className="flex-1"><Link href={`/jobs/company/${selected.slug}`}>{selected.remoteJobs} jobs</Link></Button>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
