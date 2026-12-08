"use client";
import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

/** After returning from checkout we wait for the verified webhook; we never unlock from the redirect itself. */
export function CheckoutPending() {
  const router = useRouter();
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (tries > 20) return;
    const id = setTimeout(() => {
      router.refresh();
      setTries((n) => n + 1);
    }, 3000);
    return () => clearTimeout(id);
  }, [tries, router]);
  return (
    <div className="flex items-center gap-2 rounded-lg border bg-subtle px-4 py-3 text-sm">
      {tries <= 20 ? <Loader2 className="size-4 animate-spin" /> : null}
      {tries <= 20 ? "Confirming your payment with the payment provider… this usually takes a few seconds." : "Still waiting for confirmation. If you were charged, access will unlock automatically shortly - or contact support."}
    </div>
  );
}
