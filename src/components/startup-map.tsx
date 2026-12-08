"use client";
import "maplibre-gl/dist/maplibre-gl.css";
import * as maplibregl from "maplibre-gl";
import type { GeoJSONSource, LayerSpecification, Map as MLMap } from "maplibre-gl";
import Link from "next/link";
import { Loader2, LocateFixed, Search } from "lucide-react";
import { useTheme } from "next-themes";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CITIES, COUNTRIES } from "@/lib/geo";
import { STAGES, STARTUP_INDUSTRIES, TEAM_SIZES } from "@/lib/taxonomy";
import { CompanyLogo } from "./company-logo";

type Point = [number, number, number, 0 | 1, number];
type Card = { id: number; slug: string; name: string; logo: string | null; oneLiner: string | null; city: string | null; country: string | null; teamSize: number | null; remoteJobs: number; industry: string | null; batch: string | null };

const styleUrl = (dark: boolean) => `https://tiles.openfreemap.org/styles/${dark ? "dark" : "positron"}`;

/** Our marker layers, coloured for the basemap underneath. Green = hiring. */
const coral = (dark: boolean) => (dark ? "#f5785a" : "#ee6c4d");
function startupLayers(dark: boolean): LayerSpecification[] {
  const accent = coral(dark);
  const green = dark ? "#22c55e" : "#16a34a";
  const halo = dark ? "rgba(15,18,24,0.85)" : "rgba(255,255,255,0.85)";
  return [
    {
      id: "clusters",
      type: "circle",
      source: "startups",
      filter: ["has", "point_count"],
      paint: {
        "circle-color": ["case", [">", ["get", "hiring"], 0], green, accent],
        "circle-opacity": 0.88,
        "circle-radius": ["step", ["get", "point_count"], 14, 25, 18, 100, 24, 500, 32],
        "circle-stroke-width": 3,
        "circle-stroke-color": halo,
      },
    },
    {
      id: "cluster-count",
      type: "symbol",
      source: "startups",
      filter: ["has", "point_count"],
      layout: { "text-field": ["get", "point_count_abbreviated"], "text-size": 12, "text-font": ["Noto Sans Bold"] },
      paint: { "text-color": "#ffffff" },
    },
    {
      id: "point",
      type: "circle",
      source: "startups",
      filter: ["!", ["has", "point_count"]],
      paint: { "circle-color": ["case", ["==", ["get", "hiring"], 1], green, accent], "circle-radius": 6, "circle-stroke-width": 2, "circle-stroke-color": dark ? "#0f1218" : "#fff" },
    },
  ];
}
const OUR_LAYERS = new Set(["clusters", "cluster-count", "point"]);
maplibregl.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");

