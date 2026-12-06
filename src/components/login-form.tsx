"use client";
import { Loader2, Mail } from "lucide-react";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

export function LoginForm({ next, google }: { next: string; google: boolean }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  return (
    <div className="space-y-4">
      {google && (
        <>
          <Button variant="outline" size="lg" className="h-10 w-full" onClick={() => authClient.signIn.social({ provider: "google", callbackURL: next })}>
            <svg viewBox="0 0 24 24" className="size-4" aria-hidden>
              <path fill="#4285F4" d="M22.6 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h6c-.3 1.4-1 2.5-2.2 3.3v2.7h3.5c2.1-1.9 3.3-4.7 3.3-8Z" />
              <path fill="#34A853" d="M12 23c3 0 5.4-1 7.3-2.7l-3.5-2.7c-1 .7-2.3 1.1-3.8 1.1-2.9 0-5.4-2-6.3-4.6H2.1v2.8C3.9 20.5 7.7 23 12 23Z" />
              <path fill="#FBBC05" d="M5.7 14.1c-.2-.7-.4-1.4-.4-2.1s.1-1.4.4-2.1V7.1H2.1C1.4 8.6 1 10.2 1 12s.4 3.4 1.1 4.9l3.6-2.8Z" />
              <path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.1-3.1C17.4 2.1 15 1 12 1 7.7 1 3.9 3.5 2.1 7.1l3.6 2.8C6.6 7.4 9.1 5.4 12 5.4Z" />
            </svg>
            Continue with Google
          </Button>
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <div className="h-px flex-1 bg-border" /> or <div className="h-px flex-1 bg-border" />
          </div>
        </>
      )}
      {state === "sent" ? (
        <div className="rounded-xl bg-subtle p-4 text-sm shadow-[inset_0_0_0_1px_var(--border)]">
          <Mail className="mb-2 size-5" />
          Check <span className="font-medium">{email}</span> for a sign-in link. It expires in 15 minutes.
        </div>
      ) : (
        <form
          className="space-y-2"
          onSubmit={async (e) => {
            e.preventDefault();
            setState("sending");
            const { error } = await authClient.signIn.magicLink({ email, callbackURL: next });
            setState(error ? "error" : "sent");
          }}
        >
          <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" aria-label="Email" className="h-10 text-[15px] md:text-[15px]" />
          <Button type="submit" size="lg" className="h-10 w-full" disabled={state === "sending"}>
            {state === "sending" && <Loader2 className="animate-spin" />} Email me a sign-in link
          </Button>
          {state === "error" && <p className="text-sm text-destructive">Something went wrong. Please try again.</p>}
        </form>
      )}
      <p className="text-xs leading-relaxed text-muted-foreground">By continuing you agree to our <a href="/terms" className="underline">Terms</a> and <a href="/privacy" className="underline">Privacy Policy</a>.</p>
    </div>
  );
}
