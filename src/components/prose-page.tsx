export function ProsePage({ title, intro, updated, children }: { title: string; intro?: string; updated?: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
      {intro && <p className="mt-3 text-[15px] text-muted-foreground">{intro}</p>}
      {updated && <p className="mt-2 text-xs text-muted-foreground">Last updated {updated}</p>}
      <div className="prose-remora mt-8 space-y-4 text-[15px] leading-7 [&_a]:underline [&_code]:rounded [&_code]:bg-subtle [&_code]:px-1 [&_code]:text-[13px] [&_h2]:mt-10 [&_h2]:text-lg [&_h2]:font-semibold [&_li]:ml-5 [&_li]:list-disc [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:bg-subtle [&_pre]:p-3 [&_pre]:text-[13px]">{children}</div>
    </div>
  );
}
