"use client";
import { useActionState } from "react";
import { submitRemovalRequest } from "@/app/actions";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";

export function CorrectionForm({ company, kind }: { company?: string; kind?: string }) {
  const [state, action, pending] = useActionState(submitRemovalRequest, null);
  if (state?.ok) return <div className="rounded-xl surface-inset p-6 text-sm">Thanks — your request is in our review queue. We&apos;ll reply by email, usually within a few working days.</div>;
  return (
    <form action={action} className="space-y-4 rounded-xl surface p-5">
      <label className="block space-y-1 text-sm">
        <span className="font-medium">Request type</span>
        <select name="kind" defaultValue={kind ?? "correction"} className="h-9 w-full rounded-lg bg-card px-2 shadow-[0_0_0_1px_var(--border)] outline-none">
          <option value="correction">Correct company or job information</option>
          <option value="founder_removal">Remove my founder profile or contact details</option>
          <option value="company_missing">My company is missing</option>
        </select>
      </label>
      <label className="block space-y-1 text-sm"><span className="font-medium">Your email *</span><Input name="email" type="email" required autoComplete="email" /></label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block space-y-1 text-sm"><span className="font-medium">Company (name or URL slug)</span><Input name="companySlug" defaultValue={company} /></label>
        <label className="block space-y-1 text-sm"><span className="font-medium">Founder name (if relevant)</span><Input name="founderName" /></label>
      </div>
      <label className="block space-y-1 text-sm"><span className="font-medium">What should change? *</span><Textarea name="message" required minLength={5} className="min-h-32" placeholder="Include links to the correct information where possible. For a missing company, include its careers page URL." /></label>
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      {state?.error && <p className="text-sm text-destructive">{state.error}</p>}
      <Button disabled={pending}>{pending ? "Sending…" : "Send request"}</Button>
    </form>
  );
}
