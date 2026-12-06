import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

export function Pagination({ page, pages, basePath, params }: { page: number; pages: number; basePath: string; params: Record<string, string | undefined> }) {
  if (pages <= 1) return null;
  const href = (p: number) => {
    const sp = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined) as [string, string][]);
    if (p > 1) sp.set("page", String(p));
    else sp.delete("page");
    const qs = sp.toString();
    return `${basePath}${qs ? `?${qs}` : ""}`;
  };
  const cls = "inline-flex h-9 items-center gap-1 rounded-lg bg-card px-3 text-sm font-medium shadow-[0_0_0_1px_var(--border)] transition-[background-color,scale] duration-150 hover:bg-subtle active:scale-[0.96]";
  return (
    <nav className="flex items-center justify-between pt-6" aria-label="Pagination">
      {page > 1 ? (
        <Link className={cls} href={href(page - 1)} rel="prev">
          <ChevronLeft className="size-4" /> Previous
        </Link>
      ) : (
        <span />
      )}
      <span className="font-mono text-xs text-muted-foreground">
        {page} / {pages.toLocaleString()}
      </span>
      {page < pages ? (
        <Link className={cls} href={href(page + 1)} rel="next">
          Next <ChevronRight className="size-4" />
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}
