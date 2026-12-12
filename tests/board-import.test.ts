import { describe, expect, it } from "vitest";
import { AGENCY_NAME, assessBoard } from "@/ingest/board-import";
import { interleaveDue } from "@/ingest/run";
import type { RawPosting } from "@/ingest/normalize";

let id = 0;
const posting = (title: string, workplace: RawPosting["workplace"], locations = ["Berlin, Germany"]): RawPosting => ({
  sourceJobId: String(++id),
  title,
  applyUrl: `https://example.com/jobs/${id}`,
  locations,
  workplace,
  descriptionHtml: "<p>Join our team.</p>",
});
const many = (n: number, f: (i: number) => RawPosting) => Array.from({ length: n }, (_, i) => f(i));

describe("board import quality gate", () => {
  it("imports an ordinary employer board with some remote roles", () => {
    const postings = [posting("Senior Backend Engineer", "remote"), posting("Product Designer", "onsite"), posting("Data Analyst", "hybrid")];
    const v = assessBoard({ companyName: "Acme Robotics", token: "acme", postings });
    expect(v.action).toBe("import");
    expect(v.stats).toMatchObject({ postings: 3, remote: 2 });
  });

  it("skips empty boards and boards with nothing we would publish", () => {
    expect(assessBoard({ companyName: "Acme", token: "acme", postings: [] })).toMatchObject({ action: "skip", reason: "empty board" });
    const onsite = [posting("Store Manager", "onsite"), posting("Barista", "onsite")];
    expect(assessBoard({ companyName: "Acme Coffee", token: "acme", postings: onsite })).toMatchObject({ action: "skip", reason: "no remote or hybrid roles" });
  });

  it("holds agency and staffing boards by name or slug", () => {
    const postings = [posting("Software Engineer", "remote")];
    expect(assessBoard({ companyName: "Sweat Pants Agency", token: "sweat-pants-agency", postings }).action).toBe("hold");
    expect(assessBoard({ companyName: null, token: "globex-staffing", postings }).action).toBe("hold");
    expect(assessBoard({ companyName: "Initech Recruitment Ltd", token: "initech", postings }).action).toBe("hold");
  });

  it("does not treat ordinary names containing similar letters as agencies", () => {
    for (const name of ["Recruitee", "Talentful", "Agentic Labs", "Placer.ai", "Staffbase"]) expect(name).not.toMatch(AGENCY_NAME);
  });

  it("holds large boards where nearly everything is flagged remote", () => {
    const postings = many(194, (i) => posting(`Caregiver ${i % 60}`, "remote"));
    const v = assessBoard({ companyName: "Caringhand Home Health Solutions, Inc.", token: "caringhand-home-health-solutions", postings });
    expect(v).toMatchObject({ action: "hold" });
    expect(v.reason).toMatch(/194 of 194 postings flagged remote/);
  });

  it("does not hold a small all-remote company", () => {
    const postings = many(40, (i) => posting(`Engineer ${i}`, "remote"));
    expect(assessBoard({ companyName: "Remote First Co", token: "remotefirst", postings }).action).toBe("import");
  });

  it("holds boards that repeat the same few titles", () => {
    const postings = many(60, (i) => posting(i % 2 ? "Delivery Driver" : "Warehouse Associate", i % 3 ? "onsite" : "hybrid"));
    expect(assessBoard({ companyName: "Logistix", token: "logistix", postings })).toMatchObject({ action: "hold", reason: "2 distinct titles across 60 postings" });
  });

  it("holds very large boards", () => {
    const postings = many(1200, (i) => posting(`Role ${i}`, i % 10 ? "onsite" : "remote"));
    expect(assessBoard({ companyName: "MegaCorp", token: "megacorp", postings })).toMatchObject({ action: "hold", reason: "very large board (1200 postings)" });
  });
});

describe("ingestion run ordering", () => {
  it("mixes refreshes and first fetches 3:2, oldest first", () => {
    const r = ["r1", "r2", "r3", "r4", "r5", "r6"];
    const f = ["f1", "f2", "f3", "f4"];
    expect(interleaveDue(r, f, 10)).toEqual(["r1", "r2", "r3", "f1", "f2", "r4", "r5", "r6", "f3", "f4"]);
  });
  it("lets either list fill the run when the other runs out", () => {
    expect(interleaveDue(["r1"], ["f1", "f2", "f3", "f4"], 4)).toEqual(["r1", "f1", "f2", "f3"]);
    expect(interleaveDue(["r1", "r2", "r3", "r4"], [], 3)).toEqual(["r1", "r2", "r3"]);
    expect(interleaveDue([], [], 5)).toEqual([]);
  });
  it("never starves refreshes behind a large import", () => {
    const fresh = Array.from({ length: 5000 }, (_, i) => `f${i}`);
    const refresh = Array.from({ length: 900 }, (_, i) => `r${i}`);
    const firstThousand = interleaveDue(refresh, fresh, 1000);
    expect(firstThousand.filter((x) => x.startsWith("r"))).toHaveLength(600);
  });
});
