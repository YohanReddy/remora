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
        "inline-flex h-8 min-w-8 items-center justify-center gap-1.5 rounded-lg text-sm text-muted-foreground transition-[color,background-color,scale] duration-150 hover:bg-accent hover:text-foreground active:scale-[0.96]",
        withLabel && "px-3 shadow-[0_0_0_1px_var(--border)]",
        optimistic && "text-foreground",
      )}
    >
      <Bookmark className={cn("size-4", optimistic && "fill-current")} />
      {withLabel && (optimistic ? "Saved" : "Save")}
    </button>
  );
}
