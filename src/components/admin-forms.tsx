"use client";
import { useActionState, useState, useTransition } from "react";
import { adminAddFounder, adminAddSource, adminExpireJob, adminRemoveFounder, adminResolveRequest, adminReviewFounders, adminRun, adminSavePlan, adminSendCampaign, adminSetRole, adminReviewSource, adminToggleSource } from "@/app/admin/actions";
import { toast } from "sonner";
import { OptionSelect } from "./option-select";
import { Button } from "./ui/button";
import { Card, CardAction, CardContent, CardFooter, CardHeader, CardTitle } from "./ui/card";
import { Checkbox } from "./ui/checkbox";
import { Field, FieldGroup, FieldLabel } from "./ui/field";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";
import { SOURCE_TYPES } from "@/lib/source-types";


export function AddSourceForm() {
  const [state, action, pending] = useActionState(adminAddSource, null);
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <OptionSelect name="type" aria-label="Source type" defaultValue={SOURCE_TYPES[0]} options={SOURCE_TYPES.map((s) => ({ value: s, label: s }))} className="data-[size=default]:h-9" />
      <Input name="token" placeholder="board token, e.g. vercel" className="h-9 w-48" required />
      <Input name="name" placeholder="Company name (optional)" className="h-9 w-48" />
      <Input name="domain" placeholder="domain.com (optional)" className="h-9 w-44" />
      <Button size="sm" disabled={pending}>Add & ingest</Button>
      {state?.msg && <span className="text-sm text-muted-foreground">{state.msg}</span>}
    </form>
  );
}

export function RunButtons() {
  const [out, setOut] = useState("");
  const [pending, start] = useTransition();
  const run = (k: Parameters<typeof adminRun>[0]) => start(async () => setOut(await adminRun(k)));
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" disabled={pending} onClick={() => run("jobs")}>Refresh due sources</Button>
        <Button size="sm" variant="outline" disabled={pending} onClick={() => run("discover")}>Discover boards (40)</Button>
        <Button size="sm" variant="outline" disabled={pending} onClick={() => run("yc")}>Re-import YC</Button>
        <Button size="sm" variant="outline" disabled={pending} onClick={() => run("geocode")}>Geocode (30)</Button>
        <Button size="sm" variant="outline" disabled={pending} onClick={() => run("alerts")}>Send due alerts</Button>
      </div>
      {(pending || out) && <pre className="overflow-x-auto rounded-lg bg-subtle p-2 text-xs">{pending ? "Running…" : out}</pre>}
    </div>
  );
}

export function SourceActions({ id, enabled, held }: { id: number; enabled: boolean; held?: boolean }) {
  const [pending, start] = useTransition();
  if (held)
    return (
      <div className="flex gap-1">
        <Button size="xs" variant="ghost" disabled={pending} onClick={() => start(() => adminReviewSource(id, true))}>Approve</Button>
        <Button size="xs" variant="ghost" disabled={pending} onClick={() => start(() => adminReviewSource(id, false))}>Reject</Button>
      </div>
    );
  return (
    <div className="flex gap-1">
      <Button size="xs" variant="ghost" disabled={pending} onClick={() => start(async () => void (await adminRun("jobs", id)))}>Run</Button>
      <Button size="xs" variant="ghost" disabled={pending} onClick={() => start(() => adminToggleSource(id, !enabled))}>{enabled ? "Disable" : "Enable"}</Button>
    </div>
  );
}

export function RoleToggle({ userId, role }: { userId: string; role: string }) {
  const [pending, start] = useTransition();
  return <Button size="xs" variant="ghost" disabled={pending} onClick={() => start(() => adminSetRole(userId, role === "admin" ? "user" : "admin"))}>{role === "admin" ? "Revoke admin" : "Make admin"}</Button>;
}

