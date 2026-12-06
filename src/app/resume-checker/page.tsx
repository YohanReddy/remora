import type { Metadata } from "next";
import { and, count, eq, gte } from "drizzle-orm";
import { db, t } from "@/db";
import { ResumeChecker } from "@/components/resume-checker";
import { getViewer } from "@/lib/session";

export const metadata: Metadata = {
  title: "Free ATS resume checker",
  description: "Upload your resume PDF and get an ATS readability score, formatting problems, missing skills and a match score against any job description.",
  alternates: { canonical: "/resume-checker" },
};

export default async function ResumeCheckerPage() {
  const { user, ent } = await getViewer();
  let used = 0;
  if (user) {
    const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    [{ used }] = await db.select({ used: count() }).from(t.resumeChecks).where(and(eq(t.resumeChecks.userId, user.id), gte(t.resumeChecks.createdAt, monthStart)));
  }
  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <div className="max-w-2xl">
        <h1 className="text-3xl font-semibold tracking-tight">Resume checker</h1>
        <p className="mt-2 text-muted-foreground">See how applicant tracking systems read your resume, what&apos;s missing for a specific job, and what to fix first. Your file is analysed in memory and never stored.</p>
      </div>
      <ResumeChecker signedIn={!!user} remaining={user ? Math.max(0, ent.features.resumeChecksPerMonth - used) : 0} limit={ent.features.resumeChecksPerMonth} premium={ent.premium} />
    </div>
  );
}
