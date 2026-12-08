"use client";
import { AlertTriangle, CheckCircle2, FileUp, Loader2, Sparkles, XCircle } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { ResumeAnalysis } from "@/lib/resume";
import { SKILL_LABELS } from "@/lib/taxonomy";
import { Button } from "./ui/button";
import { Textarea } from "./ui/textarea";

export function ResumeChecker({ signedIn, remaining, limit, premium }: { signedIn: boolean; remaining: number; limit: number; premium: boolean }) {
  const [file, setFile] = useState<File | null>(null);
  const [jd, setJd] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<{ msg: string; upgrade?: boolean } | null>(null);
  const [res, setRes] = useState<ResumeAnalysis | null>(null);
  const [left, setLeft] = useState(remaining);

  if (!signedIn)
    return (
      <div className="mt-8 rounded-2xl surface p-8 text-center">
        <FileUp className="mx-auto size-6" />
        <p className="mt-3 font-medium">Sign in to check your resume - free accounts get {limit || 3} checks a month.</p>
        <Button asChild className="mt-4"><Link href="/login?next=/resume-checker">Sign in</Link></Button>
      </div>
    );

  const submit = async () => {
    if (!file) return;
    setBusy(true);
    setErr(null);
    const fd = new FormData();
    fd.set("file", file);
    if (jd.trim()) fd.set("jobDescription", jd);
    const r = await fetch("/api/resume", { method: "POST", body: fd });
    const j = await r.json();
    setBusy(false);
    if (!r.ok) return setErr({ msg: j.error, upgrade: j.upgrade });
    setRes(j.analysis);
    setLeft(j.remaining);
  };

  return (
    <div className="mt-8 space-y-6">
      <div className="grid gap-4 md:grid-cols-2">
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl surface-inset p-8 text-center hover:bg-subtle">
          <FileUp className="size-6" />
          <span className="mt-2 text-sm font-medium">{file ? file.name : "Upload your resume (PDF, max 5 MB)"}</span>
          <span className="text-xs text-muted-foreground">{file ? `${Math.round(file.size / 1024)} KB` : "Click to choose a file"}</span>
          <input type="file" accept="application/pdf" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </label>
        <Textarea value={jd} onChange={(e) => setJd(e.target.value)} placeholder="Optional: paste a job description to get a match score and missing skills" className="min-h-40 resize-none" />
      </div>
      <div className="flex items-center gap-3">
        <Button onClick={submit} disabled={!file || busy || left <= 0}>
          {busy && <Loader2 className="animate-spin" />} Check resume
        </Button>
        <span className="text-sm text-muted-foreground">{left} of {limit} checks left this month</span>
        {!premium && <Link href="/pricing" className="text-sm font-medium underline underline-offset-4">Get 50 checks + AI review</Link>}
      </div>
      {err && (
        <div className="rounded-xl surface-inset px-4 py-3 text-sm">
          {err.msg} {err.upgrade && <Link href="/pricing" className="underline">Upgrade</Link>}
        </div>
      )}
      {res && <Results r={res} />}
    </div>
  );
}

function Ring({ value, label }: { value: number; label: string }) {
  const color = value >= 75 ? "text-brand" : value >= 50 ? "text-amber-500 dark:text-amber-400" : "text-red-500 dark:text-red-400";
  return (
    <div className="flex items-center gap-3 rounded-xl surface p-4">
      <div className={`tabular text-3xl font-semibold ${color}`}>{value}</div>
      <div className="text-sm text-muted-foreground">{label}</div>
    </div>
  );
}

