"use client";
import { Bookmark } from "lucide-react";
import { useOptimistic, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { toggleSaveJob } from "@/app/actions";
import { cn } from "@/lib/utils";

export function SaveJobButton({ jobId, saved, withLabel }: { jobId: number; saved: boolean; withLabel?: boolean }) {
  const [optimistic, setOptimistic] = useOptimistic(saved);
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <button
      type="button"
      aria-label={optimistic ? "Remove from saved" : "Save job"}
      disabled={pending}
      onClick={() =>
        start(async () => {
          setOptimistic(!optimistic);
          const r = await toggleSaveJob(jobId);
          if (r.error === "auth") {
            router.push(`/login?next=${encodeURIComponent(location.pathname)}`);
            return;
          }
          toast(r.saved ? "Saved" : "Removed from saved");
        })
      }
      className={cn(
        "inline-flex items-center gap-1.5 rounded-lg border bg-background px-2 py-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground",
        optimistic && "border-foreground/20 text-foreground",
      )}
    >
      <Bookmark className={cn("size-4", optimistic && "fill-current")} />
      {withLabel && (optimistic ? "Saved" : "Save")}
    </button>
  );
}
