import { describe, expect, it } from "vitest";
import { detectAnomaly, prepareBoard } from "@/ingest/publish";
import type { RawPosting } from "@/ingest/normalize";

const post = (id: string, over: Partial<RawPosting> = {}): RawPosting => ({ sourceJobId: id, title: "Backend Engineer", applyUrl: `https://jobs.example.com/${id}`, locations: ["Remote - US"], ...over });

describe("detectAnomaly", () => {
  it("flags an empty board that previously had jobs", () => {
    expect(detectAnomaly(10, 0)).toMatch(/0 postings/);
  });
  it("flags a sharp drop on larger boards", () => {
    expect(detectAnomaly(100, 20)).toMatch(/dropped/);
  });
  it("allows normal churn and small boards", () => {
    expect(detectAnomaly(100, 80)).toBeNull();
    expect(detectAnomaly(3, 0)).toBeNull();
    expect(detectAnomaly(10, 2)).toBeNull();
    expect(detectAnomaly(0, 0)).toBeNull();
  });
});

describe("prepareBoard", () => {
  it("rejects invalid postings without throwing", () => {
    const { jobs, rejected } = prepareBoard(1, [post("1"), post("2", { applyUrl: "not a url" }), post("", { title: "" })], true);
    expect(jobs).toHaveLength(1);
    expect(rejected).toHaveLength(2);
  });
  it("drops onsite roles when remote-only, but counts them", () => {
    const { jobs, allTypes } = prepareBoard(1, [post("1"), post("2", { locations: ["Paris, France"], title: "Designer" })], true);
    expect(jobs.map((j) => j.sourceJobId)).toEqual(["1"]);
    expect(allTypes).toBe(2);
  });
  it("keeps onsite roles when remote-only is off", () => {
    expect(prepareBoard(1, [post("2", { locations: ["Paris, France"] })], false).jobs).toHaveLength(1);
  });
  it("dedupes repeated ids and identical title+location postings", () => {
    const { jobs } = prepareBoard(1, [post("1"), post("1"), post("3")], true);
    expect(jobs).toHaveLength(1);
  });
  it("keeps the same title in different locations", () => {
    expect(prepareBoard(1, [post("1"), post("2", { locations: ["Remote - India"] })], true).jobs).toHaveLength(2);
  });
});
