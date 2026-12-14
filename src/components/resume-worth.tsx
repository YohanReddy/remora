"use client";
import { ArrowRight, Check, FileUp, Link2, Loader2, Trophy } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { categoryName } from "@/lib/format";
import { countryName } from "@/lib/geo";
import { signupHref } from "@/lib/job-query";
import type { PayBand, Valuation } from "@/lib/resume-worth";
import { resumeForm } from "@/lib/resume-file-client";
import { cn } from "@/lib/utils";
import { SignupForm } from "./signup-form";
import { Button } from "./ui/button";

const usdK = (n: number) => `$${Math.round(n / 1000).toLocaleString("en-US")}K`;
const LEVEL: Record<string, string> = { intern: "Intern", junior: "Junior", mid: "Mid-level", senior: "Senior", lead: "Lead / Staff", executive: "Director+" };
const claimKey = (id: string) => `remora-worth-claim:${id}`;

/** The upload bar that sits in the hero, and the result that opens under it. */
export function ResumeWorth({ signedIn }: { signedIn: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const input = useRef<HTMLInputElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [res, setRes] = useState<{ id: string; token: string; valuation: Valuation } | null>(null);

  const submit = async (f = file) => {
    if (!f) return input.current?.click();
    setBusy(true);
    setErr(null);
    try {
      let fd: FormData;
      try {
        fd = await resumeForm(f);
      } catch (e) {
        return setErr((e as Error).message);
      }
      const r = await fetch("/api/resume-worth", { method: "POST", body: fd });
      const j = await r.json();
      if (!r.ok) return setErr(j.error ?? "Something went wrong. Try again.");
      localStorage.setItem(claimKey(j.id), j.token);
      setRes(j);
      requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    } catch {
      setErr("Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const pick = (f: File | undefined | null) => {
    if (!f) return;
    setFile(f);
    setErr(null);
  };

  // Back from sign-in with ?claim=<id>: finish joining the board with the token this browser kept.
  const claim = params.get("claim");
  useEffect(() => {
    if (!claim || !signedIn) return;
    const token = localStorage.getItem(claimKey(claim));
    fetch(`/api/resume-worth/${claim}/board`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token }) }).then(() => {
      router.replace(`/resume-worth/${claim}`);
    });
  }, [claim, signedIn, router]);

  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          pick(e.dataTransfer.files?.[0]);
        }}
        className={cn(
          "flex items-center gap-1 rounded-xl bg-card p-1 text-foreground shadow-[0_0_0_1px_var(--border),0_1px_2px_rgb(0_0_0/0.04),0_6px_16px_-8px_rgb(0_0_0/0.08)] transition-shadow duration-200",
          drag && "shadow-[0_0_0_1px_var(--ring),0_0_0_4px_var(--tint-halo)]",
        )}
      >
        <Button type="button" variant="ghost" size="lg" onClick={() => input.current?.click()} className="h-auto min-w-0 flex-1 justify-start gap-2.5 px-3 py-2.5 text-[15px] font-normal">
          <FileUp data-icon="inline-start" className="text-muted-foreground" />
          <span className={cn("truncate", !file && "text-muted-foreground")}>{file ? file.name : "Drop your resume, or browse"}</span>
        </Button>
        <input ref={input} type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
        <Button type="submit" size="lg" disabled={busy} className="shrink-0">
          {busy ? <Loader2 className="animate-spin" /> : null}
          {busy ? "Pricing" : "Calculate"}
        </Button>
      </form>
      {err && <p className="mt-3 rounded-lg bg-black/20 px-3 py-2 text-sm backdrop-blur-sm">{err}</p>}
      {res && (
        <div ref={resultRef} className="scroll-mt-20">
          <Result id={res.id} token={res.token} v={res.valuation} signedIn={signedIn} />
        </div>
      )}
    </>
  );
}

