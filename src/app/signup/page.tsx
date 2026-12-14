import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Bell, Bookmark, FileCheck2 } from "lucide-react";
import { ChartPanel, PanelInset } from "@/components/chart-panel";
import { SignupForm } from "@/components/signup-form";
import { authProviders } from "@/lib/auth";
import { describeQuery, queryFromParams, signupFinishUrl, type AlertPreset } from "@/lib/job-query";
import { getSession } from "@/lib/session";
import { CATEGORIES } from "@/lib/taxonomy";

export const metadata: Metadata = {
  title: "Sign up free",
  description: "A free Remora account: daily or weekly emails of new remote jobs, saved jobs and companies, and 3 ATS resume checks a month.",
  robots: { index: false },
};

const PERKS = [
  { icon: Bell, title: "A job alert", body: "New roles that match, in your inbox daily or weekly." },
  { icon: Bookmark, title: "Saved jobs and companies", body: "Keep a shortlist and come back to it." },
  { icon: FileCheck2, title: "3 resume checks a month", body: "See how applicant tracking systems read you." },
];

/** Broad alerts for a visitor who came here without a search in hand. */
const CHOICES: AlertPreset[] = [
  { name: "All new remote jobs", query: "", frequency: "weekly" },
  ...CATEGORIES.filter((c) => c.slug !== "other").map((c) => ({ name: `Remote ${c.name} jobs`, query: `category=${c.slug}` })),
];

export default async function SignupPage({ searchParams }: PageProps<"/signup">) {
  const sp = await searchParams;
  const str = (v: unknown) => (typeof v === "string" ? v : undefined);
  const raw = str(sp.next);
  const next = raw && raw.startsWith("/") && !raw.startsWith("//") ? raw : undefined;
  const alertQs = str(sp.alert);
  // Came from a "Get alerts" button: the alert is already chosen.
  const alert: AlertPreset | null =
    alertQs !== undefined ? { name: (str(sp.name) || describeQuery(queryFromParams(new URLSearchParams(alertQs)))).slice(0, 80), query: alertQs } : null;

  // Already signed in: skip the form and do what it would have done.
  if ((await getSession())?.user) redirect(alert ? signupFinishUrl(alert, next) : (next ?? "/dashboard"));

  return (
    <ChartPanel>
      <div className="mx-auto flex max-w-xl flex-col px-4 pt-6 pb-16 sm:pt-12 sm:pb-28">
        <div className="hero-copy text-center">
          <p className="font-mono text-[11.5px] tracking-[0.06em] uppercase opacity-90">Free account · no card · no password</p>
          <h1 className="mt-3 font-serif text-[3rem] leading-[0.95] tracking-[-0.02em] text-balance sm:text-[3.8rem]">New remote jobs, in your inbox</h1>
          {alert && <p className="mt-4 text-[15.5px] font-medium opacity-95">Your alert: {alert.name}</p>}
        </div>
        <PanelInset className="mt-8 p-5 sm:p-6">
          {alert ? (
            <SignupForm alert={alert} next={next} google={authProviders.google} cta="Start my alert" />
          ) : (
            <SignupForm choices={CHOICES} optional next={next} google={authProviders.google} />
          )}
        </PanelInset>
        <ul className="hero-copy mt-8 grid gap-4 sm:grid-cols-3">
          {PERKS.map((p) => (
            <li key={p.title} className="text-center sm:text-left">
              <p.icon className="mx-auto size-4 opacity-90 sm:mx-0" />
              <div className="mt-2 text-[14px] font-semibold">{p.title}</div>
              <div className="mt-0.5 text-[13px] opacity-90">{p.body}</div>
            </li>
          ))}
        </ul>
        <p className="hero-copy mt-8 text-center text-[13px] opacity-90">
          Have an account? <Link href={`/login${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-medium underline underline-offset-4">Sign in</Link>
        </p>
      </div>
    </ChartPanel>
  );
}