export function PlanForm({ plan }: { plan: { id: string; name: string; priceUsdCents: number; priceInrPaise: number; providerProducts: Record<string, Record<string, string>>; features: unknown; active: boolean; highlight: boolean } }) {
  const [state, action, pending] = useActionState(adminSavePlan, null);
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle className="font-mono text-xs font-normal text-muted-foreground">{plan.id}</CardTitle>
        {state?.msg && <CardAction className="text-xs">{state.msg}</CardAction>}
      </CardHeader>
      <CardContent>
        <form action={action} id={`plan-${plan.id}`}>
          <input type="hidden" name="id" value={plan.id} />
          <FieldGroup className="gap-3">
            <div className="grid grid-cols-2 gap-3">
              <Field className="gap-1.5"><FieldLabel htmlFor={`${plan.id}-name`} className="text-xs">Name</FieldLabel><Input id={`${plan.id}-name`} name="name" defaultValue={plan.name} /></Field>
              <Field className="gap-1.5"><FieldLabel htmlFor={`${plan.id}-usd`} className="text-xs">USD (cents)</FieldLabel><Input id={`${plan.id}-usd`} name="priceUsdCents" type="number" defaultValue={plan.priceUsdCents} /></Field>
              <Field className="gap-1.5"><FieldLabel htmlFor={`${plan.id}-inr`} className="text-xs">INR (paise)</FieldLabel><Input id={`${plan.id}-inr`} name="priceInrPaise" type="number" defaultValue={plan.priceInrPaise} /></Field>
              <Field className="gap-1.5"><FieldLabel htmlFor={`${plan.id}-dodo-usd`} className="text-xs">Dodo product (USD)</FieldLabel><Input id={`${plan.id}-dodo-usd`} name="dodoUsd" defaultValue={plan.providerProducts?.dodo?.USD ?? ""} placeholder="pdt_..." /></Field>
              <Field className="gap-1.5"><FieldLabel htmlFor={`${plan.id}-dodo-inr`} className="text-xs">Dodo product (INR)</FieldLabel><Input id={`${plan.id}-dodo-inr`} name="dodoInr" defaultValue={plan.providerProducts?.dodo?.INR ?? ""} placeholder="pdt_..." /></Field>
              <div className="flex items-end gap-4 pb-2">
                <Field orientation="horizontal" className="w-auto"><Checkbox id={`${plan.id}-active`} name="active" defaultChecked={plan.active} /><FieldLabel htmlFor={`${plan.id}-active`} className="text-xs font-normal">Active</FieldLabel></Field>
                <Field orientation="horizontal" className="w-auto"><Checkbox id={`${plan.id}-highlight`} name="highlight" defaultChecked={plan.highlight} /><FieldLabel htmlFor={`${plan.id}-highlight`} className="text-xs font-normal">Highlight</FieldLabel></Field>
              </div>
            </div>
            <Field className="gap-1.5"><FieldLabel htmlFor={`${plan.id}-features`} className="text-xs">Features (JSON)</FieldLabel><Textarea id={`${plan.id}-features`} name="features" defaultValue={JSON.stringify(plan.features, null, 2)} className="min-h-48 font-mono text-xs" /></Field>
          </FieldGroup>
        </form>
      </CardContent>
      <CardFooter>
        <Button size="sm" type="submit" form={`plan-${plan.id}`} disabled={pending}>Save</Button>
      </CardFooter>
    </Card>
  );
}

export function FounderForm({ companyId }: { companyId: number }) {
  const [state, action, pending] = useActionState(adminAddFounder, null);
  return (
    <Card size="sm"><CardContent><form action={action} className="grid gap-2 md:grid-cols-4">
      <input type="hidden" name="companyId" value={companyId} />
      <Input name="name" placeholder="Name *"  required />
      <Input name="title" placeholder="Title (CEO, CTO…)" />
      <Input name="linkedinUrl" placeholder="LinkedIn URL" />
      <Input name="twitterUrl" placeholder="X URL" />
      <Input name="email" placeholder="Email (only if published)" />
      <OptionSelect name="emailStatus" aria-label="Email status" defaultValue="unverified" className="w-full" options={[{ value: "unverified", label: "unverified" }, { value: "published", label: "published (on company site)" }, { value: "verified", label: "verified (confirmed deliverable)" }]} />
      <Input name="sourceUrl" placeholder="Public source URL *" className="md:col-span-2" required />
      <div className="flex items-center gap-2 md:col-span-4"><Button size="sm" disabled={pending}>Save founder</Button>{state?.msg && <span className="text-xs text-muted-foreground">{state.msg}</span>}</div>
    </form></CardContent></Card>
  );
}

type ReviewCandidate = { id: number; name: string; title: string | null; linkedinUrl: string | null; twitterUrl: string | null; email: string | null; source: string; sourceUrl: string; evidence: string | null };

