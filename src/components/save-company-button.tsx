"use client";
import { Star } from "lucide-react";
import { useOptimistic, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { toggleSaveCompany } from "@/app/actions";
import { Button } from "./ui/button";

export function SaveCompanyButton({ companyId, saved }: { companyId: number; saved: boolean }) {
  const [opt, setOpt] = useOptimistic(saved);
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={pending}
      onClick={() =>
        start(async () => {
          setOpt(!opt);
          const r = await toggleSaveCompany(companyId);
          if (r.error === "auth") return router.push(`/login?next=${encodeURIComponent(location.pathname)}`);
          toast(r.saved ? "Company saved" : "Removed");
        })
      }
    >
      <Star className={opt ? "fill-current" : ""} /> {opt ? "Saved" : "Save company"}
    </Button>
  );
}
