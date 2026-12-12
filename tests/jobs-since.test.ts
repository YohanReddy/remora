import { PgDialect } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";
import { postedOrSeenSince } from "@/lib/jobs";

describe("postedOrSeenSince", () => {
  it("binds the cutoff as an ISO string, which postgres-js can encode (a Date in a raw expression crashed the dashboard)", () => {
    const since = new Date("2026-12-05T17:27:20.672Z");
    const { sql, params } = new PgDialect().sqlToQuery(postedOrSeenSince(since));
    expect(sql).toContain("coalesce");
    expect(sql).toContain("::timestamptz");
    expect(params).toEqual(["2026-12-05T17:27:20.672Z"]);
  });
});
