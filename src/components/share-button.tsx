"use client";
import { Check, Link2, Share2 } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

const btn =
  "inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-sm text-muted-foreground shadow-[0_0_0_1px_var(--border)] transition-[color,background-color,scale] duration-150 hover:bg-accent hover:text-foreground active:scale-[0.96]";
const swap = "transition-[opacity,scale,filter] duration-200 ease-[cubic-bezier(0.2,0,0,1)]";

export function ShareButtons({ url, title }: { url: string; title: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <>
      <button
        type="button"
        className={btn}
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
      </button>
      <button
        type="button"
        aria-label="Share"
        className={cn(btn, "px-2.5")}
        onClick={async () => {
          if (navigator.share) await navigator.share({ url, title }).catch(() => {});
          else window.open(`https://x.com/intent/post?text=${encodeURIComponent(title)}&url=${encodeURIComponent(url)}`, "_blank", "noopener");
        }}
      >
        <Share2 className="size-4" />
      </button>
    </>
  );
}
