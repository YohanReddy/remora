import { afterEach, describe, expect, it, vi } from "vitest";
import { parsePersonioXml, personio, recruitee, smartrecruiters, workable } from "@/ingest/adapters";
import { FetchError, getJson, resetCooldowns } from "@/ingest/http";
import { discoverBoard } from "@/ingest/startups";
import { normalizePosting } from "@/ingest/normalize";

/** Route fetch() by URL substring; unmatched URLs answer 404. A number body answers with that status. */
function stubFetch(routes: Record<string, unknown>) {
  const calls: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      calls.push(url);
      const key = Object.keys(routes).find((k) => url.includes(k));
      if (!key) return new Response("Not Found", { status: 404 });
      const body = routes[key];
      if (typeof body === "number") return new Response("", { status: body, headers: { "retry-after": "0" } });
      return typeof body === "string" ? new Response(body, { status: 200 }) : Response.json(body);
    }),
  );
  return calls;
}

afterEach(() => {
  vi.unstubAllGlobals();
  resetCooldowns();
});

describe("workable", () => {
  it("maps the public widget feed, trusting only a positive remote flag", async () => {
    stubFetch({
      "apply.workable.com/api/v1/widget/accounts/acme": {
        name: "Acme",
        jobs: [
          {
            title: "Backend Engineer - EMEA Remote",
            shortcode: "AB12",
            employment_type: "Full-time",
            telecommuting: true,
            department: "Engineering",
            url: "https://apply.workable.com/j/AB12",
            published_on: "2026-11-30",
            country: "France",
            city: "Paris",
            locations: [{ country: "France", countryCode: "FR", city: "Paris", region: "Île-de-France", hidden: false }],
            description: "<p>Build things at Acme.</p>",
          },
          { title: "Office Manager", shortcode: "CD34", telecommuting: false, url: "https://apply.workable.com/j/CD34", city: "Berlin", country: "Germany" },
        ],
      },
    });
    const board = await workable.fetchBoard("acme");
    expect(board.companyName).toBe("Acme");
    const [remote, office] = board.postings;
    expect(remote).toMatchObject({
      sourceJobId: "AB12",
      applyUrl: "https://apply.workable.com/j/AB12",
      workplace: "remote",
      explicitCountries: ["FR"],
      locations: ["Paris, Île-de-France, France"],
      department: "Engineering",
    });
    expect(remote.postedAt?.toISOString()).toBe("2026-11-30T00:00:00.000Z");
    expect(office.workplace).toBeNull();
    expect(office.locations).toEqual(["Berlin, Germany"]);
  });
});

describe("recruitee", () => {
  it("maps offers with workplace flags, salary and requirements", async () => {
    stubFetch({
      "acme.recruitee.com/api/offers/": {
        offers: [
          {
            id: 7,
            slug: "data-engineer",
            title: "Data Engineer",
            status: "published",
            description: "<p>Pipelines.</p>",
            requirements: "<ul><li>SQL</li></ul>",
            careers_url: "https://careers.acme.com/o/data-engineer",
            company_name: "Acme",
            location: "Remote job",
            country_code: "NL",
            locations: [{ city: "Amsterdam", country: "Netherlands", country_code: "NL" }],
            remote: true,
            hybrid: false,
            on_site: false,
            employment_type_code: "fulltime_permanent",
            salary: { min: "60000", max: "80000", currency: "EUR", period: "year" },
            published_at: "2026-11-10 07:45:05 UTC",
          },
          { id: 8, slug: "draft", title: "Draft", status: "draft", careers_url: "https://careers.acme.com/o/draft" },
        ],
      },
    });
    const board = await recruitee.fetchBoard("acme");
    expect(board.companyName).toBe("Acme");
    expect(board.postings).toHaveLength(1);
    const [p] = board.postings;
    expect(p).toMatchObject({
      sourceJobId: "7",
      workplace: "remote",
      explicitCountries: ["NL", "NL"],
      employmentType: "fulltime permanent",
      salary: { min: 60000, max: 80000, currency: "EUR", period: "year" },
    });
    expect(p.descriptionHtml).toContain("<h3>Requirements</h3><ul><li>SQL</li></ul>");
    expect(p.postedAt?.toISOString()).toBe("2026-11-10T07:45:05.000Z");
  });
});

