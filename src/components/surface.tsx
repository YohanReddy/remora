import { cn } from "@/lib/utils";

/** The page title block every top-level page opens with. */
export function PageHeader({ title, intro, meta, children, className }: { title: React.ReactNode; intro?: React.ReactNode; meta?: React.ReactNode; children?: React.ReactNode; className?: string }) {
  return (
    <header className={cn("mb-8", className)}>
      {meta && <p className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-xs text-muted-foreground">{meta}</p>}
      <h1 className="text-[1.9rem] leading-tight font-semibold tracking-[-0.03em] md:text-[2.25rem]">{title}</h1>
      {intro && <div className="mt-2 max-w-2xl text-[15px] leading-relaxed text-muted-foreground">{intro}</div>}
      {children}
    </header>
  );
}

/** "● Live · 4,005 open · last sweep 40m ago" style status line items. */
export function LiveMeta({ items }: { items: (string | false | null | undefined)[] }) {
  const shown = items.filter(Boolean) as string[];
  return (
    <>
      <span className="live-dot" aria-hidden />
      {shown.map((s, i) => (
        <span key={s} className="contents">
          {i > 0 && <span aria-hidden>·</span>}
          <span className={i === 0 ? "text-foreground" : undefined}>{s}</span>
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

/** A white card with a hairline ring; children are rows separated by dividers. */
export function ListCard({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("divide-y overflow-hidden rounded-xl surface", className)}>{children}</div>;
}

/** A plain card surface with the same ring as ListCard. */
export function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("rounded-xl bg-card p-5 shadow-[0_0_0_1px_var(--border),0_1px_2px_rgb(0_0_0/0.04)]", className)}>{children}</div>;
}

/** Tinted inset panel, used for quiet callouts (Premium, empty states). */
export function Inset({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("rounded-2xl bg-subtle p-6 shadow-[inset_0_0_0_1px_var(--border)]", className)}>{children}</div>;
}

export function EmptyState({ children }: { children: React.ReactNode }) {
  return <Inset className="px-6 py-12 text-center text-sm text-muted-foreground">{children}</Inset>;
}
