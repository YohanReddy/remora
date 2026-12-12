"use client";
import { Check, Link2, Share2 } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { Button } from "./ui/button";

const swap = "transition-[opacity,scale,filter] duration-200 ease-[cubic-bezier(0.2,0,0,1)]";

export function ShareButtons({ url, title }: { url: string; title: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <>
      <Button
        type="button"
        variant="outline"
        className="text-muted-foreground"
        onClick={async () => {
          await navigator.clipboard.writeText(url);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}
      >
        {/* Both icons stay mounted and cross-fade, so the swap animates both ways. */}
        <span className="relative size-4">
          <Link2 className={cn("absolute inset-0 size-4", swap, copied ? "scale-25 opacity-0 blur-[4px]" : "scale-100 opacity-100 blur-0")} />
          <Check className={cn("absolute inset-0 size-4 text-brand", swap, copied ? "scale-100 opacity-100 blur-0" : "scale-25 opacity-0 blur-[4px]")} />
        </span>
        {copied ? "Copied" : "Copy link"}
      </Button>
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label="Share"
        className="text-muted-foreground"
        onClick={async () => {
          if (navigator.share) await navigator.share({ url, title }).catch(() => {});
          else window.open(`https://x.com/intent/post?text=${encodeURIComponent(title)}&url=${encodeURIComponent(url)}`, "_blank", "noopener");
        }}
      >
        <Share2 />
      </Button>
    </>
  );
}
