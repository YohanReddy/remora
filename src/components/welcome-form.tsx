"use client";
import { ArrowRight, Loader2 } from "lucide-react";
import { useActionState, useState } from "react";
import { startFirstAlert } from "@/app/actions";
import { COUNTRIES } from "@/lib/geo";
import { WORLDWIDE } from "@/lib/job-query";
import { CATEGORIES } from "@/lib/taxonomy";
import { OptionSelect } from "./option-select";
import { Button } from "./ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "./ui/field";
import { Input } from "./ui/input";

const ROLE_OPTIONS = [
  ...CATEGORIES.map((c) => ({ value: c.slug, label: c.name })),
  { value: "keyword", label: "Something else: type a title or skill" },
  { value: "any", label: "Any field" },
];

const WHERE_OPTIONS = [
  { value: WORLDWIDE, label: "Anywhere: only roles open worldwide" },
  ...[...COUNTRIES].sort((a, b) => a.name.localeCompare(b.name)).map((c) => ({ value: c.code, label: c.name })),
];

/** The two questions after sign-up. Submitting creates the first alert and sends its first matches. */
export function WelcomeForm({
  role,
  keyword,
  where,
  preset,
  freq,
  next,
}: {
  role?: string;
  keyword?: string;
  where?: string;
  preset?: string;
  freq?: string;
  next?: string;
}) {
  const [state, action, pending] = useActionState(startFirstAlert, null);
  const [pick, setPick] = useState<string | undefined>(role);
  const [place, setPlace] = useState<string | undefined>(where);

  return (
    <form action={action}>
      <input type="hidden" name="preset" value={preset ?? ""} />
      <input type="hidden" name="freq" value={freq ?? ""} />
      <input type="hidden" name="next" value={next ?? ""} />
      <input type="hidden" name="role" value={pick ?? ""} />
      <input type="hidden" name="where" value={place ?? ""} />
      <FieldGroup className="gap-5">
        <Field>
          <FieldLabel htmlFor="welcome-role">
            <span className="font-mono text-[11px] text-muted-foreground">1</span> What kind of role are you after?
          </FieldLabel>
          <OptionSelect id="welcome-role" aria-label="Role" value={pick} onValueChange={setPick} options={ROLE_OPTIONS} placeholder="Pick a field" className="h-10 w-full" />
          {pick === "keyword" && (
            <Input name="keyword" defaultValue={keyword} required autoFocus maxLength={120} placeholder="e.g. Rust, product designer, SEO" aria-label="Job title or skill" className="h-10 text-[15px] md:text-[15px]" />
          )}
        </Field>
        <Field>
          <FieldLabel htmlFor="welcome-where">
            <span className="font-mono text-[11px] text-muted-foreground">2</span> Where can you work from?
          </FieldLabel>
          <OptionSelect id="welcome-where" aria-label="Where you can work from" value={place} onValueChange={setPlace} options={WHERE_OPTIONS} placeholder="Pick a country" className="h-10 w-full" />
        </Field>
        {state?.error && <FieldError>{state.error}</FieldError>}
        <Button type="submit" size="lg" className="h-10 w-full" disabled={pending || !pick || !place}>
          {pending ? <Loader2 className="animate-spin" /> : null} Send my first matches <ArrowRight />
        </Button>
      </FieldGroup>
    </form>
  );
}
