import { describe, expect, it } from "vitest";
import { eligibility } from "@/lib/geo";

const job = (o: Partial<{ remoteType: string; remoteScope: string | null; countries: string[] }>) => ({ remoteType: "remote", remoteScope: null, countries: [], ...o });

describe("eligibility", () => {
  it("is yes for worldwide roles and listed countries", () => {
    expect(eligibility(job({ remoteScope: "worldwide" }), "IN")).toBe("yes");
    expect(eligibility(job({ remoteScope: "region", countries: ["DE", "FR"] }), "FR")).toBe("yes");
  });
  it("is no when other countries are named", () => {
    expect(eligibility(job({ remoteScope: "countries", countries: ["US"] }), "IN")).toBe("no");
  });
  it("is unknown when the posting names no place", () => {
    expect(eligibility(job({}), "IN")).toBe("unknown");
  });
  it("stays out of hybrid/on-site roles and unknown visitors", () => {
    expect(eligibility(job({ remoteType: "hybrid", countries: ["US"] }), "US")).toBeNull();
    expect(eligibility(job({ remoteScope: "worldwide" }), null)).toBeNull();
  });
});