describe("smartrecruiters", () => {
  const listing = (id: string, remote: boolean) => ({
    id,
    name: `Role ${id}`,
    company: { identifier: "acme", name: "Acme Inc" },
    releasedDate: "2026-12-02T13:23:09.172Z",
    location: { city: "Warsaw", region: remote ? "Remote" : "Masovia", country: "pl", remote, hybrid: false, fullLocation: `Warsaw, ${remote ? "Remote" : "Masovia"}, Poland` },
    department: { label: "Engineering" },
    typeOfEmployment: { label: "Full-time" },
  });

  it("fetches descriptions only for publishable (remote/hybrid) postings", async () => {
    const calls = stubFetch({
      "postings/1": {
        ...listing("1", true),
        postingUrl: "https://jobs.smartrecruiters.com/acme/1-role",
        jobAd: { sections: { jobDescription: { title: "Job Description", text: "<p>Ship it.</p>" }, additionalInformation: { title: "Additional", text: "" } } },
      },
      "companies/acme/postings?": { totalFound: 2, content: [listing("1", true), listing("2", false)] },
    });
    const board = await smartrecruiters.fetchBoard("acme");
    expect(board.companyName).toBe("Acme Inc");
    const [remote, onsite] = board.postings;
    expect(remote).toMatchObject({
      applyUrl: "https://jobs.smartrecruiters.com/acme/1-role",
      descriptionHtml: "<h3>Job Description</h3><p>Ship it.</p>",
      explicitCountries: ["PL"],
      workplace: "remote",
    });
    expect(onsite.descriptionHtml).toBeNull();
    expect(onsite.applyUrl).toBe("https://jobs.smartrecruiters.com/acme/2");
    expect(calls.some((u) => u.includes("postings/2"))).toBe(false);
  });

  it("fetches descriptions for postings that have none stored first", async () => {
    const calls = stubFetch({
      "postings/1": { ...listing("1", true), jobAd: { sections: { a: { text: "<p>One</p>" } } } },
      "postings/2": { ...listing("2", true), jobAd: { sections: { a: { text: "<p>Two</p>" } } } },
      "companies/acme/postings?": { totalFound: 2, content: [listing("1", true), listing("2", true)] },
    });
    await smartrecruiters.fetchBoard("acme", { described: new Set(["1"]) });
    const details = calls.filter((u) => /postings\/\d/.test(u));
    expect(details[0]).toContain("postings/2");
  });

  it("fails the board when a detail request is rate-limited", async () => {
    stubFetch({
      "postings/1": 429,
      "companies/acme/postings?": { totalFound: 1, content: [listing("1", true)] },
    });
    await expect(smartrecruiters.fetchBoard("acme")).rejects.toMatchObject({ status: 429 });
  });

  it("makes no detail requests when probing", async () => {
    const calls = stubFetch({ "companies/acme/postings?": { totalFound: 1, content: [listing("1", true)] } });
    const board = await smartrecruiters.fetchBoard("acme", { probe: true });
    expect(board.postings).toHaveLength(1);
    expect(calls).toHaveLength(1);
  });

  it("returns an empty board for unknown companies (the API answers 200)", async () => {
    stubFetch({ "companies/nobody/postings?": { offset: 0, limit: 100, totalFound: 0, content: [] } });
    expect((await smartrecruiters.fetchBoard("nobody")).postings).toEqual([]);
  });
});

