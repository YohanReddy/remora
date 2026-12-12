import { describe, expect, it } from "vitest";
import { annualUsd, textToHtml, canonicalizeUrl, cleanCompanyName, cleanTitle, isPipelinePosting, classifyCategory, classifyLevel, dedupeLocations, normalizePosting, parseSalaryFromText, publicId, sanitizeHtml, slugify, type RawPosting } from "@/ingest/normalize";
import { parseLocation } from "@/lib/geo";

const base: RawPosting = { sourceJobId: "1", title: "Senior Software Engineer", applyUrl: "https://boards.example.com/jobs/1", locations: [] };

describe("parseLocation", () => {
  it("detects countries, regions and remote markers", () => {
    expect(parseLocation("Remote - India").countries).toContain("IN");
    expect(parseLocation("Remote - India").remoteMention).toBe(true);
    expect(parseLocation("Berlin, Germany").countries).toContain("DE");
    expect(parseLocation("Remote (EMEA)").regions).toContain("emea");
    expect(parseLocation("San Francisco, CA").countries).toContain("US");
  });
  it("recognises worldwide and hybrid", () => {
    expect(parseLocation("Remote - Anywhere").worldwide).toBe(true);
    expect(parseLocation("Hybrid - London").hybridMention).toBe(true);
  });
  it("does not treat the US state Georgia as the country when US context is present", () => {
    const p = parseLocation("Atlanta, Georgia, USA");
    expect(p.countries).toContain("US");
    expect(p.countries).not.toContain("GE");
  });
});

describe("classification", () => {
  it("classifies seniority from the title", () => {
    expect(classifyLevel("Senior Backend Engineer")).toBe("senior");
    expect(classifyLevel("Software Engineering Intern")).toBe("intern");
    expect(classifyLevel("Staff Engineer")).not.toBeNull();
    expect(classifyLevel("Software Engineer II")).toBe("mid");
    expect(classifyLevel("Product Designer")).toBeNull();
  });
  it("does not tag every 'manager' as a lead role", () => {
    expect(classifyLevel("Account Manager")).not.toBe("lead");
  });
  it("classifies job categories", () => {
    expect(classifyCategory("Senior Product Designer")).toBe("design");
    expect(classifyCategory("Backend Engineer")).toBe("backend");
  });
});

describe("salary", () => {
  it("parses conservative USD ranges from text", () => {
    expect(parseSalaryFromText("The range is $120,000 - $160,000 per year")).toEqual({ min: 120000, max: 160000, currency: "USD", period: "year" });
    expect(parseSalaryFromText("Pay: $150k–$190k")).toMatchObject({ min: 150000, max: 190000 });
  });
  it("rejects implausible or absent ranges", () => {
    expect(parseSalaryFromText("We raised $50k - $10k")).toBeNull();
    expect(parseSalaryFromText("No salary listed")).toBeNull();
    expect(parseSalaryFromText(null)).toBeNull();
  });
  it("annualises to USD", () => {
    expect(annualUsd(100000, "USD", "year")).toBe(100000);
    expect(annualUsd(50, "USD", "hour")).toBeGreaterThan(90000);
    expect(annualUsd(null, "USD", "year")).toBeNull();
  });
});

describe("urls and ids", () => {
  it("strips tracking params when canonicalising", () => {
    const c = canonicalizeUrl("https://jobs.example.com/a/123?utm_source=x&gh_src=y&id=5");
    expect(c).toContain("id=5");
    expect(c).not.toContain("utm_source");
  });
  it("produces stable 12-char public ids", () => {
    expect(publicId("greenhouse:acme", "42")).toMatch(/^[0-9a-f]{12}$/);
    expect(publicId("greenhouse:acme", "42")).toBe(publicId("greenhouse:acme", "42"));
    expect(publicId("greenhouse:acme", "42")).not.toBe(publicId("lever:acme", "42"));
  });
  it("slugifies titles", () => {
    expect(slugify("Senior Engineer (Rust) — Remote!")).toBe("senior-engineer-rust-remote");
  });
});

describe("sanitizeHtml", () => {
  it("removes scripts, event handlers and javascript: links", () => {
    const out = sanitizeHtml(`<p onclick="x()">Hi</p><script>alert(1)</script><a href="javascript:alert(1)">x</a>`);
    expect(out).not.toMatch(/script|onclick|javascript:/i);
    expect(out).toContain("Hi");
  });
});

