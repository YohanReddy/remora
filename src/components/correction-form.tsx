"use client";
import { CircleCheck } from "lucide-react";
import { useActionState } from "react";
import { submitRemovalRequest } from "@/app/actions";
import { OptionSelect } from "./option-select";
import { Alert, AlertDescription, AlertTitle } from "./ui/alert";
import { Button } from "./ui/button";
import { Card, CardContent } from "./ui/card";
import { Field, FieldError, FieldGroup, FieldLabel } from "./ui/field";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";

export function CorrectionForm({ company, kind }: { company?: string; kind?: string }) {
  const [state, action, pending] = useActionState(submitRemovalRequest, null);
  if (state?.ok)
    return (
      <Alert>
        <CircleCheck />
        <AlertTitle>Thanks - your request is in our review queue.</AlertTitle>
        <AlertDescription>We&apos;ll reply by email, usually within a few working days.</AlertDescription>
      </Alert>
    );
  return (
    <Card>
    <CardContent>
    <form action={action}>
      <FieldGroup className="gap-4">
      <Field className="gap-1.5">
        <FieldLabel htmlFor="cf-kind">Request type</FieldLabel>
        <OptionSelect id="cf-kind" name="kind" defaultValue={kind ?? "correction"} className="w-full data-[size=default]:h-9" options={[
          { value: "correction", label: "Correct company or job information" },
          { value: "founder_removal", label: "Remove my founder profile or contact details" },
          { value: "company_missing", label: "My company is missing" },
        ]} />
      </Field>
      <Field className="gap-1.5"><FieldLabel htmlFor="cf-email">Your email *</FieldLabel><Input id="cf-email" name="email" type="email" required autoComplete="email" /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field className="gap-1.5"><FieldLabel htmlFor="cf-company">Company (name or URL slug)</FieldLabel><Input id="cf-company" name="companySlug" defaultValue={company} /></Field>
        <Field className="gap-1.5"><FieldLabel htmlFor="cf-founder">Founder name (if relevant)</FieldLabel><Input id="cf-founder" name="founderName" /></Field>
      </div>
      <Field className="gap-1.5"><FieldLabel htmlFor="cf-message">What should change? *</FieldLabel><Textarea id="cf-message" name="message" required minLength={5} className="min-h-32" placeholder="Include links to the correct information where possible. For a missing company, include its careers page URL." /></Field>
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      {state?.error && <FieldError>{state.error}</FieldError>}
      <div><Button disabled={pending}>{pending ? "Sending…" : "Send request"}</Button></div>
      </FieldGroup>
    </form>
    </CardContent>
    </Card>
  );
}
