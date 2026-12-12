import { SiteDock } from "@/components/site-dock";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight } from "lucide-react";
import { and, count, desc, eq, gte, sql } from "drizzle-orm";
import { db, t } from "@/db";
import { HalftoneChart } from "@/components/halftone";
import { ResumeWorth } from "@/components/resume-worth";
import { EmptyState } from "@/components/surface";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { nf } from "@/lib/format";
import { countryName } from "@/lib/geo";
import { usdK } from "@/lib/resume-worth";
import { pageMeta } from "@/lib/seo";
import { getViewer } from "@/lib/session";
import { LEVELS } from "@/lib/taxonomy";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "What's your resume worth?",
  description: "Upload your resume and get a yearly price for it, based on the pay live job posts advertise for your field, level and country. Free, no sign-up, never stored.",
  ...pageMeta("/resume-worth"),
};

const WEEK = () => new Date(Date.now() - 7 * 86_400_000);
const MIN_BOARD = 5;
const levelName = (s: string | null) => LEVELS.find((l) => l.slug === s)?.name;

type Entry = { publicId: string; displayName: string | null; headline: string; level: string | null; years: number | null; country: string | null; valueUsd: number };

export default async function ResumeWorthPage({ searchParams }: { searchParams: Promise<{ board?: string; more?: string }> }) {
  const sp = await searchParams;
  const allTime = sp.board === "all";
  const limit = sp.more ? 50 : 10;
  const { user } = await getViewer();
  const onBoard = and(eq(t.resumeValuations.onBoard, true), allTime ? undefined : gte(t.resumeValuations.joinedAt, WEEK()));

  const [[priced], board, [{ total }], [{ week }], [{ ever }]] = await Promise.all([
    db.execute<{ n: number }>(sql`select count(*)::int n from jobs where status = 'active' and salary_usd_min between 15000 and 1500000`),
    db
      .select({ publicId: t.resumeValuations.publicId, displayName: t.resumeValuations.displayName, headline: t.resumeValuations.headline, level: t.resumeValuations.level, years: t.resumeValuations.years, country: t.resumeValuations.country, valueUsd: t.resumeValuations.valueUsd })
      .from(t.resumeValuations)
      .where(onBoard)
      .orderBy(desc(t.resumeValuations.valueUsd), t.resumeValuations.joinedAt)
      .limit(limit),
    db.select({ total: count() }).from(t.resumeValuations).where(onBoard),
    db.select({ week: count() }).from(t.resumeValuations).where(and(eq(t.resumeValuations.onBoard, true), gte(t.resumeValuations.joinedAt, WEEK()))),
    db.select({ ever: count() }).from(t.resumeValuations).where(eq(t.resumeValuations.onBoard, true)),
  ]);
  // An empty leaderboard makes the page look abandoned. Show it once a few people are on it.
  const showBoard = ever >= MIN_BOARD;

  return (
    <div>
      <section className="mx-auto max-w-[1440px] px-2 pt-2 sm:px-3">
        <div className="hero-panel relative isolate overflow-hidden rounded-[22px] sm:rounded-[28px]">
          <HalftoneChart className="hero-chart absolute inset-0 -z-10 size-full" soundings={board.map((b) => Math.round(b.valueUsd / 1000))} />
          {/* This panel is shorter than the landing hero, so clear the water behind the copy here. */}
          <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_58%_72%_at_50%_52%,var(--hero-bg)_40%,transparent_82%)]" aria-hidden />
          <SiteDock />
          <div className="mx-auto flex max-w-3xl flex-col items-center px-4 pt-6 pb-16 text-center [text-shadow:0_1px_14px_rgb(110_35_15/0.45)] sm:pt-10 sm:pb-24">
            {week > 0 && (
              <a href="#board" className="inline-flex items-center gap-2 rounded-full bg-black/15 px-3 py-1 font-mono text-[11.5px] backdrop-blur-sm">
                <span className="live-dot" aria-hidden />
                {nf(week)} joined the board this week →
              </a>
            )}
            <h1 className="mt-6 font-serif text-[3.1rem] leading-[0.95] font-normal tracking-[-0.02em] text-balance sm:text-[4.6rem] md:text-[5.6rem]">What&apos;s your resume worth?</h1>
            <p className="mt-5 max-w-xl text-[16px] font-medium text-balance opacity-95 sm:text-[17px]">
              Priced against {nf(priced.n)} salaries on live job posts, for your field, level and country. Then see exactly what to fix to raise it.
            </p>
            <div className="mt-8 w-full max-w-2xl">
              <Suspense>
                <ResumeWorth signedIn={!!user} />
              </Suspense>
            </div>
            <p className="mt-4 font-mono text-[11.5px] opacity-85">PDF or DOCX · free · no sign-up · read in memory, never stored</p>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-4xl px-4">
        {showBoard && (
        <section id="board" className="scroll-mt-20 py-16">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 className="font-serif text-[2.4rem] leading-[1] tracking-[-0.02em] md:text-[3.2rem]">Leaderboard</h2>
            <Tabs value={allTime ? "all" : "week"}>
              <TabsList aria-label="Leaderboard period">
                <TabsTrigger value="week" asChild>
                  <Link href="/resume-worth#board" scroll={false}>This week</Link>
                </TabsTrigger>
                <TabsTrigger value="all" asChild>
                  <Link href="/resume-worth?board=all#board" scroll={false}>All time</Link>
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>

          {board.length === 0 ? (
            <div className="mt-8">
              <EmptyState>
                {allTime ? "Nobody is on the board yet." : "Nobody has joined this week yet."} Price your resume above and be first.
              </EmptyState>
            </div>
          ) : (
            <>
              <Podium entries={board.slice(0, 3)} />
              {board.length > 3 && (
                <Card className="mt-6 py-0">
                  <ol className="divide-y">
                    {board.slice(3).map((e, i) => (
                      <Row key={e.publicId} e={e} rank={i + 4} max={board[0].valueUsd} />
                    ))}
                  </ol>
                </Card>
              )}
              <div className="mt-5 flex flex-col items-center gap-2">
                {!sp.more && total > board.length && (
                  <Button asChild className="rounded-full px-4">
                    <Link href={`/resume-worth?${allTime ? "board=all&" : ""}more=1#board`} scroll={false}>Show more</Link>
                  </Button>
                )}
                <p className="font-mono text-[11.5px] text-muted-foreground">
                  {board.length} of {nf(total)} on the board
                </p>
              </div>
            </>
          )}
        </section>
        )}

        <Card className={`${showBoard ? "mb-16" : "my-16"} rounded-2xl bg-subtle [--card-spacing:--spacing(6)] md:[--card-spacing:--spacing(8)]`}>
          <CardContent className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="font-serif text-[2rem] leading-none tracking-[-0.02em]">Now go get paid it.</h2>
            <p className="mt-2 max-w-md text-sm text-muted-foreground">Every number here comes from a role that is open right now. Filter them by the pay you&apos;re worth.</p>
          </div>
          <Button asChild variant="link" className="shrink-0 px-0 text-foreground">
            <Link href="/jobs?minSalary=150000">
              Roles paying $150K+ <ArrowRight data-icon="inline-end" />
            </Link>
          </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Initials({ name, className }: { name: string | null; className?: string }) {
  const s = (name ?? "?")
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <span className={cn("inline-flex shrink-0 items-center justify-center rounded-lg bg-tint font-semibold text-white", className)} aria-hidden>
      {s}
    </span>
  );
}

