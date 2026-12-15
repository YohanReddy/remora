import { createHash, randomBytes } from "node:crypto";
import { and, count, eq, gte } from "drizzle-orm";
import { headers } from "next/headers";
import { db, t } from "@/db";
import { analyzeResume } from "@/lib/resume";
import { resumeFromForm, ResumeFileError } from "@/lib/resume-file";
import { matchingRoles, pricedFixes, priceBand, readProfile, valueAt, type Valuation } from "@/lib/resume-worth";
import { getSession } from "@/lib/session";
import { visitorGeo } from "@/lib/visitor";

export const maxDuration = 60;

const DAILY = { anon: 5, user: 20 };
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

/** Free, no sign-up: read the resume in memory, price it, keep only the result. */
export async function POST(req: Request) {
  const [s, h] = await Promise.all([getSession(), headers()]);
  const ip = (h.get("cf-connecting-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "");
  const visitor = s?.user?.id ?? `ip:${sha(`${ip}|${process.env.BETTER_AUTH_SECRET ?? ""}`).slice(0, 24)}`;
  const limit = s?.user ? DAILY.user : DAILY.anon;
  const [{ used }] = await db
    .select({ used: count() })
    .from(t.resumeValuations)
    .where(and(eq(t.resumeValuations.visitor, visitor), gte(t.resumeValuations.createdAt, new Date(Date.now() - 86_400_000))));
  if (used >= limit) return Response.json({ error: s?.user ? `That's ${limit} valuations today. Try again tomorrow.` : `That's ${limit} valuations today. Sign in for more.` }, { status: 429 });

  // The browser normally sends the text it read from the file; the server parses the file only as a fallback.
  let text: string;
  let pages: number;
  try {
    ({ text, pages } = await resumeFromForm(await req.formData()));
  } catch (e) {
    if (e instanceof ResumeFileError) return Response.json({ error: e.message }, { status: 400 });
    throw e;
  }
  const analysis = analyzeResume(text, pages);
  if (analysis.wordCount < 80) return Response.json({ error: "We couldn't find enough text in that file. If it's a scan, export it from a word processor instead." }, { status: 400 });

  const fallbackCountry = (await visitorGeo()).country?.code ?? null;
  const profile = await readProfile(text, fallbackCountry);
  const band = await priceBand(profile);
  const valueUsd = valueAt(analysis.score, band);
  const valuation: Valuation = {
    profile,
    score: analysis.score,
    valueUsd,
    ceilingUsd: valueAt(100, band),
    band,
    fixes: pricedFixes(analysis, band),
    skills: analysis.skills.slice(0, 12),
    matches: await matchingRoles(profile, valueUsd),
  };

  const token = randomBytes(18).toString("base64url");
  const publicId = randomBytes(6).toString("base64url");
  await db.insert(t.resumeValuations).values({
    publicId,
    claimHash: sha(token),
    visitor,
    userId: s?.user?.id ?? null,
    headline: profile.headline,
    category: profile.category,
    level: profile.level,
    years: profile.years,
    country: profile.country,
    score: analysis.score,
    valueUsd,
    result: { band, fixes: valuation.fixes, ceilingUsd: valuation.ceilingUsd, skills: valuation.skills },
  });
  return Response.json({ id: publicId, token, valuation });
}
