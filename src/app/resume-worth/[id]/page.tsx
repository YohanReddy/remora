import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { BandStrip } from "@/components/resume-worth";
import { LeaveBoardButton } from "@/components/resume-worth-leave";
import { Button } from "@/components/ui/button";
import { countryName } from "@/lib/geo";
import { usdK } from "@/lib/resume-worth";
import { getViewer } from "@/lib/session";
import { LEVELS } from "@/lib/taxonomy";
import { getValuation } from "./data";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const v = await getValuation((await params).id);
  if (!v) return { title: "Valuation not found", robots: { index: false } };
  const who = v.onBoard && v.displayName ? `${v.displayName}'s resume` : "This resume";
  return {
    title: `${who} is worth ${usdK(v.valueUsd)}`,
    description: `${v.headline}, priced against live salaries on Remora. What's yours worth?`,
    robots: { index: false, follow: true },
    openGraph: { url: `/resume-worth/${v.publicId}` },
  };
}

export default async function ValuationPage({ params }: { params: Promise<{ id: string }> }) {
  const v = await getValuation((await params).id);
  if (!v) notFound();
  const { user } = await getViewer();
  const mine = !!user && v.userId === user.id;
  const facts = [v.headline, LEVELS.find((l) => l.slug === v.level)?.name, v.years != null && `${v.years} yrs`, v.country && countryName(v.country)].filter(Boolean);

  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <div className="overflow-hidden rounded-2xl bg-card shadow-[0_0_0_1px_var(--border),0_1px_2px_rgb(0_0_0/0.04)]">
        <div className="px-5 pt-7 pb-6 sm:px-8">
          <p className="print-label text-muted-foreground">{v.onBoard && v.displayName ? `${v.displayName}'s resume is worth` : "This resume is worth"}</p>
          <div className="mt-2 flex flex-wrap items-end gap-x-4">
            <span className="tabular font-serif text-[4.2rem] leading-[0.9] tracking-[-0.02em] sm:text-[5.4rem]">{usdK(v.valueUsd)}</span>
            <span className="pb-2 font-mono text-[12px] text-muted-foreground">a year · score {v.score}/100</span>
          </div>
          <p className="mt-3 text-[14px] text-muted-foreground">{facts.join(" · ")}</p>
          <BandStrip band={v.result.band} value={v.valueUsd} className="mt-7" />
        </div>
        {mine && (
          <div className="flex flex-wrap items-center gap-3 border-t bg-subtle px-5 py-4 text-sm sm:px-8">
            <span className="text-muted-foreground">{v.onBoard ? `You're on the leaderboard as ${v.displayName}.` : "This one isn't on the leaderboard."}</span>
            {v.onBoard && <LeaveBoardButton id={v.publicId} />}
          </div>
        )}
      </div>

      <div className="mt-10 flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="font-serif text-[2.2rem] leading-none tracking-[-0.02em]">What&apos;s yours worth?</h1>
        <div className="flex gap-3">
          <Button asChild>
            <Link href="/resume-worth">Price my resume</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/resume-worth#board">
              Leaderboard <ArrowRight />
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