describe("dedupeLocations", () => {
  it("drops duplicates, blanks and less specific strings", () => {
    expect(dedupeLocations(["US", "Remote, US", "remote, us", "", null])).toEqual(["Remote, US"]);
  });
});

describe("normalizePosting", () => {
  it("normalizes a remote posting with country scope", () => {
    const n = normalizePosting({ ...base, locations: ["Remote - India"], descriptionHtml: "<p>We use TypeScript and React.</p>" });
    expect(n.remoteType).toBe("remote");
    expect(n.remoteScope).toBe("countries");
    expect(n.countries).toEqual(["IN"]);
    expect(n.skills).toEqual(expect.arrayContaining(["typescript", "react"]));
  });
  it("marks worldwide roles", () => {
    expect(normalizePosting({ ...base, locations: ["Remote - Worldwide"] }).remoteScope).toBe("worldwide");
  });
  it("keeps onsite roles as onsite", () => {
    expect(normalizePosting({ ...base, locations: ["New York, NY"] }).remoteType).toBe("onsite");
  });
  it("prefers an explicit Remote location over a source's 'onsite' flag", () => {
    expect(normalizePosting({ ...base, locations: ["Remote"], workplace: "onsite" }).remoteType).toBe("remote");
  });
  it("decodes entity-escaped HTML once", () => {
    const n = normalizePosting({ ...base, descriptionHtml: "&lt;p&gt;Hello &amp;amp; welcome&lt;/p&gt;" });
    expect(n.descriptionHtml).toContain("<p>");
  });
});

describe("storage helpers", () => {
  it("keeps the content hash stable for identical content and changes it when content changes", () => {
    const a = normalizePosting({ ...base, descriptionHtml: "<p>Build things</p>" });
    const b = normalizePosting({ ...base, descriptionHtml: "<p>Build things</p>", locations: ["Remote"] });
    const c = normalizePosting({ ...base, descriptionHtml: "<p>Build other things</p>" });
    expect(a.contentHash).toBe(b.contentHash); // location isn't part of the large stored columns
    expect(a.contentHash).not.toBe(c.contentHash);
  });
  it("stores text-only descriptions as escaped HTML paragraphs", () => {
    const n = normalizePosting({ ...base, descriptionHtml: null, descriptionText: "First <para>\n\nSecond & last" });
    expect(n.descriptionHtml).toBe("<p>First &lt;para&gt;</p><p>Second &amp; last</p>");
    expect(n.descriptionText).toContain("Second & last");
  });
  it("escapes text in textToHtml", () => {
    expect(textToHtml("a < b\nc")).toBe("<p>a &lt; b<br>c</p>");
  });
});

describe("cleanTitle", () => {
  it("drops leading internal codes", () => {
    expect(cleanTitle("[ISO] Senior Front-end Software Engineer")).toBe("Senior Front-end Software Engineer");
    expect(cleanTitle("[FNG] [VKS] - Mobile Engineer")).toBe("Mobile Engineer");
    expect(cleanTitle("Engineer [Remote]")).toBe("Engineer [Remote]");
    expect(cleanTitle("  Data   Analyst ")).toBe("Data Analyst");
  });
});

describe("cleanCompanyName", () => {
  it("drops board-name suffixes", () => {
    expect(cleanCompanyName("Backblaze External Website")).toBe("Backblaze");
    expect(cleanCompanyName("Bertelsmann-Jobs")).toBe("Bertelsmann");
    expect(cleanCompanyName("Acme Careers")).toBe("Acme");
    expect(cleanCompanyName("Jobs for Humanity")).toBe("Jobs for Humanity");
    expect(cleanCompanyName("Careers")).toBe("Careers");
  });
});

describe("isPipelinePosting", () => {
  it("spots talent-pool postings, not real roles", () => {
    expect(isPipelinePosting("Join Our Engineering Talent Network")).toBe(true);
    expect(isPipelinePosting("expression of interest")).toBe(true);
    expect(isPipelinePosting("General Application")).toBe(true);
    expect(isPipelinePosting("Talent Acquisition Partner")).toBe(false);
    expect(isPipelinePosting("Senior Engineer, Network Infrastructure")).toBe(false);
  });
});