function Results({ r }: { r: ResumeAnalysis }) {
  const Icon = { pass: CheckCircle2, warn: AlertTriangle, fail: XCircle };
  const tone = { pass: "text-brand", warn: "text-amber-500 dark:text-amber-400", fail: "text-red-500 dark:text-red-400" };
  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-3">
        <Ring value={r.score} label="Overall resume score" />
        <Ring value={r.atsScore} label="ATS readability" />
        {r.match ? <Ring value={r.match.score} label="Job match" /> : <div className="rounded-xl surface p-4 text-sm text-muted-foreground">Add a job description to see a match score.</div>}
      </div>
      {r.suggestions.length > 0 && (
        <section className="rounded-xl surface p-5">
          <h2 className="mb-2 font-medium">Fix these first</h2>
          <ol className="list-decimal space-y-1.5 pl-5 text-sm">{r.suggestions.map((s) => <li key={s}>{s}</li>)}</ol>
        </section>
      )}
      {r.match && (
        <section className="grid gap-4 rounded-xl surface p-5 md:grid-cols-2">
          <div>
            <h3 className="mb-2 text-sm font-medium">Missing skills from the job</h3>
            <div className="flex flex-wrap gap-1.5">{r.match.missing.length ? r.match.missing.map((s) => <span key={s} className="rounded-md border border-red-200 bg-red-50 px-2 py-0.5 text-xs text-red-700 dark:border-red-400/25 dark:bg-red-400/10 dark:text-red-300">{SKILL_LABELS[s] ?? s}</span>) : <span className="text-sm text-muted-foreground">None - nice.</span>}</div>
            <h3 className="mt-4 mb-2 text-sm font-medium">Matched</h3>
            <div className="flex flex-wrap gap-1.5">{r.match.matched.map((s) => <span key={s} className="rounded-md border px-2 py-0.5 text-xs">{SKILL_LABELS[s] ?? s}</span>)}</div>
          </div>
          <div>
            <h3 className="mb-2 text-sm font-medium">Job keywords not in your resume</h3>
            <div className="flex flex-wrap gap-1.5">{r.match.keywordsMissing.map((s) => <span key={s} className="rounded-md bg-muted px-2 py-0.5 text-xs">{s}</span>)}</div>
          </div>
        </section>
      )}
      {r.ai && (
        <section className="rounded-xl surface p-5">
          <h2 className="mb-2 flex items-center gap-2 font-medium"><Sparkles className="size-4" /> AI review</h2>
          <p className="text-sm">{r.ai.summary}</p>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div><h3 className="mb-1 text-sm font-medium">Strengths</h3><ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">{r.ai.strengths.map((s) => <li key={s}>{s}</li>)}</ul></div>
            <div><h3 className="mb-1 text-sm font-medium">Improvements</h3><ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">{r.ai.improvements.map((s) => <li key={s}>{s}</li>)}</ul></div>
          </div>
          {r.ai.rewrittenBullets.length > 0 && (
            <div className="mt-4 space-y-2">
              <h3 className="text-sm font-medium">Suggested rewrites</h3>
              {r.ai.rewrittenBullets.map((b, i) => (
                <div key={i} className="rounded-lg bg-subtle p-3 text-sm"><div className="text-muted-foreground line-through">{b.before}</div><div className="mt-1">{b.after}</div></div>
              ))}
            </div>
          )}
        </section>
      )}
      <section className="overflow-hidden rounded-xl surface">
        {r.checks.map((c) => {
          const I = Icon[c.status];
          return (
            <div key={c.id} className="flex items-start gap-3 border-t px-4 py-3 first:border-t-0">
              <I className={`mt-0.5 size-4 shrink-0 ${tone[c.status]}`} />
              <div><div className="text-sm font-medium">{c.label}</div><div className="text-sm text-muted-foreground">{c.detail}</div></div>
            </div>
          );
        })}
      </section>
      <section className="rounded-xl surface p-5">
        <h3 className="mb-2 text-sm font-medium">Skills we detected</h3>
        <div className="flex flex-wrap gap-1.5">{r.skills.length ? r.skills.map((s) => <Link key={s} href={`/jobs/remote-${s}`} className="rounded-md border px-2 py-0.5 text-xs hover:bg-accent">{SKILL_LABELS[s] ?? s}</Link>) : <span className="text-sm text-muted-foreground">No recognised technical skills - list them explicitly in a Skills section.</span>}</div>
      </section>
    </div>
  );
}
