import { PanelHeader } from "@/components/chart-panel";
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
    <>
    <PanelHeader
      soundings={[Math.round(v.valueUsd / 1000), v.score]}
      meta={<span>{v.onBoard && v.displayName ? `${v.displayName}'s resume is worth` : "This resume is worth"}</span>}
      title={<span className="tabular text-[5rem] sm:text-[7.5rem]">{usdK(v.valueUsd)}</span>}
      intro={
        <>
          a year · score {v.score}/100
          <br />
          {facts.join(" · ")}
        </>
      }
    />
    <div className="mx-auto max-w-3xl px-4 pt-10 pb-20">
      <div className="overflow-hidden rounded-2xl bg-card shadow-[0_0_0_1px_var(--border),0_1px_2px_rgb(0_0_0/0.04)]">
        <div className="px-5 py-6 sm:px-8">
          <BandStrip band={v.result.band} value={v.valueUsd} />
        </div>
        {mine && (
          <div className="flex flex-wrap items-center gap-3 border-t bg-subtle px-5 py-4 text-sm sm:px-8">
            <span className="text-muted-foreground">{v.onBoard ? `You're on the leaderboard as ${v.displayName}.` : "This one isn't on the leaderboard."}</span>
            {v.onBoard && <LeaveBoardButton id={v.publicId} />}
          </div>
        )}
      </div>

      <div className="mt-10 flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="font-serif text-[2.2rem] leading-none tracking-[-0.02em]">What&apos;s yours worth?</h2>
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
    </>
  );
}
