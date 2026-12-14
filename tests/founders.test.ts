import { describe, expect, it } from "vitest";
import { decodeEntities, isOwnFounderTitle, linkNear, looksLikeName, parseJsonLdFounders, parseTeamBlocks, parseYcPage, publishedEmailFor, robotsDisallows, textBlocks, ycUrlFor } from "@/ingest/founders";

const ycHtml = (founders: unknown[]) => {
  const json = JSON.stringify({ component: "ShowPage", props: { company: { name: "Acme", founders } } });
  return `<div id="app" data-page="${json.replace(/&/g, "&amp;").replace(/"/g, "&quot;")}"></div>`;
};

describe("parseYcPage", () => {
  it("reads founders with title, LinkedIn and X from the page payload", () => {
    const html = ycHtml([
      { full_name: "Jane Doe", title: "Founder/CEO", linkedin_url: "https://www.linkedin.com/in/janedoe/", twitter_url: "https://x.com/jane", is_active: true, has_email: true },
      { full_name: "Old Partner", title: "Co-founder", is_active: false },
    ]);
    const out = parseYcPage(html, "https://www.ycombinator.com/companies/acme");
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ name: "Jane Doe", title: "Founder/CEO", linkedinUrl: "https://www.linkedin.com/in/janedoe/", twitterUrl: "https://x.com/jane", email: null, source: "yc" });
  });
  it("drops links that aren't on LinkedIn or X", () => {
    const out = parseYcPage(ycHtml([{ full_name: "Jane Doe", linkedin_url: "https://evil.example/in/x", twitter_url: "https://evil.example/jane" }]), "u");
    expect(out[0].linkedinUrl).toBeNull();
    expect(out[0].twitterUrl).toBeNull();
  });
  it("returns nothing for a page without the payload", () => {
    expect(parseYcPage("<html></html>", "u")).toEqual([]);
  });
});

describe("ycUrlFor", () => {
  it("prefers the stored YC URL and falls back to the slug for YC companies", () => {
    expect(ycUrlFor({ slug: "acme", sourceRef: "https://www.ycombinator.com/companies/acme-inc", batch: "W21", source: "yc" })).toBe("https://www.ycombinator.com/companies/acme-inc");
    expect(ycUrlFor({ slug: "acme", sourceRef: "greenhouse:acme", batch: "W21", source: "ats" })).toBe("https://www.ycombinator.com/companies/acme");
    expect(ycUrlFor({ slug: "acme", sourceRef: "greenhouse:acme", batch: null, source: "ats" })).toBeNull();
  });
});

describe("looksLikeName", () => {
  it("accepts real names and rejects headings and roles", () => {
    for (const n of ["Jane Doe", "Jean-Luc Picard", "Ana María López", "Seán O'Neil"]) expect(looksLikeName(n)).toBe(true);
    for (const n of ["Our Team", "Meet The Founders", "Co-Founder & CEO", "Jane", "Read More", "Head Of Product", "jane doe", "Jane Doe, CEO", "Samar's Journey"]) expect(looksLikeName(n)).toBe(false);
  });
});

describe("parseTeamBlocks", () => {
  it("pairs a name with the founder role next to it", () => {
    const blocks = textBlocks(`<h2>Our team</h2><div><h3>Jane Doe</h3><p>Co-founder &amp; CEO</p></div><div><h3>Sam Lee</h3><p>Head of Sales</p></div><div><h3>Ravi Kumar</h3><p>Founder, CTO</p></div>`);
    expect(parseTeamBlocks(blocks).map((p) => [p.name, p.title])).toEqual([["Jane Doe", "Co-founder & CEO"], ["Ravi Kumar", "Founder, CTO"]]);
  });
  it("reads a name and role in one line, keeping hyphenated names whole", () => {
    expect(parseTeamBlocks(["Jean-Luc Picard, Co-Founder"]).map((p) => p.name)).toEqual(["Jean-Luc Picard"]);
    expect(parseTeamBlocks(["Jane Doe – Founder & CEO"]).map((p) => p.title)).toEqual(["Founder & CEO"]);
  });
  it("ignores prose that merely mentions founders", () => {
    expect(parseTeamBlocks(["Acme Corp", "We help founders ship faster and our customers love it every single day of the week."])).toEqual([]);
    expect(parseTeamBlocks(["Built by founders", "For Founders"])).toEqual([]);
  });
});

