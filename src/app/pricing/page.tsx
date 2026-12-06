import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { asc, eq } from "drizzle-orm";
import { Check, Minus } from "lucide-react";
import { db, t } from "@/db";
import { Button } from "@/components/ui/button";
import { activeProvider } from "@/lib/payments";
import { getViewer } from "@/lib/session";

export const metadata: Metadata = {
  title: "Pricing",
  description: "Search is free. Premium unlocks full job descriptions, direct application links, founder contacts and advanced filters. From $6/week.",
  alternates: { canonical: "/pricing" },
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
  ["Founder contact details (where published/verified)", false, true],
  ["Job alerts", "1", "20 + company alerts"],
  ["Saved searches", false, "25"],
  ["Resume checks", "3 / month", "50 / month + AI review"],
  ["MCP access for AI assistants", "5 results", "15/page + founders"],
];

const ERRORS: Record<string, string> = {
  unavailable: "Checkout isn't available yet — payments are being configured. Please try again soon.",
  checkout: "We couldn't start checkout. Please try again.",
  plan: "That plan isn't available.",
};

export default async function PricingPage({ searchParams }: PageProps<"/pricing">) {
  const sp = await searchParams;
  const { user, ent } = await getViewer();
  const plans = await db.select().from(t.plans).where(eq(t.plans.active, true)).orderBy(asc(t.plans.sortOrder));
  const paid = plans.filter((p) => p.interval !== "none");
  const country = (await headers()).get("x-vercel-ip-country");
  const currency = sp.currency === "INR" || (sp.currency !== "USD" && country === "IN") ? "INR" : "USD";
  const fmt = (p: (typeof plans)[number]) => (currency === "INR" ? `₹${(p.priceInrPaise / 100).toLocaleString("en-IN")}` : `$${(p.priceUsdCents / 100).toFixed(p.priceUsdCents % 100 ? 2 : 0)}`);
  const per = (i: string) => (i === "week" ? "week" : i === "month" ? "month" : "3 months");
  const monthly = (p: (typeof plans)[number]) => {
    const months = p.interval === "week" ? 12 / 52 : p.interval === "month" ? 1 : 3;
    const v = (currency === "INR" ? p.priceInrPaise : p.priceUsdCents) / 100 / months;
    return currency === "INR" ? `₹${Math.round(v).toLocaleString("en-IN")}/mo` : `$${v.toFixed(0)}/mo`;
  };
  const error = typeof sp.error === "string" ? ERRORS[sp.error] : null;

  return (
    <div className="mx-auto max-w-5xl px-4 py-14">
      <div className="mx-auto max-w-2xl text-center">
        <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">Search free. Pay when you&apos;re applying.</h1>
        <p className="mt-3 text-muted-foreground">One membership unlocks everything. Pick how long you need it. Cancel anytime.</p>
        <div className="mt-6 inline-flex rounded-lg border p-0.5 text-sm">
          {(["USD", "INR"] as const).map((c) => (
            <Link key={c} href={`/pricing?currency=${c}`} className={`rounded-md px-3 py-1 ${currency === c ? "bg-foreground text-background" : "text-muted-foreground"}`}>
              {c === "USD" ? "$ USD" : "₹ INR"}
            </Link>
          ))}
        </div>
      </div>
      {error && <div className="mx-auto mt-6 max-w-xl rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-center text-sm text-amber-900">{error}</div>}
      {ent.premium && (
        <div className="mx-auto mt-6 max-w-xl rounded-lg border bg-subtle px-4 py-2 text-center text-sm">
          You&apos;re on Premium{ent.periodEnd ? ` until ${ent.periodEnd.toLocaleDateString()}` : ""}. <Link href="/account/billing" className="underline">Manage subscription</Link>
        </div>
      )}
      <div className="mt-10 grid gap-4 md:grid-cols-3">
        {paid.map((p) => (
          <div key={p.id} className={`relative flex flex-col rounded-2xl border p-6 ${p.highlight ? "border-foreground shadow-sm" : ""}`}>
            {p.highlight && <span className="absolute -top-2.5 left-6 rounded-full bg-foreground px-2 py-0.5 text-[11px] font-medium text-background">Most popular</span>}
            <div className="text-sm font-medium">{p.name}</div>
            <div className="mt-3 flex items-baseline gap-1">
              <span className="text-4xl font-semibold tracking-tight">{fmt(p)}</span>
              <span className="text-sm text-muted-foreground">/ {per(p.interval)}</span>
            </div>
            <div className="mt-1 text-xs text-muted-foreground">{p.interval === "week" ? "For a short, focused search" : `≈ ${monthly(p)}`}</div>
            <form action="/api/billing/checkout" method="post" className="mt-6">
              <input type="hidden" name="plan" value={p.id} />
              <input type="hidden" name="currency" value={currency} />
              <Button type="submit" className="w-full" variant={p.highlight ? "default" : "outline"} disabled={ent.premium}>
                {ent.premium ? "Current plan active" : user ? `Get ${p.name}` : `Sign in to get ${p.name}`}
              </Button>
            </form>
            <p className="mt-3 text-center text-[11px] text-muted-foreground">Renews automatically · cancel anytime</p>
          </div>
        ))}
      </div>
      {!activeProvider.configured && <p className="mt-4 text-center text-xs text-muted-foreground">Payments are in setup mode on this deployment.</p>}

      <div className="mt-14 overflow-hidden rounded-2xl border">
        <table className="w-full text-sm">
          <thead className="bg-subtle text-left">
            <tr>
              <th className="px-4 py-3 font-medium">Feature</th>
              <th className="w-32 px-4 py-3 font-medium">Free</th>
              <th className="w-44 px-4 py-3 font-medium">Premium</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map(([f, free, prem]) => (
              <tr key={f} className="border-t">
                <td className="px-4 py-2.5">{f}</td>
                {[free, prem].map((v, i) => (
                  <td key={i} className="px-4 py-2.5 text-muted-foreground">
                    {v === true ? <Check className="size-4 text-brand" /> : v === false ? <Minus className="size-4 opacity-40" /> : v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-6 text-center text-xs text-muted-foreground">
        Payments are processed by Dodo Payments, our merchant of record, which handles tax and supports cards and local payment methods. Access is granted only after the payment is confirmed.
      </p>
    </div>
  );
}
