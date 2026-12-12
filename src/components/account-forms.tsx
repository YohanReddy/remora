"use client";
import { useActionState } from "react";
import { deleteAccount, updateProfile } from "@/app/actions";
import { COUNTRIES } from "@/lib/geo";
import { OptionSelect } from "./option-select";
import { Button } from "./ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "./ui/field";
import { Input } from "./ui/input";

const COUNTRY_OPTIONS = [...COUNTRIES].sort((a, b) => a.name.localeCompare(b.name)).map((c) => ({ value: c.code, label: c.name }));

export function ProfileForm({ name, country }: { name: string; country: string | null }) {
  const [state, action, pending] = useActionState(updateProfile, null);
  return (
    <form action={action}>
      <FieldGroup className="gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field className="gap-1.5">
            <FieldLabel htmlFor="pf-name">Name</FieldLabel>
            <Input id="pf-name" name="name" defaultValue={name} required maxLength={80} autoComplete="name" />
          </Field>
          <Field className="gap-1.5">
            <FieldLabel htmlFor="pf-country">I can work from</FieldLabel>
            <OptionSelect id="pf-country" name="country" defaultValue={country ?? undefined} anyLabel="Anywhere (don't filter)" className="w-full data-[size=default]:h-9" options={COUNTRY_OPTIONS} />
            <FieldDescription>Search shows roles open to people in this country first.</FieldDescription>
          </Field>
        </div>
        <div className="flex items-center gap-3">
          <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save profile"}</Button>
          <p role="status" className="text-sm text-muted-foreground">{state?.ok ? "Saved." : null}</p>
        </div>
        {state && !state.ok && <FieldError>{state.error}</FieldError>}
      </FieldGroup>
    </form>
  );
}

export function DeleteAccountForm({ email }: { email: string }) {
  const [state, action, pending] = useActionState(deleteAccount, null);
  return (
    <form action={action}>
      <FieldGroup className="gap-3">
        <Field className="gap-1.5">
          <FieldLabel htmlFor="da-confirm">Type {email} to confirm</FieldLabel>
          <Input id="da-confirm" name="confirm" autoComplete="off" required />
        </Field>
        {state && !state.ok && <FieldError>{state.error}</FieldError>}
        <div>
          <Button type="submit" variant="destructive" disabled={pending}>{pending ? "Deleting…" : "Delete my account"}</Button>
        </div>
      </FieldGroup>
    </form>
  );
}
