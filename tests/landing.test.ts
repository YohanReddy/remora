import { describe, expect, it } from "vitest";
import { comboHub, facetBySlug, FACETS, HUB_BY_SLUG, JOB_HUBS, REGIONS } from "@/lib/taxonomy";
import { REGION_COUNTRIES } from "@/lib/geo";
import { canonicalHub, COMBO_HUBS, dimKey } from "@/lib/landing";

describe("programmatic landing pages", () => {
  it("has a hub for every region and company segment, and a country list for every region", () => {
    for (const f of FACETS) expect(HUB_BY_SLUG.get(`remote-jobs-${f.slug}`)?.query).toEqual({ [f.kind]: f.slug });
    for (const r of REGIONS) expect(REGION_COUNTRIES[r.slug]?.length).toBeGreaterThan(0);
  });

  it("combines only plain category and skill hubs, each dimension under one canonical URL", () => {
    expect(comboHub(HUB_BY_SLUG.get("remote-react")!)).toBe(true);
    expect(comboHub(HUB_BY_SLUG.get("remote-jobs-europe")!)).toBe(false);
    expect(comboHub(HUB_BY_SLUG.get("remote-senior-jobs")!)).toBe(false);
    expect(comboHub(HUB_BY_SLUG.get("remote-software-engineer")!)).toBe(false);
    // remote-ai-engineer is an alias of the ai-ml category: its combos point at remote-ai-ml.
    expect(canonicalHub(HUB_BY_SLUG.get("remote-ai-engineer")!).slug).toBe("remote-ai-ml");
    expect(new Set(COMBO_HUBS.map((h) => dimKey(h.query))).size).toBe(COMBO_HUBS.length);
  });

  it("names combinations the way people search for them", () => {
    const react = HUB_BY_SLUG.get("remote-react")!;
    expect(`${react.title} ${facetBySlug("europe")!.phrase}`).toBe("Remote React Jobs in Europe");
    expect(`${react.title} ${facetBySlug("yc-startups")!.phrase}`).toBe("Remote React Jobs at YC startups");
    expect(facetBySlug("nowhere")).toBeNull();
  });

  it("keeps hub slugs from colliding with the fixed /jobs routes", () => {
    for (const h of JOB_HUBS) expect(["company", "country"]).not.toContain(h.slug);
  });
});
