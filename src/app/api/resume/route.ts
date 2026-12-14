import { and, count, eq, gte } from "drizzle-orm";
import { generateText, Output } from "ai";
import { z } from "zod";
import { db, t } from "@/db";
import { getEntitlements } from "@/lib/entitlements";
import { analyzeResume } from "@/lib/resume";
import { resumeFromForm, ResumeFileError } from "@/lib/resume-file";
import { getSession } from "@/lib/session";

export const maxDuration = 60;

const aiSchema = z.object({
  summary: z.string().describe("Two-sentence overall assessment"),
  strengths: z.array(z.string()).max(4),
  improvements: z.array(z.string()).max(6).describe("Specific, actionable improvements"),
  rewrittenBullets: z.array(z.object({ before: z.string(), after: z.string() })).max(3).describe("Rewrite up to 3 weak bullets with measurable impact; never invent numbers, use [X] placeholders"),
});

export async function POST(req: Request) {
  const s = await getSession();
  if (!s?.user) return Response.json({ error: "Sign in to check your resume." }, { status: 401 });
  const ent = await getEntitlements(s.user.id);
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const [{ used }] = await db.select({ used: count() }).from(t.resumeChecks).where(and(eq(t.resumeChecks.userId, s.user.id), gte(t.resumeChecks.createdAt, monthStart)));
  if (used >= ent.features.resumeChecksPerMonth)
    return Response.json({ error: `You've used all ${ent.features.resumeChecksPerMonth} checks this month.`, upgrade: !ent.premium }, { status: 402 });

  const form = await req.formData();
  const jd = String(form.get("jobDescription") ?? "").slice(0, 8000) || null;
  // The browser normally sends the text it read from the PDF; the server parses the file only as a fallback.
  let text: string;
  let pages: number;
  try {
    ({ text, pages } = await resumeFromForm(form));
  } catch (e) {
    if (e instanceof ResumeFileError) return Response.json({ error: e.message }, { status: 400 });
    throw e;
  }

  const analysis = analyzeResume(text, pages, jd);

  // AI review only for plans that include it, only when configured, with strict token caps.
  let usedAi = false;
  if (ent.features.resumeAi && process.env.AI_GATEWAY_API_KEY && analysis.wordCount >= 150) {
    try {
      const { output } = await generateText({
        model: process.env.RESUME_AI_MODEL || "anthropic/claude-haiku-5.5",
        output: Output.object({ schema: aiSchema }),
        maxOutputTokens: 900,
        temperature: 0.2,
        system: "You are a concise, practical resume reviewer for tech and startup roles. Be specific. Never fabricate facts or metrics about the candidate.",
        prompt: `Resume text (truncated):\n"""${text.slice(0, 12000)}"""\n${jd ? `\nTarget job description (truncated):\n"""${jd.slice(0, 4000)}"""` : ""}\n\nAutomated checks that failed: ${analysis.checks.filter((c) => c.status !== "pass").map((c) => c.label).join(", ") || "none"}.`,
      });
      analysis.ai = output;
      usedAi = true;
    } catch (e) {
      console.error("[resume ai]", (e as Error).message);
      analysis.ai = null;
    }
  }

  await db.insert(t.resumeChecks).values({ userId: s.user.id, score: analysis.score, usedAi, result: analysis });
  return Response.json({ analysis, remaining: ent.features.resumeChecksPerMonth - used - 1 });
}
