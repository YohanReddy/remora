import { cache } from "react";
import { eq } from "drizzle-orm";
import { db, t } from "@/db";
import type { PayBand, WorthFix } from "@/lib/resume-worth";

export type StoredResult = { band: PayBand; fixes: WorthFix[]; ceilingUsd: number; skills: string[] };

export const getValuation = cache(async (publicId: string) => {
  const [row] = await db.select().from(t.resumeValuations).where(eq(t.resumeValuations.publicId, publicId)).limit(1);
  return row ? { ...row, result: row.result as StoredResult } : null;
});
