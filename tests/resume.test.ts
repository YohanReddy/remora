import { describe, expect, it } from "vitest";
import { analyzeResume } from "@/lib/resume";

const good = `Jane Doe
jane@example.com · +1 415 555 0100 · linkedin.com/in/janedoe · github.com/janedoe

Summary
Backend engineer with 7 years building distributed systems in Go and TypeScript.

Experience
Senior Software Engineer, Acme — 2021 to 2025
• Led migration of 40 services to Kubernetes, cutting infra cost by 30%
• Built event pipeline in Go processing 2M events per day
• Reduced p95 API latency by 45% by redesigning caching with Redis
• Mentored 5 engineers and drove adoption of TypeScript across teams
Software Engineer, Beta — 2018 to 2021
• Developed payments service handling $3M monthly volume
• Implemented CI/CD with GitHub Actions, shipping 20 deploys per week
• Designed PostgreSQL schema for analytics, improving query speed 3x
• Launched React dashboard used by 10,000 customers

Education
B.S. Computer Science, State University — 2014 to 2018

Skills
Go, TypeScript, React, Node.js, PostgreSQL, Redis, Kubernetes, AWS, Docker, Terraform
`.repeat(2);

describe("analyzeResume", () => {
  it("scores a well-structured resume highly", () => {
    const r = analyzeResume(good, 2);
    expect(r.score).toBeGreaterThanOrEqual(70);
    expect(r.sections.experience && r.sections.education && r.sections.skills).toBe(true);
    expect(r.contact.email).toBe(true);
    expect(r.skills).toEqual(expect.arrayContaining(["go", "typescript"]));
    expect(r.match).toBeNull();
  });
  it("caps the score when the PDF has almost no extractable text", () => {
    expect(analyzeResume("Jane Doe resume", 1).score).toBeLessThanOrEqual(25);
  });
  it("reports missing skills against a job description", () => {
    const jd = "We are hiring a backend engineer with strong Rust, Kafka, Go and TypeScript experience to build distributed systems at scale for our platform.";
    const r = analyzeResume(good, 2, jd);
    expect(r.match).not.toBeNull();
    expect(r.match!.matched).toContain("go");
    expect(r.match!.missing).toEqual(expect.arrayContaining(["rust"]));
  });
});
