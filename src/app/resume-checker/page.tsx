import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { and, count, eq, gte } from "drizzle-orm";
import { db, t } from "@/db";
import { ResumeChecker } from "@/components/resume-checker";
import { PanelHeader } from "@/components/chart-panel";
import { getViewer } from "@/lib/session";

export const metadata: Metadata = {
  title: "Free ATS resume checker",
  description: "Upload your resume PDF and get an ATS readability score, formatting problems, missing skills and a match score against any job description.",
  ...pageMeta("/resume-checker"),
};

export default async function ResumeCheckerPage() {
  const { user, ent } = await getViewer();
  let used = 0;
  if (user) {
    const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    [{ used }] = await db.select({ used: count() }).from(t.resumeChecks).where(and(eq(t.resumeChecks.userId, user.id), gte(t.resumeChecks.createdAt, monthStart)));
  }
  return (
    <>
    <PanelHeader
      meta={<span>Free with an account · 3 checks a month · never stored</span>}
      title="How do robots read your resume?"
      intro="See how applicant tracking systems read your resume, what's missing for a specific job, and what to fix first. Your file is analysed in memory and never stored."
    />
    <div className="mx-auto max-w-4xl px-4 pt-12 pb-20">
      <ResumeChecker signedIn={!!user} remaining={user ? Math.max(0, ent.features.resumeChecksPerMonth - used) : 0} limit={ent.features.resumeChecksPerMonth} premium={ent.premium} />
    </div>
    </>
  );
}
