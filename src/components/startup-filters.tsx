"use client";
import { Search } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import type { CompanyQuery } from "@/lib/companies";
import { COUNTRIES } from "@/lib/geo";
import { STAGES, STARTUP_INDUSTRIES, TEAM_SIZES } from "@/lib/taxonomy";
import { cn } from "@/lib/utils";
import { OptionSelect } from "./option-select";
import { Checkbox } from "./ui/checkbox";
import { Input } from "./ui/input";
import { Label } from "./ui/label";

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
  const sel = "h-9 bg-card data-[size=default]:h-9";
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
        <OptionSelect aria-label="Industry" className={sel} anyLabel="All industries" value={query.industry} onValueChange={(v) => set({ industry: v })} options={STARTUP_INDUSTRIES.map((i) => ({ value: i.slug, label: i.name }))} />
      )}
      {!fixed.includes("country") && (
        <OptionSelect aria-label="Country" className={sel} anyLabel="All countries" value={query.country} onValueChange={(v) => set({ country: v })} options={[...COUNTRIES].sort((a, b) => a.name.localeCompare(b.name)).map((c) => ({ value: c.code, label: c.name }))} />
      )}
      <OptionSelect aria-label="Team size" className={sel} anyLabel="Any size" value={query.size} onValueChange={(v) => set({ size: v })} options={TEAM_SIZES.map((s) => ({ value: s.slug, label: `${s.name} people` }))} />
      <OptionSelect aria-label="Stage" className={sel} anyLabel="Any stage" value={query.stage} onValueChange={(v) => set({ stage: v })} options={STAGES.map((s) => ({ value: s, label: s }))} />
      <Label className="h-9 rounded-lg border border-input bg-card px-3 font-normal">
        <Checkbox checked={!!query.hiring} onCheckedChange={(c) => set({ hiring: c === true ? "1" : undefined })} />
        Hiring remotely
      </Label>
      <Label className="h-9 rounded-lg border border-input bg-card px-3 font-normal">
        <Checkbox checked={!!query.all} onCheckedChange={(c) => set({ all: c === true ? "1" : undefined })} />
        Include large employers
      </Label>
      <OptionSelect aria-label="Sort" className={sel} anyLabel="Most open roles" value={query.sort} onValueChange={(v) => set({ sort: v })} options={[{ value: "recent", label: "Recently added" }, { value: "name", label: "Name" }]} />
    </div>
  );
}
