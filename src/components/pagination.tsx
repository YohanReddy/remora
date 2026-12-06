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
  const cls = "inline-flex h-8 items-center gap-1 rounded-lg border px-3 text-sm hover:bg-accent";
  return (
    <nav className="flex items-center justify-between pt-4" aria-label="Pagination">
      {page > 1 ? (
        <Link className={cls} href={href(page - 1)} rel="prev">
          <ChevronLeft className="size-4" /> Previous
        </Link>
      ) : (
        <span />
      )}
      <span className="tabular text-sm text-muted-foreground">
        Page {page} of {pages.toLocaleString()}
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
