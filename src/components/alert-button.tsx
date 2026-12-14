"use client";
import { Bell, BookmarkPlus } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { createAlert, saveSearch } from "@/app/actions";
import type { JobQuery } from "@/db/schema";
import { queryString, signupHref } from "@/lib/job-query";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "./ui/dialog";
import { Input } from "./ui/input";
import { Field, FieldGroup, FieldLabel } from "./ui/field";
import { RadioGroup, RadioGroupItem } from "./ui/radio-group";

export function AlertButton({
  query,
  defaultName,
  signedIn,
  canSaveSearch,
  alerts,
}: {
  query: JobQuery;
  defaultName: string;
  signedIn: boolean;
  canSaveSearch: boolean;
  /** How many alerts the user has and their plan allows, so the dialog can say so before they try. */
  alerts?: { used: number; max: number } | null;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(defaultName);
  const [freq, setFreq] = useState<"daily" | "weekly">("daily");
  const [pending, start] = useTransition();
  const full = !!alerts && alerts.used >= alerts.max;
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams().toString();
  if (!signedIn)
    return (
      <Button asChild variant="outline" size="sm">
        {/* Sign up with this exact search as the alert, then come back to it rather than to an unfiltered /jobs. */}
        <Link href={signupHref({ name: defaultName, query: queryString(query) }, params ? `${pathname}?${params}` : pathname)}>
          <Bell /> Get alerts
        </Link>
      </Button>
    );
  return (
    <div className="flex gap-2">
      {canSaveSearch && (
        <Button
          variant="ghost"
          size="sm"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await saveSearch(defaultName, query);
              if ("error" in r) toast.error(r.error === "limit" ? "Saved search limit reached" : "Couldn't save search");
              else toast.success("Search saved");
            })
          }
        >
          <BookmarkPlus /> Save search
        </Button>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button variant="outline" size="sm">
            <Bell /> Create alert
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Email me new jobs like these</DialogTitle>
            <DialogDescription>We&apos;ll send a digest of new matching roles. You can pause or delete it anytime.</DialogDescription>
          </DialogHeader>
          {full ? (
            <p className="rounded-lg bg-subtle px-3 py-2.5 text-sm">
              You&apos;re using {alerts!.used} of {alerts!.max} alert{alerts!.max === 1 ? "" : "s"} on your plan. Delete one under{" "}
              <Link href="/account/alerts" className="font-medium underline underline-offset-4">Alerts</Link>
              {alerts!.max < 20 && (
                <>
                  , or <Link href="/pricing" className="font-medium underline underline-offset-4">upgrade for 20</Link>
                </>
              )}
              .
            </p>
          ) : (
            alerts && <p className="text-xs text-muted-foreground">{alerts.used} of {alerts.max} alert{alerts.max === 1 ? "" : "s"} used on your plan.</p>
          )}
          <FieldGroup className="gap-3">
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Alert name" aria-label="Alert name" />
            <RadioGroup value={freq} onValueChange={(v) => setFreq(v as typeof freq)} className="flex gap-4" aria-label="Frequency">
              {(["daily", "weekly"] as const).map((f) => (
                <Field key={f} orientation="horizontal" className="w-auto">
                  <RadioGroupItem value={f} id={`alert-${f}`} />
                  <FieldLabel htmlFor={`alert-${f}`} className="font-normal">{f === "daily" ? "Daily" : "Weekly"}</FieldLabel>
                </Field>
              ))}
            </RadioGroup>
          </FieldGroup>
          <DialogFooter>
            <Button
              disabled={pending || full}
              onClick={() =>
                start(async () => {
                  const r = await createAlert({ name, query, frequency: freq });
                  if ("ok" in r) {
                    toast.success("Alert created");
                    setOpen(false);
                    router.refresh();
                  } else if (r.error === "limit") toast.error(`Your plan allows ${r.limit} alert${r.limit === 1 ? "" : "s"}. Upgrade for more.`);
                  else toast.error("Couldn't create the alert");
                })
              }
            >
              Create alert
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
