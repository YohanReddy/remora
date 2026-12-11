"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "./ui/button";

export function LeaveBoardButton({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      size="sm"
      variant="outline"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await fetch(`/api/resume-worth/${id}/board`, { method: "DELETE" });
        router.refresh();
      }}
    >
      Leave the board
    </Button>
  );
}
