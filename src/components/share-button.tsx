"use client";
import { Check, Link2, Share2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";

export function ShareButtons({ url, title }: { url: string; title: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex gap-2">
      <Button
        variant="outline"
        size="sm"
        onClick={async () => {
          await navigator.clipboard.writeText(url);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}
      >
        {copied ? <Check /> : <Link2 />}
        {copied ? "Copied" : "Copy link"}
      </Button>
      <Button
        variant="outline"
        size="sm"
        onClick={async () => {
          if (navigator.share) await navigator.share({ url, title }).catch(() => {});
          else window.open(`https://x.com/intent/post?text=${encodeURIComponent(title)}&url=${encodeURIComponent(url)}`, "_blank", "noopener");
        }}
      >
        <Share2 />
        Share
      </Button>
    </div>
  );
}
