"use client";
import { Bell, BookmarkPlus } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { createAlert, saveSearch } from "@/app/actions";
import type { JobQuery } from "@/db/schema";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "./ui/dialog";
import { Input } from "./ui/input";
import { Field, FieldGroup, FieldLabel } from "./ui/field";
import { RadioGroup, RadioGroupItem } from "./ui/radio-group";

export function AlertButton({ query, defaultName, signedIn, canSaveSearch }: { query: JobQuery; defaultName: string; signedIn: boolean; canSaveSearch: boolean }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(defaultName);
  const [freq, setFreq] = useState<"daily" | "weekly">("daily");
  const [pending, start] = useTransition();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams().toString();
  if (!signedIn)
    return (
      <Button asChild variant="outline" size="sm">
        {/* Come back to this exact search after signing in, not to an unfiltered /jobs. */}
        <Link href={`/login?next=${encodeURIComponent(params ? `${pathname}?${params}` : pathname)}`}>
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
              disabled={pending}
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
