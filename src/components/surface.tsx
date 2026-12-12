import { cn } from "@/lib/utils";
import { Card } from "./ui/card";
import { Empty, EmptyDescription, EmptyHeader } from "./ui/empty";

/** "● Live · 4,005 open · last sweep 40m ago" style status line items. */
export function LiveMeta({ items }: { items: (string | false | null | undefined)[] }) {
  const shown = items.filter(Boolean) as string[];
  return (
    <>
      <span className="live-dot" aria-hidden />
      {shown.map((s, i) => (
        <span key={s} className="contents">
          {i > 0 && <span aria-hidden>·</span>}
          <span className={i === 0 ? "font-semibold" : undefined}>{s}</span>
        </span>
      ))}
    </>
  );
}

export function SectionHeading({ title, note, action, className }: { title: React.ReactNode; note?: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("mb-4 flex items-end justify-between gap-4", className)}>
      <div className="min-w-0">
        <h2 className="text-lg font-semibold tracking-[-0.02em]">{title}</h2>
        {note && <p className="mt-0.5 text-sm text-muted-foreground">{note}</p>}
      </div>
      {action && <div className="shrink-0 text-sm">{action}</div>}
    </div>
  );
}

/** A shadcn Card whose children are full-bleed rows separated by dividers. */
export function ListCard({ children, className }: { children: React.ReactNode; className?: string }) {
  return <Card className={cn("gap-0 divide-y rounded-2xl py-0", className)}>{children}</Card>;
}

/** "Nothing here" panel for empty lists and searches. */
export function EmptyState({ children }: { children: React.ReactNode }) {
  return (
    <Empty className="border py-12">
      <EmptyHeader className="max-w-md">
        <EmptyDescription>{children}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}