const sub = (e: Entry) => [e.headline, e.years != null ? `${e.years} yrs` : levelName(e.level), e.country && countryName(e.country)].filter(Boolean).join(" · ");

/** Top three on dot-screen plinths, tallest in the middle. */
function Podium({ entries }: { entries: Entry[] }) {
  const order = [entries[1], entries[0], entries[2]];
  const heights = ["h-24", "h-36", "h-16"];
  const ranks = [2, 1, 3];
  return (
    <ol className="mt-8 grid grid-cols-3 items-end gap-2 sm:gap-4">
      {order.map((e, i) =>
        e ? (
          <li key={e.publicId} className="flex min-w-0 flex-col items-center text-center">
            <Link href={`/resume-worth/${e.publicId}`} className="group flex min-w-0 flex-col items-center">
              <Initials name={e.displayName} className={ranks[i] === 1 ? "size-14 text-lg" : "size-11"} />
              <span className="mt-2 max-w-full truncate text-[14px] font-medium group-hover:underline">{e.displayName}</span>
              <span className="line-clamp-2 max-w-full text-[12px] text-muted-foreground">{sub(e)}</span>
              <span className="tabular mt-1 font-serif text-[1.8rem] leading-none sm:text-[2.2rem]">{usdK(e.valueUsd)}</span>
            </Link>
            <div className={cn("relative mt-3 w-full rounded-t-lg", heights[i])}>
              <span className="print-col absolute inset-0 rounded-t-lg" aria-hidden />
              <span className="absolute inset-x-0 bottom-2 font-serif text-2xl">{ranks[i]}</span>
            </div>
          </li>
        ) : (
          <li key={i} />
        ),
      )}
    </ol>
  );
}

function Row({ e, rank, max }: { e: Entry; rank: number; max: number }) {
  return (
    <li>
      <Link href={`/resume-worth/${e.publicId}`} className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-subtle">
        <span className="tabular w-7 shrink-0 font-mono text-[12px] text-muted-foreground">#{rank}</span>
        <Initials name={e.displayName} className="size-8 text-[12px]" />
        <div className="w-40 min-w-0 shrink-0 sm:w-56">
          <div className="truncate text-[14px] font-medium">{e.displayName}</div>
          <div className="truncate text-[12px] text-muted-foreground">{sub(e)}</div>
        </div>
        <div className="hidden h-2.5 flex-1 sm:block">
          <div className="print-bar h-full rounded-sm" style={{ width: `${Math.max(6, (e.valueUsd / max) * 100)}%` }} aria-hidden />
        </div>
        <span className="tabular ml-auto shrink-0 font-serif text-xl leading-none">{usdK(e.valueUsd)}</span>
      </Link>
    </li>
  );
}
