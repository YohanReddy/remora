"use client";
import { AlertTriangle, CheckCircle2, CircleAlert, FileUp, Loader2, Sparkles, XCircle } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { ResumeAnalysis } from "@/lib/resume";
import { resumeForm } from "@/lib/resume-file-client";
import type { AlertPreset } from "@/lib/job-query";
import { CATEGORIES, SKILL_LABELS } from "@/lib/taxonomy";
import { SignupForm } from "./signup-form";
import { Alert, AlertDescription, AlertTitle } from "./ui/alert";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "./ui/empty";
import { Textarea } from "./ui/textarea";

const alertChoices: AlertPreset[] = CATEGORIES.filter((c) => c.slug !== "other").map((c) => ({ name: `Remote ${c.name} jobs`, query: `category=${c.slug}` }));

export function ResumeChecker({ signedIn, remaining, limit, premium }: { signedIn: boolean; remaining: number; limit: number; premium: boolean }) {
  const [file, setFile] = useState<File | null>(null);
  const [jd, setJd] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<{ msg: string; upgrade?: boolean } | null>(null);
  const [res, setRes] = useState<ResumeAnalysis | null>(null);
  const [left, setLeft] = useState(remaining);

  if (!signedIn)
    return (
      <Card className="mt-8 rounded-2xl [--card-spacing:--spacing(8)]">
        <CardContent>
          <div className="text-center">
            <FileUp className="mx-auto size-6" />
            <p className="mt-3 font-medium">Create a free account to check your resume: {limit || 3} checks a month.</p>
            <p className="mt-1 text-sm text-muted-foreground">Add a job alert too, and new roles in your field arrive by email.</p>
          </div>
          <SignupForm className="mx-auto mt-5 max-w-md text-left" choices={alertChoices} optional next="/resume-checker" />
        </CardContent>
      </Card>
    );

  const submit = async () => {
    if (!file) return;
    setBusy(true);
    setErr(null);
    let fd: FormData;
    try {
      fd = await resumeForm(file, jd.trim() ? { jobDescription: jd } : {});
    } catch (e) {
      setBusy(false);
      return setErr({ msg: (e as Error).message });
    }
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
        <Empty className="relative border transition-colors hover:bg-subtle has-focus-visible:ring-3 has-focus-visible:ring-ring/50">
          <EmptyHeader>
            <EmptyMedia variant="icon"><FileUp /></EmptyMedia>
            <EmptyTitle>{file ? file.name : "Upload your resume (PDF, max 5 MB)"}</EmptyTitle>
            <EmptyDescription>{file ? `${Math.round(file.size / 1024)} KB` : "Click to choose a file"}</EmptyDescription>
          </EmptyHeader>
          {/* The whole panel is the file picker. */}
          <label className="absolute inset-0 cursor-pointer">
            <span className="sr-only">Choose your resume</span>
            <input type="file" accept="application/pdf" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </label>
        </Empty>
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
        <Alert variant="destructive">
          <CircleAlert />
          <AlertTitle>{err.msg}</AlertTitle>
          {err.upgrade && <AlertDescription><Link href="/pricing">Upgrade</Link></AlertDescription>}
        </Alert>
      )}
      {res && <Results r={res} />}
    </div>
  );
}

function Ring({ value, label }: { value: number; label: string }) {
  const color = value >= 75 ? "text-brand" : value >= 50 ? "text-amber-500 dark:text-amber-400" : "text-red-500 dark:text-red-400";
  return (
    <Card>
      <CardContent className="flex items-center gap-3">
        <div className={`tabular text-3xl font-semibold ${color}`}>{value}</div>
        <div className="text-sm text-muted-foreground">{label}</div>
      </CardContent>
    </Card>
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
        {r.match ? <Ring value={r.match.score} label="Job match" /> : <Card><CardContent className="text-muted-foreground">Add a job description to see a match score.</CardContent></Card>}
      </div>
      {r.suggestions.length > 0 && (
        <Card>
          <CardHeader><CardTitle><h2>Fix these first</h2></CardTitle></CardHeader>
          <CardContent><ol className="flex list-decimal flex-col gap-1.5 pl-5">{r.suggestions.map((s) => <li key={s}>{s}</li>)}</ol></CardContent>
        </Card>
      )}
      {r.match && (
        <Card>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <div>
            <h3 className="mb-2 text-sm font-medium">Missing skills from the job</h3>
            <div className="flex flex-wrap gap-1.5">{r.match.missing.length ? r.match.missing.map((s) => <Badge key={s} variant="destructive">{SKILL_LABELS[s] ?? s}</Badge>) : <span className="text-sm text-muted-foreground">None - nice.</span>}</div>
            <h3 className="mt-4 mb-2 text-sm font-medium">Matched</h3>
            <div className="flex flex-wrap gap-1.5">{r.match.matched.map((s) => <Badge key={s} variant="outline">{SKILL_LABELS[s] ?? s}</Badge>)}</div>
          </div>
          <div>
            <h3 className="mb-2 text-sm font-medium">Job keywords not in your resume</h3>
            <div className="flex flex-wrap gap-1.5">{r.match.keywordsMissing.map((s) => <Badge key={s} variant="secondary">{s}</Badge>)}</div>
          </div>
        </CardContent>
        </Card>
      )}
      {r.ai && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Sparkles className="size-4" /><h2>AI review</h2></CardTitle>
            <CardDescription className="text-foreground">{r.ai.summary}</CardDescription>
          </CardHeader>
          <CardContent>
          <div className="grid gap-4 md:grid-cols-2">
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
          </CardContent>
        </Card>
      )}
      <Card className="gap-0 py-0">
        {r.checks.map((c) => {
          const I = Icon[c.status];
          return (
            <div key={c.id} className="flex items-start gap-3 border-t px-4 py-3 first:border-t-0">
              <I className={`mt-0.5 size-4 shrink-0 ${tone[c.status]}`} />
              <div><div className="text-sm font-medium">{c.label}</div><div className="text-sm text-muted-foreground">{c.detail}</div></div>
            </div>
          );
        })}
      </Card>
      <Card>
        <CardHeader><CardTitle><h3>Skills we detected</h3></CardTitle></CardHeader>
        <CardContent className="flex flex-wrap gap-1.5">{r.skills.length ? r.skills.map((s) => <Badge key={s} variant="outline" asChild><Link href={`/jobs/remote-${s}`}>{SKILL_LABELS[s] ?? s}</Link></Badge>) : <span className="text-muted-foreground">No recognised technical skills - list them explicitly in a Skills section.</span>}</CardContent>
      </Card>
    </div>
  );
}
