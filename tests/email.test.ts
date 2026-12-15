import { describe, expect, it } from "vitest";
import { alertEmail } from "@/lib/alerts";
import { emailLayout, unsubscribeToken, unsubscribeUrl, verifyUnsubscribeToken } from "@/lib/email";

const job = (over: Record<string, unknown> = {}) =>
  ({
    id: 1, publicId: "p1", slug: "ml-engineer", title: "ML Engineer <script>", locationRaw: null, countries: ["US"], remoteType: "remote", remoteScope: null,
    employmentType: null, experienceLevel: null, category: "ai-ml", department: null, skills: [], salaryMin: null, salaryMax: null, salaryCurrency: null, salaryPeriod: null,
    postedAt: new Date(), firstSeenAt: new Date(), lastSeenAt: new Date(), company: { name: "Acme & Co", slug: "acme", logoUrl: null, domain: null }, ...over,
  }) as never;
const alert = { id: 1, userId: "u1", name: "AI & Machine Learning jobs · open to United States", query: {}, companyIds: [], frequency: "daily", active: true, unsubscribeToken: "tok-1234567890", lastSentAt: null, lastJobIdSent: 0, createdAt: new Date() } as never;

describe("unsubscribe tokens", () => {
  it("round-trips and rejects tampering", () => {
    const tok = unsubscribeToken("user_abc");
    expect(verifyUnsubscribeToken(tok)).toBe("user_abc");
    expect(verifyUnsubscribeToken(tok.replace("user_abc", "user_xyz"))).toBeNull();
    expect(verifyUnsubscribeToken("user_abc.")).toBeNull();
    expect(verifyUnsubscribeToken("garbage")).toBeNull();
  });
  it("builds an absolute one-click link", () => {
    expect(unsubscribeUrl("u1")).toMatch(/^https?:\/\/.+\/api\/unsubscribe\?token=/);
  });
});

describe("email layout", () => {
  it("has one h1, a lang, presentation tables and no web fonts", () => {
    const html = emailLayout("Hello", "<p>x</p>");
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain('<html lang="en"');
    expect(html).toContain('role="presentation"');
    expect(html).not.toMatch(/@font-face|fonts\.googleapis/);
  });
});

describe("alert digest", () => {
  it("escapes job text, ships one-click unsubscribe headers and a plain-text part", () => {
    const m = alertEmail(alert, "a@b.co", [job()], true);
    expect(m.html).toContain("ML Engineer &lt;script&gt;");
    expect(m.html).toContain("Acme &amp; Co");
    expect(m.html).not.toContain("<script>");
    expect(m.headers["List-Unsubscribe"]).toContain("/api/alerts/unsubscribe?token=tok-1234567890");
    expect(m.headers["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
    expect(m.text).toContain("ML Engineer <script>");
    expect(m.subject.length).toBeLessThanOrEqual(80);
  });
  it("words the first and later emails differently", () => {
    expect(alertEmail(alert, "a@b.co", [job()], true).subject).toMatch(/^Your first 1 match:/);
    expect(alertEmail(alert, "a@b.co", [job(), job({ id: 2 })]).subject).toMatch(/^2 new:/);
  });
});