describe("isOwnFounderTitle", () => {
  it("accepts founder roles at this company", () => {
    for (const t of ["Co-founder & CEO", "Founder, CTO", "Co-Founder and Chief Technology Officer", "Founder/President", "Co-founder, ClickHouse"]) expect(isOwnFounderTitle(t, "ClickHouse")).toBe(true);
  });
  it("rejects people who founded something else", () => {
    for (const t of ["Partner at Uncork and Co-founder of Huddle", "Founder & CEO, STLabs", "Former CEO & Co-founder of Rockset", "Head of Sales"]) expect(isOwnFounderTitle(t, "Tailscale")).toBe(false);
  });
});

describe("parseJsonLdFounders", () => {
  it("reads Organization.founder and founder Person nodes", () => {
    const html = `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "Organization", founder: [{ "@type": "Person", name: "Jane Doe", sameAs: ["https://www.linkedin.com/in/janedoe"] }, { "@type": "Person", name: "Acme" }] })}</script>
      <script type="application/ld+json">{"@type":"Person","name":"Ravi Kumar","jobTitle":"Co-founder & CTO"}</script>
      <script type="application/ld+json">not json</script>`;
    expect(parseJsonLdFounders(html)).toEqual([
      { name: "Jane Doe", title: "Founder", linkedinUrl: "https://www.linkedin.com/in/janedoe", twitterUrl: null },
      { name: "Ravi Kumar", title: "Co-founder & CTO", linkedinUrl: null, twitterUrl: null },
    ]);
  });
});

describe("linkNear", () => {
  it("picks the LinkedIn profile closest to the name", () => {
    const html = `<div><a href="https://www.linkedin.com/in/other">x</a>${"·".repeat(300)}<h3>Jane Doe</h3><a href="https://www.linkedin.com/in/janedoe?trk=1">in</a></div>`;
    expect(linkNear(html, "Jane Doe", "linkedin")).toBe("https://www.linkedin.com/in/janedoe");
    expect(linkNear(html, "Nobody Here", "linkedin")).toBeNull();
  });
});

describe("publishedEmailFor", () => {
  const html = `<a href="mailto:jane@acme.com">Email Jane</a> hello@acme.com rdoe@acme.com jane@gmail.com sales@acme.com`;
  it("keeps only a published company address that names the founder", () => {
    expect(publishedEmailFor(html, "Jane Doe", "acme.com")).toBe("jane@acme.com");
    expect(publishedEmailFor(html, "Rita Doe", "acme.com")).toBe("rdoe@acme.com");
    expect(publishedEmailFor(html, "Sam Lee", "acme.com")).toBeNull();
  });
  it("never accepts another domain", () => {
    expect(publishedEmailFor(`jane@gmail.com`, "Jane Doe", "acme.com")).toBeNull();
    expect(publishedEmailFor(`jane@acme.com.evil.io`, "Jane Doe", "acme.com")).toBeNull();
  });
});

describe("robotsDisallows", () => {
  it("uses our own group when present, else *", () => {
    const txt = "User-agent: *\nDisallow: /private\n\nUser-agent: RemoraBot\nUser-agent: Other\nDisallow: /\n";
    expect(robotsDisallows(txt)).toEqual(["/"]);
    expect(robotsDisallows("User-agent: *\nDisallow: /team # no\nDisallow:\n")).toEqual(["/team"]);
    expect(robotsDisallows("")).toEqual([]);
  });
});

describe("decodeEntities", () => {
  it("decodes named and numeric entities", () => {
    expect(decodeEntities("Tom &amp; Jerry &#39;s &#x2019; &quot;x&quot;")).toBe(`Tom & Jerry 's ’ "x"`);
  });
});
