import { cookies } from "next/headers";
import { cache } from "react";
import { COUNTRY_BY_CODE, type Country } from "./geo";

/** Cookie set when a visitor picks "I can work from" themselves. */
export const COUNTRY_COOKIE = "remora-country";

export type VisitorGeo = {
  /** The country the visitor picked as where they can work from, if they have. */
  country: Country | null;
  lat: number | null;
  lng: number | null;
};

/**
 * The visitor's own "I can work from" pick. We don't guess location from the IP address.
 * Reading cookies makes the calling route dynamic; every route that uses this already is.
 */
export const visitorGeo = cache(async (): Promise<VisitorGeo> => {
  const jar = await cookies();
  const country = COUNTRY_BY_CODE.get(jar.get(COUNTRY_COOKIE)?.value?.toUpperCase() ?? "") ?? null;
  return { country, lat: country?.lat ?? null, lng: country?.lng ?? null };
});
