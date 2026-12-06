import { PageHeader } from "./surface";

export function ProsePage({ title, intro, updated, meta, children }: { title: string; intro?: string; updated?: string; meta?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 md:py-16">
      <PageHeader title={title} intro={intro} meta={meta ?? (updated ? <span>Last updated {updated}</span> : undefined)} className="mb-10 border-b pb-8" />
      <div className="space-y-4 text-[15px] leading-7 text-foreground/90 [&_a]:font-medium [&_a]:text-foreground [&_a]:underline [&_a]:decoration-border [&_a]:underline-offset-4 [&_a:hover]:decoration-foreground [&_b]:font-semibold [&_b]:text-foreground [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_code]:font-mono [&_code]:text-[13px] [&_h2]:mt-12 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:tracking-[-0.02em] [&_h2]:text-foreground [&_li]:ml-5 [&_li]:list-disc [&_li]:pl-1 [&_li]:marker:text-muted-foreground [&_ul]:space-y-2 [&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:bg-subtle [&_pre]:p-4 [&_pre]:font-mono [&_pre]:text-[13px] [&_pre]:shadow-[inset_0_0_0_1px_var(--border)]">{children}</div>
    </div>
  );
}
