"use client";
import { Bookmark } from "lucide-react";
import { useOptimistic, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { toggleSaveJob } from "@/app/actions";
import { cn } from "@/lib/utils";
import { Button } from "./ui/button";

export function SaveJobButton({ jobId, saved, withLabel }: { jobId: number; saved: boolean; withLabel?: boolean }) {
  const [optimistic, setOptimistic] = useOptimistic(saved);
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <Button
      type="button"
      variant={withLabel ? "outline" : "ghost"}
      size={withLabel ? "default" : "icon"}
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
      className={cn("text-muted-foreground", optimistic && "text-foreground")}
    >
      <Bookmark className={cn(optimistic && "fill-current")} />
      {withLabel && (optimistic ? "Saved" : "Save")}
    </Button>
  );
}