describe("personio", () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<workzag-jobs>
<position>
    <id>42</id>
    <subcompany>Acme GmbH &amp; Co. KG</subcompany>
    <office>Remote</office>
    <additionalOffices><office>Berlin</office></additionalOffices>
    <department>Engineering</department>
    <name>Senior Frontend Engineer (m/f/d)</name>
    <jobDescriptions>
        <jobDescription>
            <name>Your tasks</name>
            <value><![CDATA[<ul><li>Build the UI</li></ul>]]></value>
        </jobDescription>
        <jobDescription>
            <name>Empty</name>
            <value></value>
        </jobDescription>
    </jobDescriptions>
    <employmentType>permanent</employmentType>
    <schedule>full-time</schedule>
    <createdAt>2026-11-26T13:59:59+00:00</createdAt>
    <salaryInformation>
        <min>90000.00</min>
        <max>110000.00</max>
        <currencyCode>EUR</currencyCode>
        <type>yearly</type>
    </salaryInformation>
    <applyUrl>https://acme.jobs.personio.de/job/42</applyUrl>
</position>
</workzag-jobs>`;

  it("parses positions, sections, offices and salary", () => {
    const { companyName, postings } = parsePersonioXml(xml);
    expect(companyName).toBe("Acme GmbH & Co. KG");
    expect(postings).toHaveLength(1);
    expect(postings[0]).toMatchObject({
      sourceJobId: "42",
      title: "Senior Frontend Engineer (m/f/d)",
      descriptionHtml: "<h3>Your tasks</h3><ul><li>Build the UI</li></ul>",
      applyUrl: "https://acme.jobs.personio.de/job/42",
      locations: ["Remote", "Berlin"],
      employmentType: "full-time",
      department: "Engineering",
      salary: { min: 90000, max: 110000, currency: "EUR", period: "year" },
    });
    expect(postings[0].postedAt?.toISOString()).toBe("2026-11-26T13:59:59.000Z");
  });

  it("reads a 'Remote' office as a remote job after normalization", () => {
    const [p] = parsePersonioXml(xml).postings;
    expect(normalizePosting(p).remoteType).toBe("remote");
  });

  it("falls back to jobs.personio.com when the .de board is missing", async () => {
    const calls = stubFetch({ "acme.jobs.personio.com/xml": xml });
    const board = await personio.fetchBoard("acme");
    expect(board.postings).toHaveLength(1);
    expect(calls[0]).toContain("acme.jobs.personio.de/xml");
    expect(calls[1]).toContain("acme.jobs.personio.com/xml");
  });

  it("rejects a payload that isn't a Personio feed", () => {
    expect(() => parsePersonioXml("<html>login</html>")).toThrow(FetchError);
  });
});

describe("rate limits", () => {
  it("pauses a whole site after a 429, even when Retry-After says 0", async () => {
    const calls = stubFetch({ "a.recruitee.com": 429, "b.recruitee.com": { offers: [] }, "api.lever.co": [] });
    await expect(getJson("https://a.recruitee.com/api/offers/")).rejects.toMatchObject({ status: 429, retriable: true });
    // Another company's subdomain on the same site fails fast, without a request.
    await expect(getJson("https://b.recruitee.com/api/offers/")).rejects.toMatchObject({ status: 429 });
    expect(calls).toHaveLength(1);
    // Other sites are unaffected.
    await expect(getJson("https://api.lever.co/v0/postings/x")).resolves.toEqual([]);
  });
});

describe("discoverBoard", () => {
  const company = { name: "Acme", domain: "acme.com" };

  it("returns null when every probe answers 'no board'", async () => {
    stubFetch({ "companies/acme/postings?": { totalFound: 0, content: [] } });
    await expect(discoverBoard(company, ["workable", "recruitee", "smartrecruiters"])).resolves.toBeNull();
  });

  it("throws instead of reporting 'no board' when a probe was rate-limited", async () => {
    stubFetch({ "apply.workable.com": 429 });
    await expect(discoverBoard(company, ["workable", "recruitee"])).rejects.toMatchObject({ status: 429 });
  });

  it("still returns a board found despite another system rate-limiting", async () => {
    stubFetch({
      "apply.workable.com": 429,
      "acme.recruitee.com/api/offers/": { offers: [{ id: 1, slug: "x", title: "Engineer", careers_url: "https://acme.recruitee.com/o/x", company_name: "Acme" }] },
    });
    await expect(discoverBoard(company, ["workable", "recruitee"])).resolves.toMatchObject({ type: "recruitee", token: "acme" });
  });
});
