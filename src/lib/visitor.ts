import { cookies, headers } from "next/headers";
import { cache } from "react";
import { COUNTRY_BY_CODE, type Country } from "./geo";

/** Cookie set when a visitor picks "I can work from" themselves; it beats the IP guess (VPNs, travel). */
export const COUNTRY_COOKIE = "remora-country";

export type VisitorGeo = {
  /** Best guess at where the visitor can work from: their own pick, else Vercel's IP geolocation. */
  country: Country | null;
  /** Where the country came from, so the UI can say "based on your location" only when it is a guess. */
  source: "choice" | "ip" | null;
  city: string | null;
  lat: number | null;
  lng: number | null;
  timezone: string | null;
};

function num(v: string | null) {
  const n = v == null ? NaN : Number(v);
  return Number.isFinite(n) ? n : null;
}

/**
 * Visitor location from Vercel's edge geolocation headers (x-vercel-ip-*), which every request on
 * Vercel carries. Locally there are no such headers: set DEV_GEO_COUNTRY (e.g. "IN") to try it out.
 * Reading headers makes the calling route dynamic; every route that uses this already is.
 */
export const visitorGeo = cache(async (): Promise<VisitorGeo> => {
  const [h, jar] = await Promise.all([headers(), cookies()]);
  const dev = process.env.VERCEL ? undefined : process.env.DEV_GEO_COUNTRY;
  const chosen = COUNTRY_BY_CODE.get(jar.get(COUNTRY_COOKIE)?.value?.toUpperCase() ?? "");
  const ip = COUNTRY_BY_CODE.get((h.get("x-vercel-ip-country") ?? dev ?? "").toUpperCase());
  const city = h.get("x-vercel-ip-city");
  let lat = num(h.get("x-vercel-ip-latitude"));
  let lng = num(h.get("x-vercel-ip-longitude"));
  if ((lat == null || lng == null) && ip) [lat, lng] = [ip.lat, ip.lng];
  return {
    country: chosen ?? ip ?? null,
    source: chosen ? "choice" : ip ? "ip" : null,
    city: city ? safeDecode(city) : null,
    lat,
    lng,
    timezone: h.get("x-vercel-ip-timezone"),
  };
});

function safeDecode(s: string) {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}
