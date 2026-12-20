import Link from "next/link";
import { nf } from "@/lib/format";

/** A titled row of plain links under a listing: the internal links that tie landing pages together. */
export function RelatedLinks({ title, links }: { title: string; links: { href: string; label: string; n?: number }[] }) {
  if (!links.length) return null;
  return (
    <div className="mx-auto max-w-6xl border-t px-4 pt-8 [&+&]:border-t-0 [&+&]:pt-6">
      <h2 className="text-sm font-semibold">{title}</h2>
      <p className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm">
        {links.map((l) => (
          <Link key={l.href} href={l.href} className="text-muted-foreground underline decoration-border underline-offset-4 transition-colors hover:text-foreground hover:decoration-tint">
            {l.label}
            {l.n != null && <span className="ml-1 tabular-nums text-muted-foreground/70">{nf(l.n)}</span>}
          </Link>
        ))}
      </p>
    </div>
  );
}
