import type { Metadata } from "next";
import { JsonLd, pageMeta } from "@/lib/seo";
import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { Check, CircleAlert, Minus } from "lucide-react";
import { db, t } from "@/db";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { SectionHeading } from "@/components/surface";
import { PanelHeader } from "@/components/chart-panel";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { activeProvider } from "@/lib/payments";
import { getViewer } from "@/lib/session";
import { OPEN_MODE } from "@/lib/entitlements";
import { visitorGeo } from "@/lib/visitor";
import { LEGAL_NAME, OPERATOR } from "@/lib/site";
import { TrackEvent } from "@/components/track-event";

export const metadata: Metadata = {
  title: "Pricing",
  description: OPEN_MODE ? "Search, full descriptions, direct apply links and filters are free. Premium adds founder profiles, AI resume review and deeper API access. From $6/week." : "Search is free. Premium unlocks full job descriptions, direct application links, founder profiles and advanced filters. From $6/week.",
  ...pageMeta("/pricing"),
};

const ROWS: [string, string | boolean, string | boolean][] = [
  ["Search every remote job & startup", true, true],
  ["Startup map & public company profiles", true, true],
  ["Save jobs & companies", true, true],
  ["Job description", "Preview", "Full"],
  ["Direct application links", false, true],
  ["Salary, technology & department filters", false, true],
  ["Sort by highest salary", false, true],
  ["Full startup profiles (careers page, LinkedIn, links)", false, true],
  ["Founder names & LinkedIn", false, true],
  ["Job alerts", "1", "20 + company alerts"],
  ["Saved searches", false, "25"],
  ["Resume checks", "3 / month", "50 / month + AI review"],
  ["MCP access for AI assistants", "5 results", "15/page + founders"],
];

/** What the table shows while open mode is on: job-seeker features are free, the rest is Premium. */
const OPEN_ROWS: [string, string | boolean, string | boolean][] = [
  ["Search every remote job & startup", true, true],
  ["Full job descriptions & direct application links", true, true],
  ["Salary, technology & department filters", true, true],
  ["Startup map & company profiles", true, true],
  ["Save jobs, companies & searches", "Free account", "Free account"],
  ["Job alerts", "5 (free account)", "20 + company alerts"],
  ["Resume checks", "20 / month (free account)", "50 / month + AI review"],
  ["Founder names & LinkedIn", false, true],
  ["AI resume review", false, true],
  ["MCP access for AI assistants", "15 results", "15/page + founders"],
];

const FAQ = [
  ["Where do the jobs come from?", "Directly from companies' own job boards (Greenhouse, Lever, Ashby and others). We don't repost from aggregators, and every listing links to the original posting."],
  ["How fresh is the data?", "Each company board is re-read several times a day. When a role disappears from the company's board, it's marked expired and removed from search within hours."],
  ["What does Premium unlock?", OPEN_MODE ? "Founder names, titles and LinkedIn, AI resume review, company alerts, more alerts and resume checks, and deeper MCP/API access. Job descriptions, apply links and filters are free for now." : "Full job descriptions, direct application links, salary/technology/department filters, full startup profiles, founder names, titles and LinkedIn, more alerts, saved searches and more resume checks."],
  ["Can I cancel anytime?", "Yes. Plans are week, month or quarter. Cancel from your account and you keep access until the end of the period you paid for. Payments aren't refunded for unused time, so pick the shortest plan you need."],
  ["Is the founder data public?", "We only show information that founders or companies have published publicly (names, titles and LinkedIn or X profiles), each with its source. Anyone can request a correction or removal."],
  ["Do you support payment in INR?", "Yes. Checkout is handled by our merchant of record, which supports cards and local payment methods, with INR pricing for India."],
];

const FAQ_LD = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
};

const ERRORS: Record<string, string> = {
  unavailable: "Checkout isn't available yet - payments are being configured. Please try again soon.",
  checkout: "We couldn't start checkout. Please try again.",
  plan: "That plan isn't available.",
};

