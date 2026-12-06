"use client";
import { Search } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import type { CompanyQuery } from "@/lib/companies";
import { COUNTRIES } from "@/lib/geo";
import { STAGES, STARTUP_INDUSTRIES, TEAM_SIZES } from "@/lib/taxonomy";
import { cn } from "@/lib/utils";
import { Input } from "./ui/input";

export function StartupFilters({ query, fixed = [] }: { query: CompanyQuery; fixed?: (keyof CompanyQuery)[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [pending, start] = useTransition();
  const [q, setQ] = useState(query.q ?? "");
  const set = (patch: Record<string, string | undefined>) => {
    const next = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    next.delete("page");
    start(() => router.push(`${pathname}?${next.toString()}`, { scroll: false }));
  };
  const sel = "h-9 rounded-lg bg-card px-2.5 text-sm shadow-[0_0_0_1px_var(--border)] outline-none";
  return (
    <div className={cn("flex flex-col gap-2 md:flex-row md:flex-wrap md:items-center", pending && "opacity-70")}>
      <form
        className="relative min-w-56 flex-1"
        onSubmit={(e) => {
          e.preventDefault();
          set({ q: q.trim() || undefined });
        }}
      >
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search startups by name or what they do…" className="h-9 bg-card pl-9" aria-label="Search startups" />
      </form>
      {!fixed.includes("industry") && (
        <select aria-label="Industry" className={sel} value={query.industry ?? ""} onChange={(e) => set({ industry: e.target.value })}>
          <option value="">All industries</option>
          {STARTUP_INDUSTRIES.map((i) => (
            <option key={i.slug} value={i.slug}>{i.name}</option>
          ))}
        </select>
      )}
      {!fixed.includes("country") && (
        <select aria-label="Country" className={sel} value={query.country ?? ""} onChange={(e) => set({ country: e.target.value })}>
          <option value="">All countries</option>
          {[...COUNTRIES].sort((a, b) => a.name.localeCompare(b.name)).map((c) => (
            <option key={c.code} value={c.code}>{c.name}</option>
          ))}
        </select>
      )}
      <select aria-label="Team size" className={sel} value={query.size ?? ""} onChange={(e) => set({ size: e.target.value })}>
        <option value="">Any size</option>
        {TEAM_SIZES.map((s) => (
          <option key={s.slug} value={s.slug}>{s.name} people</option>
        ))}
      </select>
      <select aria-label="Stage" className={sel} value={query.stage ?? ""} onChange={(e) => set({ stage: e.target.value })}>
        <option value="">Any stage</option>
        {STAGES.map((s) => (
          <option key={s} value={s}>{s}</option>
        ))}
      </select>
      <label className="flex h-9 items-center gap-2 rounded-lg bg-card px-3 text-sm shadow-[0_0_0_1px_var(--border)]">
        <input type="checkbox" className="accent-foreground" checked={!!query.hiring} onChange={(e) => set({ hiring: e.target.checked ? "1" : undefined })} />
        Hiring remotely
      </label>
      <select aria-label="Sort" className={sel} value={query.sort ?? ""} onChange={(e) => set({ sort: e.target.value })}>
        <option value="">Most open roles</option>
        <option value="recent">Recently added</option>
        <option value="name">Name</option>
      </select>
    </div>
  );
}
