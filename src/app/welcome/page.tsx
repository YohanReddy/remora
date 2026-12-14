import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { count, eq } from "drizzle-orm";
import { ChartPanel, PanelInset } from "@/components/chart-panel";
import { WelcomeForm } from "@/components/welcome-form";
import { db, t } from "@/db";
import { queryFromParams } from "@/lib/job-query";
import { requireUser } from "@/lib/session";
import { visitorGeo } from "@/lib/visitor";

export const metadata: Metadata = { title: "Set up your alert", robots: { index: false } };

/**
 * Where a new account lands once its email is confirmed (via /api/signup/finish): two questions that
 * become the first job alert. The alert picked on the sign-up page, if any, pre-fills them.
 */
export default async function WelcomePage({ searchParams }: PageProps<"/welcome">) {
  const sp = await searchParams;
  const str = (v: unknown) => (typeof v === "string" ? v : undefined);
  const raw = str(sp.next);
  const next = raw && raw.startsWith("/") && !raw.startsWith("//") ? raw : undefined;
  const user = await requireUser(`/welcome?${new URLSearchParams(Object.entries(sp).filter((e): e is [string, string] => typeof e[1] === "string"))}`);

  const [[{ n }], [profile], geo] = await Promise.all([
    db.select({ n: count() }).from(t.alerts).where(eq(t.alerts.userId, user.id)),
    db.select({ country: t.user.country }).from(t.user).where(eq(t.user.id, user.id)),
    visitorGeo(),
  ]);
  // Already has an alert (opened the link twice, or an existing account): nothing to ask.
  if (n > 0) redirect(next ?? "/account/alerts");

  const preset = str(sp.alert) ?? "";
  const q = queryFromParams(new URLSearchParams(preset));
  const role = q.category ?? (q.q ? "keyword" : undefined);
  const where = q.country ?? profile?.country ?? geo.country?.code ?? undefined;

  return (
    <ChartPanel>
      <div className="mx-auto flex max-w-xl flex-col px-4 pt-6 pb-16 sm:pt-12 sm:pb-28">
        <div className="hero-copy text-center">
          <p className="font-mono text-[11.5px] tracking-[0.06em] uppercase opacity-90">You&apos;re in · two questions</p>
          <h1 className="mt-3 font-serif text-[2.8rem] leading-[0.95] tracking-[-0.02em] text-balance sm:text-[3.4rem]">Your first matches, within the hour</h1>
        </div>
        <PanelInset className="mt-8 p-5 sm:p-6">
          <WelcomeForm role={role} keyword={q.q} where={where} preset={preset} freq={str(sp.freq)} next={next} />
        </PanelInset>
        <p className="hero-copy mt-6 text-center text-[13px] opacity-90">
          <Link href={next ?? "/dashboard"} className="underline underline-offset-4">Skip for now</Link>
        </p>
      </div>
    </ChartPanel>
  );
}