/** Basemap labels we keep: a few names, only once zoomed in: countries from zoom 3, cities from 6, towns from 9. Everything else is hidden. */
const KEEP_LABELS: Record<string, number> = { label_country_1: 3, label_country_2: 3, label_country_3: 3, label_city: 6, label_town: 9, place_country_major: 3, place_country_minor: 4, place_country_other: 5, place_city_large: 5, place_city: 6, place_town: 9 };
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
    const b = m.getBounds();
    const inView = points.filter(([, lng, lat]) => b.contains([lng, lat]));
    setVisibleCount(inView.length);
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
      for (const l of startupLayers(isDark)) m.addLayer(l);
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
        sources: { ...next.sources, ...(prev?.sources.startups ? { startups: prev.sources.startups } : {}) },
        layers: [...quietLabels(next.layers.filter((l) => !OUR_LAYERS.has(l.id))), ...startupLayers(dark)],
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
    const city = CITIES[s] ?? Object.entries(CITIES).find(([k]) => k.startsWith(s))?.[1];
    if (city) return map.current?.flyTo({ center: [city[2], city[1]], zoom: 10 });
    const c = COUNTRIES.find((c) => c.name.toLowerCase().startsWith(s) || c.code.toLowerCase() === s || c.aliases?.includes(s));
    if (c) map.current?.flyTo({ center: [c.lng, c.lat], zoom: c.code === "US" || c.code === "CA" || c.code === "AU" || c.code === "BR" || c.code === "IN" || c.code === "CN" ? 3.2 : 5 });
  };

  const sel = "h-8 w-full rounded-lg bg-card px-2 text-sm shadow-[0_0_0_1px_var(--border)] outline-none";
  const set = (k: string, v: string) => setFilters((f) => { const n = { ...f }; if (v) n[k] = v; else delete n[k]; return n; });

  return (
    <div className="relative grid h-[calc(100dvh-3.5rem)] grid-cols-1 md:grid-cols-[320px_1fr]">
      <aside className="order-2 flex min-h-0 flex-col border-r bg-background md:order-1">
        <div className="space-y-2 border-b p-3">
          <form onSubmit={(e) => { e.preventDefault(); flyTo(place); }} className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <input value={place} onChange={(e) => setPlace(e.target.value)} placeholder="Go to a city or country…" className="h-9 w-full rounded-lg bg-card pr-9 pl-8 text-sm shadow-[0_0_0_1px_var(--border)] outline-none transition-shadow focus:shadow-[0_0_0_1px_var(--ring),0_0_0_4px_var(--tint-halo)]" aria-label="Search location" list="places" />
            <datalist id="places">
              {COUNTRIES.map((c) => <option key={c.code} value={c.name} />)}
              {Object.keys(CITIES).filter((k) => !k.includes(",")).map((k) => <option key={k} value={k.replace(/\b\w/g, (m) => m.toUpperCase())} />)}
            </datalist>
            <button type="button" aria-label="Reset view" onClick={() => map.current?.flyTo(WORLD)} className="absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
              <LocateFixed className="size-4" />
            </button>
          </form>
          <div className="grid grid-cols-2 gap-2">
            <select aria-label="Industry" className={sel} value={filters.industry ?? ""} onChange={(e) => set("industry", e.target.value)}>
              <option value="">All industries</option>
              {STARTUP_INDUSTRIES.map((i) => <option key={i.slug} value={i.slug}>{i.name}</option>)}
            </select>
            <select aria-label="Team size" className={sel} value={filters.size ?? ""} onChange={(e) => set("size", e.target.value)}>
              <option value="">Any size</option>
              {TEAM_SIZES.map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}
            </select>
            <select aria-label="Stage" className={sel} value={filters.stage ?? ""} onChange={(e) => set("stage", e.target.value)}>
              <option value="">Any stage</option>
              {STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <label className="flex h-8 items-center gap-2 rounded-lg bg-card px-2 text-sm shadow-[0_0_0_1px_var(--border)]">
              <input type="checkbox" className="accent-foreground" checked={!!filters.hiring} onChange={(e) => set("hiring", e.target.checked ? "1" : "")} /> Hiring
            </label>
          </div>
        </div>
        <div className="flex items-center justify-between px-3 py-2 text-xs text-muted-foreground">
          <span className="font-mono">{points ? `${visibleCount.toLocaleString()} startups in view` : "Loading…"}</span>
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
            <button className="absolute top-2 right-2 grid size-8 place-items-center rounded-lg text-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground" onClick={() => setSelected(null)} aria-label="Close">×</button>
            <div className="flex items-center gap-3">
              <CompanyLogo name={selected.name} src={selected.logo} size={40} />
              <div className="min-w-0">
                <div className="truncate font-medium">{selected.name}</div>
                <div className="text-xs text-muted-foreground">{[selected.city, selected.industry, selected.teamSize ? `${selected.teamSize} ppl` : null].filter(Boolean).join(" · ")}</div>
              </div>
            </div>
            {selected.oneLiner && <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{selected.oneLiner}</p>}
            <div className="mt-3 flex gap-2">
              <Link href={`/startups/company/${selected.slug}`} className="flex-1 rounded-lg bg-primary px-3 py-2 text-center text-sm font-medium text-primary-foreground transition-[background-color,scale] duration-150 hover:bg-primary/90 active:scale-[0.96]">View profile</Link>
              {selected.remoteJobs > 0 && <Link href={`/jobs/company/${selected.slug}`} className="flex-1 rounded-lg px-3 py-2 text-center text-sm font-medium shadow-[0_0_0_1px_var(--border)] transition-[background-color,scale] duration-150 hover:bg-accent active:scale-[0.96]">{selected.remoteJobs} jobs</Link>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
