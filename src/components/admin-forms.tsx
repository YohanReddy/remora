"use client";
import { useActionState, useState, useTransition } from "react";
import { adminAddFounder, adminAddSource, adminExpireJob, adminRemoveFounder, adminResolveRequest, adminRun, adminSavePlan, adminSendCampaign, adminSetRole, adminToggleSource } from "@/app/admin/actions";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";
import { SOURCE_TYPES } from "@/lib/source-types";

const sel = "h-9 rounded-lg border bg-background px-2 text-sm";

export function AddSourceForm() {
  const [state, action, pending] = useActionState(adminAddSource, null);
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <select name="type" className={sel}>{SOURCE_TYPES.map((s) => <option key={s}>{s}</option>)}</select>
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
    <div className="space-y-2">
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

export function SourceActions({ id, enabled }: { id: number; enabled: boolean }) {
  const [pending, start] = useTransition();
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
    <form action={action} className="space-y-3 rounded-xl border p-4">
      <input type="hidden" name="id" value={plan.id} />
      <div className="flex items-center justify-between"><span className="font-mono text-xs text-muted-foreground">{plan.id}</span>{state?.msg && <span className="text-xs">{state.msg}</span>}</div>
      <div className="grid grid-cols-2 gap-2">
        <label className="text-xs">Name<Input name="name" defaultValue={plan.name} className="h-8" /></label>
        <label className="text-xs">USD (cents)<Input name="priceUsdCents" type="number" defaultValue={plan.priceUsdCents} className="h-8" /></label>
        <label className="text-xs">INR (paise)<Input name="priceInrPaise" type="number" defaultValue={plan.priceInrPaise} className="h-8" /></label>
        <label className="text-xs">Dodo product (USD)<Input name="dodoUsd" defaultValue={plan.providerProducts?.dodo?.USD ?? ""} placeholder="pdt_..." className="h-8" /></label>
        <label className="text-xs">Dodo product (INR)<Input name="dodoInr" defaultValue={plan.providerProducts?.dodo?.INR ?? ""} placeholder="pdt_..." className="h-8" /></label>
        <div className="flex items-end gap-3 text-xs">
          <label className="flex items-center gap-1"><input type="checkbox" name="active" defaultChecked={plan.active} /> Active</label>
          <label className="flex items-center gap-1"><input type="checkbox" name="highlight" defaultChecked={plan.highlight} /> Highlight</label>
        </div>
      </div>
      <label className="block text-xs">Features (JSON)<Textarea name="features" defaultValue={JSON.stringify(plan.features, null, 2)} className="min-h-48 font-mono text-xs" /></label>
      <Button size="sm" disabled={pending}>Save</Button>
    </form>
  );
}

export function FounderForm({ companyId }: { companyId: number }) {
  const [state, action, pending] = useActionState(adminAddFounder, null);
  return (
    <form action={action} className="grid gap-2 rounded-xl border p-3 md:grid-cols-4">
      <input type="hidden" name="companyId" value={companyId} />
      <Input name="name" placeholder="Name *" className="h-8" required />
      <Input name="title" placeholder="Title (CEO, CTO…)" className="h-8" />
      <Input name="linkedinUrl" placeholder="LinkedIn URL" className="h-8" />
      <Input name="twitterUrl" placeholder="X URL" className="h-8" />
      <Input name="email" placeholder="Email (only if published)" className="h-8" />
      <select name="emailStatus" className={sel}><option value="unverified">unverified</option><option value="published">published (on company site)</option><option value="verified">verified (confirmed deliverable)</option></select>
      <Input name="sourceUrl" placeholder="Public source URL *" className="h-8 md:col-span-2" required />
      <div className="flex items-center gap-2 md:col-span-4"><Button size="sm" disabled={pending}>Save founder</Button>{state?.msg && <span className="text-xs text-muted-foreground">{state.msg}</span>}</div>
    </form>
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
    <form action={action} className="max-w-2xl space-y-3">
      <select name="audience" className={sel}><option value="all">All users</option><option value="free">Free users</option><option value="premium">Premium members</option></select>
      <Input name="subject" placeholder="Subject" required />
      <Textarea name="body" placeholder="Plain text. Blank lines become paragraphs." className="min-h-48" required />
      <Input name="confirm" placeholder='Leave empty first; then type "SEND N" to confirm' />
      <div className="flex items-center gap-3"><Button disabled={pending}>Send</Button>{state?.msg && <span className="text-sm text-muted-foreground">{state.msg}</span>}</div>
    </form>
  );
}