export default async function PricingPage({ searchParams }: PageProps<"/pricing">) {
  const sp = await searchParams;
  const { user, ent } = await getViewer();
  const plans = await db.select().from(t.plans).where(eq(t.plans.active, true)).orderBy(asc(t.plans.sortOrder));
  const paid = plans.filter((p) => p.interval !== "none");
  const { country } = await visitorGeo();
  const currency = sp.currency === "INR" || (sp.currency !== "USD" && country?.code === "IN") ? "INR" : "USD";
  const fmt = (p: (typeof plans)[number]) => (currency === "INR" ? `₹${(p.priceInrPaise / 100).toLocaleString("en-IN")}` : `$${(p.priceUsdCents / 100).toFixed(p.priceUsdCents % 100 ? 2 : 0)}`);
  const per = (i: string) => (i === "week" ? "week" : i === "month" ? "month" : "3 months");
  /** Per-month cost of a plan, in the shown currency. */
  const perMonth = (p: (typeof plans)[number]) => (currency === "INR" ? p.priceInrPaise : p.priceUsdCents) / 100 / (p.interval === "week" ? 12 / 52 : p.interval === "month" ? 1 : 3);
  /** "Save 27% vs weekly", plus the monthly figure for plans longer than a month (the monthly plan's price already is one). */
  const saving = (p: (typeof plans)[number]) => {
    const week = plans.find((x) => x.interval === "week");
    const pct = week ? Math.round((1 - perMonth(p) / perMonth(week)) * 100) : 0;
    const save = pct > 0 ? `Save ${pct}% vs weekly` : "";
    return p.interval === "month" ? save || "Billed monthly" : [`Works out to ${monthly(p)}`, save].filter(Boolean).join(" · ");
  };
  const monthly = (p: (typeof plans)[number]) => {
    const months = p.interval === "week" ? 12 / 52 : p.interval === "month" ? 1 : 3;
    const v = (currency === "INR" ? p.priceInrPaise : p.priceUsdCents) / 100 / months;
    return currency === "INR" ? `₹${Math.round(v).toLocaleString("en-IN")}/mo` : `$${v.toFixed(0)}/mo`;
  };
  const error = typeof sp.error === "string" ? ERRORS[sp.error] : null;

  return (
    <>
    <TrackEvent name="Pricing View" props={{ from: typeof sp.from === "string" ? sp.from.slice(0, 40) : null, currency, signedIn: !!user, premium: ent.premium }} />
    <PanelHeader
      title={OPEN_MODE ? "Free for job seekers. Premium for founder data." : "Search free. Pay when you're applying."}
      intro={OPEN_MODE
        ? "Search, full descriptions, direct apply links and filters are free right now. Premium adds founder names and LinkedIn, AI resume review and deeper API access. Pick how long you need it and cancel anytime."
        : "Everything on Remora is searchable for free. Premium is one membership for the weeks you're actively applying. Pick how long you need it and cancel anytime."}
    >
      <div className="hero-pill mt-7 inline-grid grid-cols-2 gap-0.5 rounded-full p-1 text-[13px]">
        {(["USD", "INR"] as const).map((c) => (
          <Link
            key={c}
            href={`/pricing?currency=${c}`}
            aria-current={currency === c ? "true" : undefined}
            className={`rounded-full px-4 py-1.5 text-center transition-colors ${currency === c ? "bg-[var(--hero-fg)] font-semibold text-[var(--hero-deep)]" : "hover:bg-white/10"}`}
          >
            {c === "USD" ? "$ USD" : "₹ INR"}
          </Link>
        ))}
      </div>
    </PanelHeader>
    <div className="mx-auto max-w-5xl px-4 pt-12 pb-20">
      {error && (
        <Alert variant="destructive" className="mb-6">
          <CircleAlert />
          <AlertTitle>{error}</AlertTitle>
        </Alert>
      )}
      {ent.premium && (
        <Alert className="mb-6">
          <Check />
          <AlertTitle>You&apos;re on Premium{ent.periodEnd ? ` until ${ent.periodEnd.toLocaleDateString()}` : ""}.</AlertTitle>
          <AlertDescription>
            <Link href="/account/billing" className="font-medium text-foreground">Manage subscription</Link>
          </AlertDescription>
        </Alert>
      )}

      <Card className="grid gap-0 rounded-2xl py-0 md:grid-cols-3 md:divide-x max-md:divide-y">
        {paid.map((p) => (
          <div key={p.id} className={cn("flex flex-col p-6", p.highlight && "bg-subtle shadow-[inset_0_2px_0_var(--tint)]")}>
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold">{p.name}</span>
              {p.highlight && (
                <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-tint-ink">
                  <span className="size-1.5 rounded-full bg-tint" aria-hidden />
                  Most picked
                </span>
              )}
            </div>
            <div className="mt-5 flex items-baseline gap-1">
              <span className="text-[2.5rem] leading-none font-semibold tracking-[-0.03em]">{fmt(p)}</span>
              <span className="text-sm text-muted-foreground">/ {per(p.interval)}</span>
            </div>
            <div className="mt-2 text-[13px] text-muted-foreground">{p.interval === "week" ? "For a short, focused search" : saving(p)}</div>
            <form action="/api/billing/checkout" method="post" className="mt-8">
              <input type="hidden" name="plan" value={p.id} />
              <input type="hidden" name="currency" value={currency} />
              <Button type="submit" size="lg" className="h-10 w-full" variant={p.highlight ? "default" : "outline"} disabled={ent.premium}>
                {ent.premium ? "Current plan active" : user ? `Get ${p.name}` : `Sign in to get ${p.name}`}
              </Button>
            </form>
            <p className="mt-3 text-center text-xs text-muted-foreground">Renews automatically · cancel anytime</p>
          </div>
        ))}
      </Card>
      <p className="mt-4 text-center text-sm text-muted-foreground">
        Built and run by <a href={OPERATOR.href} target="_blank" rel="noopener me" className="font-medium text-foreground underline-offset-4 hover:underline">{OPERATOR.name}</a> at {LEGAL_NAME}. Questions before you pay? <Link href="/contact" className="underline underline-offset-4">Get in touch</Link>.
      </p>
      {!activeProvider.configured && <p className="mt-4 font-mono text-xs text-muted-foreground">Payments are in setup mode on this deployment.</p>}

      <section className="mt-16">
        <SectionHeading title="Free vs Premium" note={OPEN_MODE ? "Job-seeker features are free for now. Premium is the founder and API layer." : "Searching stays free. Premium is everything you need to actually apply."} />
        <Card className="py-0">
          <Table className="min-w-[520px]">
            <TableHeader>
              <TableRow>
                <TableHead className="px-4 text-muted-foreground">Feature</TableHead>
                <TableHead className="w-32 px-4 font-semibold">Free</TableHead>
                <TableHead className="w-48 px-4 font-semibold">Premium</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(OPEN_MODE ? OPEN_ROWS : ROWS).map(([f, free, prem]) => (
                <TableRow key={f}>
                  <TableCell className="px-4 py-3 whitespace-normal">{f}</TableCell>
                  {[free, prem].map((v, i) => (
                    <TableCell key={i} className={cn("px-4 py-3 whitespace-normal", i ? "text-foreground" : "text-muted-foreground")}>
                      {v === true ? <Check className="size-4" aria-label="Included" /> : v === false ? <Minus className="size-4 opacity-30" aria-label="Not included" /> : v}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      </section>
      {/* FAQ: answers visible, no accordion to click through. */}
      <section className="mt-16">
        <JsonLd data={FAQ_LD} />
        <SectionHeading title="Questions" note="The ones people ask before signing up" />
        <dl className="grid gap-x-10 gap-y-7 sm:grid-cols-2">
          {FAQ.map(([q, a]) => (
            <div key={q}>
              <dt className="text-[15px] font-semibold">{q}</dt>
              <dd className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{a}</dd>
            </div>
          ))}
        </dl>
      </section>
      <p className="mt-12 max-w-2xl text-xs leading-relaxed text-muted-foreground">
        Payments are processed by Dodo Payments, our merchant of record, which handles tax and supports cards and local payment methods. Access is granted only after the payment is confirmed.
      </p>
    </div>
    </>
  );
}