function Result({ id, token, v, signedIn }: { id: string; token: string; v: Valuation; signedIn: boolean }) {
  const router = useRouter();
  const [joining, setJoining] = useState(false);
  const [joined, setJoined] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const p = v.profile;
  const facts = [p.headline, LEVEL[p.level], p.years != null && `${p.years} yrs`, p.country && countryName(p.country)].filter(Boolean) as string[];
  const upside = v.fixes.reduce((a, f) => a + f.upliftUsd, 0);

  const join = async () => {
    if (!signedIn) return router.push(signupHref(null, `/resume-worth?claim=${id}`));
    setJoining(true);
    const r = await fetch(`/api/resume-worth/${id}/board`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token }) });
    const j = await r.json();
    setJoining(false);
    if (r.ok) {
      setJoined(j.displayName);
      router.refresh();
    }
  };

  const share = async () => {
    await navigator.clipboard.writeText(`${location.origin}/resume-worth/${id}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="mt-8 overflow-hidden rounded-2xl bg-card text-left text-foreground shadow-[0_0_0_1px_rgb(0_0_0/0.08),0_30px_60px_-20px_rgb(60_20_10/0.45)] [text-shadow:none]">
      <div className="px-5 pt-6 pb-5 sm:px-8 sm:pt-8">
        <p className="print-label text-muted-foreground">Your resume is worth</p>
        <div className="mt-2 flex flex-wrap items-end gap-x-4 gap-y-1">
          <span className="tabular font-serif text-[4.2rem] leading-[0.9] tracking-[-0.02em] sm:text-[5.4rem]">{usdK(v.valueUsd)}</span>
          <span className="pb-2 font-mono text-[12px] text-muted-foreground">a year · score {v.score}/100</span>
        </div>
        <p className="mt-3 text-[14px] text-muted-foreground">{facts.join(" · ")}</p>
        <BandStrip band={v.band} value={v.valueUsd} ceiling={v.ceilingUsd} className="mt-7" />
      </div>

      {v.fixes.length > 0 && (
        <div className="border-t px-5 py-5 sm:px-8">
          <div className="flex items-baseline justify-between gap-4">
            <h3 className="font-medium">Push it up</h3>
            <span className="tabular font-mono text-[12px] tint-ink">up to +{usdK(upside)}</span>
          </div>
          <ol className="mt-3 divide-y">
            {v.fixes.map((f) => (
              <li key={f.id} className="flex items-start gap-4 py-3">
                <div className="min-w-0 flex-1">
                  <div className="text-[14px] font-medium">{f.label}</div>
                  <div className="text-[13px] text-muted-foreground">{f.detail}</div>
                </div>
                <span className="tabular shrink-0 font-mono text-[13px] tint-ink">+{usdK(f.upliftUsd)}</span>
              </li>
            ))}
          </ol>
          <Link href="/resume-checker" className="mt-1 inline-block text-[13px] font-medium underline decoration-current/30 underline-offset-4">
            Full resume check
          </Link>
        </div>
      )}

      {!signedIn && (
        <div className="border-t px-5 py-5 sm:px-8">
          <h3 className="font-medium">Get roles that pay this by email</h3>
          <p className="mt-1 mb-3 text-[13px] text-muted-foreground">A free account with a job alert for your field and level.</p>
          <SignupForm
            next={`/resume-worth/${id}`}
            choices={[
              ...(p.category !== "other" ? [{ name: `Remote ${categoryName(p.category)} jobs${p.level ? `, ${LEVEL[p.level] ?? p.level}` : ""}`, query: `category=${p.category}${p.level ? `&level=${p.level}` : ""}` }] : []),
              { name: "All new remote jobs", query: "", frequency: "weekly" as const },
            ]}
          />
        </div>
      )}

      <div className="flex flex-col gap-2 border-t bg-subtle px-5 py-4 sm:flex-row sm:items-center sm:px-8">
        {joined ? (
          <span className="inline-flex items-center gap-2 text-sm font-medium">
            <Check className="size-4 text-live" /> On the board as {joined}
          </span>
        ) : (
          <Button onClick={join} disabled={joining}>
            {joining ? <Loader2 className="animate-spin" /> : <Trophy />}
            {signedIn ? "Join the leaderboard" : "Sign up free to join the leaderboard"}
          </Button>
        )}
        <Button variant="outline" onClick={share}>
          {copied ? <Check /> : <Link2 />} {copied ? "Link copied" : "Copy share link"}
        </Button>
        {v.matches.count > 0 && (
          <Link href={v.matches.href} className="inline-flex items-center gap-1.5 text-sm font-medium sm:ml-auto">
            {v.matches.count.toLocaleString("en-US")} open roles pay this <ArrowRight className="size-4" />
          </Link>
        )}
      </div>
    </div>
  );
}

/** The pay band as a dot-screen strip: 25th to 90th percentile, with you and your ceiling marked. */
export function BandStrip({ band, value, ceiling, className }: { band: PayBand; value: number; ceiling?: number; className?: string }) {
  const lo = band.p25 * 0.92;
  const hi = band.p90 * 1.04;
  const at = (n: number) => `${Math.min(100, Math.max(0, ((n - lo) / (hi - lo)) * 100))}%`;
  const ticks: [string, number][] = [["p25", band.p25], ["median", band.p50], ["p75", band.p75], ["p90", band.p90]];
  return (
    <div className={className}>
      <div className="relative h-9">
        <div className="print-bar absolute inset-y-2 rounded-sm" style={{ left: at(band.p25), right: `calc(100% - ${at(band.p90)})` }} aria-hidden />
        {ceiling != null && ceiling > value && <span className="absolute inset-y-0 w-px border-l border-dashed border-foreground/40" style={{ left: at(ceiling) }} aria-hidden />}
        <span className="absolute inset-y-0 w-0.5 -translate-x-1/2 rounded-full bg-foreground" style={{ left: at(value) }} aria-hidden />
      </div>
      <div className="relative mt-1 h-8 font-mono text-[10.5px] text-muted-foreground">
        {ticks.map(([k, n]) => (
          <span key={k} className="absolute -translate-x-1/2 text-center leading-tight whitespace-nowrap" style={{ left: at(n) }}>
            {usdK(n)}
            <br />
            <span className="opacity-70">{k}</span>
          </span>
        ))}
      </div>
      <p className="mt-2 text-[12.5px] text-muted-foreground">
        Priced against {band.n.toLocaleString("en-US")} live {band.scope}{ceiling != null && ceiling > value ? `. Dashed line: ${usdK(ceiling)} with every fix.` : "."}
      </p>
    </div>
  );
}
