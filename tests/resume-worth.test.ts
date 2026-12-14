import { describe, expect, it } from "vitest";
import { docxText, resumeFromForm, ResumeFileError } from "@/lib/resume-file";
import { MAX_RESUME_CHARS, MAX_RESUME_PAGES, submittedText } from "@/lib/resume-text";
import { boardName, inferProfile, valueAt, yearsOfExperience } from "@/lib/resume-worth";

const now = new Date("2026-12-01");
const band = { p25: 100_000, p50: 140_000, p75: 180_000, p90: 220_000, n: 100, scope: "roles" };

describe("yearsOfExperience", () => {
  it("merges overlapping ranges and counts present", () => {
    expect(yearsOfExperience("Acme Jan 2020 – Present\nBeta 2016 - 2020\nSide gig Mar 2018 to Jun 2019", now)).toBe(11);
  });
  it("returns null without ranges", () => expect(yearsOfExperience("No dates here", now)).toBeNull());
});

describe("inferProfile", () => {
  it("reads title, level, category and country", () => {
    const p = inferProfile("Jane Doe\nSenior Backend Engineer\nBerlin, Germany · jane@x.com\nExperience\nAcme 2019 - present", null);
    expect(p.headline).toBe("Senior Backend Engineer");
    expect(p.level).toBe("senior");
    expect(p.category).toBe("backend");
    expect(p.country).toBe("DE");
  });
  it("uses years when the title has no level word", () => {
    const p = inferProfile("Sam Lee\nSoftware Engineer\nExperience\nAcme 2014 - 2024", "US");
    expect(p.level).toBe("lead");
    expect(p.country).toBe("US");
  });
});

describe("valueAt", () => {
  it("maps score onto the band", () => {
    expect(valueAt(0, band)).toBe(100_000);
    expect(valueAt(59, band)).toBe(140_000);
    expect(valueAt(100, band)).toBe(220_000);
    expect(valueAt(80, band)).toBeGreaterThan(valueAt(70, band));
  });
});

it("docxText keeps paragraphs and decodes entities", () => {
  expect(docxText('<w:p><w:r><w:t>R&amp;D Lead</w:t></w:r></w:p><w:p><w:r><w:t>Acme</w:t><w:tab/><w:t>2020</w:t></w:r></w:p>')).toBe("R&D Lead\nAcme\t2020");
});

it("boardName shortens surnames", () => {
  expect(boardName("Jane Q Doe")).toBe("Jane D.");
  expect(boardName("")).toBe("Anonymous");
});

it("ignores degree dates when counting years", () => {
  const p = inferProfile("Ana\nSoftware Engineer\nExperience\nAcme Jan 2021 - Dec 2025\nEducation\nBSc, 2014 - 2018\nSkills\nGo", null);
  expect(p.years).toBe(5);
});

describe("resume text from the browser", () => {
  it("accepts text the browser extracted, capped and with a sane page count", () => {
    expect(submittedText("Jane Doe\nEngineer", "2")).toEqual({ text: "Jane Doe\nEngineer", pages: 2 });
    expect(submittedText("x".repeat(MAX_RESUME_CHARS + 500), "999")).toEqual({ text: "x".repeat(MAX_RESUME_CHARS), pages: MAX_RESUME_PAGES });
    expect(submittedText("text", "nope")?.pages).toBe(1);
    expect(submittedText("   ", "1")).toBeNull();
    expect(submittedText(null, "1")).toBeNull();
  });
  it("prefers sent text over the file and falls back to the file", async () => {
    const withText = new FormData();
    withText.set("text", "Jane Doe");
    withText.set("pages", "1");
    withText.set("file", new File(["not a pdf"], "r.pdf"));
    await expect(resumeFromForm(withText)).resolves.toEqual({ text: "Jane Doe", pages: 1 });
    const fileOnly = new FormData();
    fileOnly.set("file", new File(["not a pdf"], "r.pdf"));
    await expect(resumeFromForm(fileOnly)).rejects.toBeInstanceOf(ResumeFileError);
    await expect(resumeFromForm(new FormData())).rejects.toThrow("Upload a PDF or DOCX file.");
  });
});