/** One company's queued founders: tick the right ones, then approve or reject them together. */
export function FounderReviewGroup({ company, candidates }: { company: { name: string; slug: string; domain: string | null; remoteJobs: number; liveFounders: string[] }; candidates: ReviewCandidate[] }) {
  // YC lists are reliable, so they start ticked; text matched on a website starts unticked.
  const [picked, setPicked] = useState(() => new Set(candidates.filter((c) => c.source === "yc").map((c) => c.id)));
  const [pending, start] = useTransition();
  const ids = [...picked].filter((id) => candidates.some((c) => c.id === id));
  const toggle = (id: number, on: boolean) => setPicked((p) => { const n = new Set(p); if (on) n.add(id); else n.delete(id); return n; });
  // A toast, not inline text: the card leaves the page once its rows are handled.
  const review = (approve: boolean, which: number[]) => start(async () => void toast(`${company.name}: ${(await adminReviewFounders(which, approve)).msg}`));
  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle className="text-sm">
          <a href={`/startups/company/${company.slug}`} target="_blank" rel="noopener" className="underline">{company.name}</a>
          <span className="ml-2 font-normal text-muted-foreground">{company.domain ?? "no website"} · {company.remoteJobs} remote roles{company.liveFounders.length ? ` · live: ${company.liveFounders.join(", ")}` : ""}</span>
        </CardTitle>
        <CardAction className="flex gap-1">
          <Button size="xs" disabled={pending || !ids.length} onClick={() => review(true, ids)}>Approve {ids.length || ""}</Button>
          <Button size="xs" variant="ghost" disabled={pending} onClick={() => review(false, candidates.map((c) => c.id))}>Reject all</Button>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col divide-y">
        {candidates.map((c) => (
          <label key={c.id} className="flex items-start gap-3 py-2 text-sm">
            <Checkbox className="mt-0.5" checked={picked.has(c.id)} onCheckedChange={(v) => toggle(c.id, v === true)} aria-label={`Approve ${c.name}`} />
            <div className="min-w-0 flex-1">
              <div>
                <span className="font-medium">{c.name}</span>
                {c.title && <span className="text-muted-foreground"> · {c.title}</span>}
              </div>
              <div className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                <a href={c.sourceUrl} target="_blank" rel="noopener" className="underline">{c.source === "yc" ? "YC page" : new URL(c.sourceUrl).pathname}</a>
                {c.linkedinUrl && <a href={c.linkedinUrl} target="_blank" rel="noopener" className="underline">LinkedIn</a>}
                {c.twitterUrl && <a href={c.twitterUrl} target="_blank" rel="noopener" className="underline">X</a>}
                {c.email && <span>{c.email} (published)</span>}
                {c.source === "website" && c.evidence && <span className="w-full">{c.evidence}</span>}
              </div>
            </div>
          </label>
        ))}
      </CardContent>
    </Card>
  );
}

export function RemoveFounder({ id }: { id: number }) {
  const [pending, start] = useTransition();
  return <Button size="xs" variant="ghost" disabled={pending} onClick={() => start(() => adminRemoveFounder(id))}>Remove</Button>;
}

export function RequestActions({ id }: { id: number }) {
  const [pending, start] = useTransition();
  return (
    <div className="flex gap-1">
      <Button size="xs" variant="ghost" disabled={pending} onClick={() => start(() => adminResolveRequest(id, "done"))}>Done</Button>
      <Button size="xs" variant="ghost" disabled={pending} onClick={() => start(() => adminResolveRequest(id, "rejected"))}>Reject</Button>
    </div>
  );
}

export function ExpireJob({ id }: { id: number }) {
  const [pending, start] = useTransition();
  return <Button size="xs" variant="ghost" disabled={pending} onClick={() => start(() => adminExpireJob(id))}>Expire</Button>;
}

export function CampaignForm() {
  const [state, action, pending] = useActionState(adminSendCampaign, null);
  return (
    <form action={action} className="flex max-w-2xl flex-col gap-3">
      <OptionSelect name="audience" aria-label="Audience" defaultValue="all" className="data-[size=default]:h-9" options={[{ value: "all", label: "All users" }, { value: "free", label: "Free users" }, { value: "premium", label: "Premium members" }]} />
      <Input name="subject" placeholder="Subject" required />
      <Textarea name="body" placeholder="Plain text. Blank lines become paragraphs." className="min-h-48" required />
      <Input name="confirm" placeholder='Leave empty first; then type "SEND N" to confirm' />
      <div className="flex items-center gap-3"><Button disabled={pending}>Send</Button>{state?.msg && <span className="text-sm text-muted-foreground">{state.msg}</span>}</div>
    </form>
  );
}
