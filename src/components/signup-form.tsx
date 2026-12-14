"use client";
import { Bell, Loader2, Mail } from "lucide-react";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { type AlertPreset, signupFinishUrl } from "@/lib/job-query";
import { cn } from "@/lib/utils";
import { OptionSelect } from "./option-select";
import { trackClient } from "./track-event";
import { Alert, AlertDescription, AlertTitle } from "./ui/alert";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

const NONE = "none";

/**
 * Free sign-up that also starts a job alert. One email field: the magic link creates the account,
 * and /api/signup/finish creates the alert once the address is confirmed.
 *
 * - `alert`: a fixed alert from the page's context (this job's field, this search).
 * - `choices`: let the visitor pick the alert instead (the first is preselected). `optional` adds "No alert".
 */
export function SignupForm({
  alert,
  choices,
  optional,
  next,
  cta = "Sign up free",
  google,
  className,
}: {
  alert?: AlertPreset | null;
  choices?: AlertPreset[];
  optional?: boolean;
  next?: string;
  cta?: string;
  google?: boolean;
  className?: string;
}) {
  const [email, setEmail] = useState("");
  const [pick, setPick] = useState<string>(choices?.length ? "0" : NONE);
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const chosen = alert ?? (choices && pick !== NONE ? choices[Number(pick)] : null) ?? null;
  const callbackURL = signupFinishUrl(chosen, next);

  if (state === "sent")
    return (
      <Alert className={className}>
        <Mail />
        <AlertTitle>Check {email} to confirm.</AlertTitle>
        <AlertDescription>Click the link and answer two quick questions; your first matches{chosen ? ` for “${chosen.name}”` : ""} arrive within the hour. It expires in 15 minutes.</AlertDescription>
      </Alert>
    );

  return (
    <div className={cn("space-y-3", className)}>
      {google && (
        <>
          <Button type="button" variant="outline" size="lg" className="h-10 w-full" onClick={() => {
              trackClient("Signup Start", { method: "google", alert: !!chosen, page: pageSection() });
              authClient.signIn.social({ provider: "google", callbackURL });
            }}>
            <GoogleMark />
            Continue with Google
          </Button>
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <div className="h-px flex-1 bg-border" /> or <div className="h-px flex-1 bg-border" />
          </div>
        </>
      )}
      <form
        className="space-y-2"
        onSubmit={async (e) => {
          e.preventDefault();
          setState("sending");
          const { error } = await authClient.signIn.magicLink({ email, callbackURL });
          setState(error ? "error" : "sent");
          if (!error) trackClient("Signup Start", { method: "email", alert: !!chosen, page: pageSection() });
        }}
      >
        {choices && choices.length > 0 && (
          <OptionSelect
            aria-label="Email me new jobs in"
            value={pick}
            onValueChange={(v) => setPick(v ?? NONE)}
            options={[...choices.map((c, i) => ({ value: String(i), label: c.name })), ...(optional ? [{ value: NONE, label: "No alert for now" }] : [])]}
            className="h-10 w-full"
          />
        )}
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" aria-label="Email" className="h-10 flex-1 text-[15px] md:text-[15px]" />
          <Button type="submit" size="lg" className="h-10 shrink-0 px-4" disabled={state === "sending"}>
            {state === "sending" ? <Loader2 className="animate-spin" /> : <Bell />} {cta}
          </Button>
        </div>
        {state === "error" && <p className="text-sm text-destructive">Something went wrong. Please try again.</p>}
      </form>
      <p className="text-xs leading-relaxed text-muted-foreground">
        Free, no card. Unsubscribe from any email in one click. By signing up you agree to our <a href="/terms" className="underline">Terms</a> and{" "}
        <a href="/privacy" className="underline">Privacy Policy</a>.
      </p>
    </div>
  );
}

/** Where on the site the sign-up came from: "home", "job", "signup", "tools"... (the first path segment). */
const pageSection = () => location.pathname.split("/")[1] || "home";

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" aria-hidden>
      <path fill="#4285F4" d="M22.6 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h6c-.3 1.4-1 2.5-2.2 3.3v2.7h3.5c2.1-1.9 3.3-4.7 3.3-8Z" />
      <path fill="#34A853" d="M12 23c3 0 5.4-1 7.3-2.7l-3.5-2.7c-1 .7-2.3 1.1-3.8 1.1-2.9 0-5.4-2-6.3-4.6H2.1v2.8C3.9 20.5 7.7 23 12 23Z" />
      <path fill="#FBBC05" d="M5.7 14.1c-.2-.7-.4-1.4-.4-2.1s.1-1.4.4-2.1V7.1H2.1C1.4 8.6 1 10.2 1 12s.4 3.4 1.1 4.9l3.6-2.8Z" />
      <path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.1-3.1C17.4 2.1 15 1 12 1 7.7 1 3.9 3.5 2.1 7.1l3.6 2.8C6.6 7.4 9.1 5.4 12 5.4Z" />
    </svg>
  );
}
