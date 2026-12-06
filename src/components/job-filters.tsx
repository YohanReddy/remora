"use client";
import { Lock, Search, SlidersHorizontal, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import type { JobQuery } from "@/db/schema";
import { COUNTRIES } from "@/lib/geo";
import { CATEGORIES, EMPLOYMENT_TYPES, LEVELS, SKILL_LABELS } from "@/lib/taxonomy";
import { cn } from "@/lib/utils";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "./ui/sheet";

function useSetParam() {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [pending, start] = useTransition();
  const set = (patch: Record<string, string | undefined>) => {
    const next = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v === undefined || v === "") next.delete(k);
      else next.set(k, v);
    }
    next.delete("page");
    start(() => router.push(`${pathname}?${next.toString()}`, { scroll: false }));
  };
  return { set, sp, pending };
}

export function SearchBar({ defaultValue, placeholder = "Search title, skill or company…" }: { defaultValue?: string; placeholder?: string }) {
  const { set, pending } = useSetParam();
  const [v, setV] = useState(defaultValue ?? "");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        set({ q: v.trim() || undefined, sort: undefined });
      }}
      className="relative flex-1"
    >
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input value={v} onChange={(e) => setV(e.target.value)} placeholder={placeholder} className={cn("h-10 rounded-lg bg-card pl-9 text-[15px] md:text-[15px]", pending && "opacity-70")} aria-label="Search jobs" />
    </form>
  );
}

function Select({ label, value, onChange, options, locked }: { label: string; value?: string; onChange: (v?: string) => void; options: { value: string; label: string }[]; locked?: boolean }) {
  return (
    <label className="block space-y-1.5">
      <span className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
        {label} {locked && <Lock className="size-3 text-tint-ink" />}
      </span>
      <select
        disabled={locked}
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value || undefined)}
        className="h-9 w-full rounded-lg bg-card px-2.5 text-sm shadow-[0_0_0_1px_var(--border)] outline-none transition-shadow focus-visible:shadow-[0_0_0_1px_var(--ring),0_0_0_4px_var(--tint-halo)] disabled:cursor-not-allowed disabled:opacity-50"
      >
        <option value="">Any</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Remember an explicit "I can work from" pick so it beats IP geolocation on later visits. */
function rememberCountry(code?: string) {
  document.cookie = code ? `remora-country=${code}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax` : "remora-country=; path=/; max-age=0";
}

function FilterFields({ query, advanced, here }: { query: JobQuery; advanced: boolean; here?: string }) {
  const { set } = useSetParam();
  // The visitor's own country (from their location or last pick) goes first in the list.
  const countries = [...COUNTRIES].sort((a, b) => Number(b.code === here) - Number(a.code === here) || a.name.localeCompare(b.name));
  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <span className="text-xs font-medium text-muted-foreground">Work type</span>
        <div className="grid grid-cols-3 gap-0.5 rounded-lg bg-muted p-0.5 text-[13px]">
          {[
            ["", "Remote"],
            ["hybrid", "Hybrid"],
            ["any", "Both"],
          ].map(([v, l]) => (
            <button key={v} onClick={() => set({ remote: v || undefined })} className={cn("rounded-md py-1.5 transition-[background-color,color,box-shadow] duration-150", (query.remote ?? "") === v ? "bg-card font-medium text-foreground shadow-[0_0_0_1px_var(--border),0_1px_2px_rgb(0_0_0/0.06)]" : "text-muted-foreground hover:text-foreground")}>
              {l}
            </button>
          ))}
        </div>
      </div>
      <Select label="Category" value={query.category} onChange={(v) => set({ category: v })} options={CATEGORIES.map((c) => ({ value: c.slug, label: c.name }))} />
      <Select
        label="I can work from"
        value={query.country}
        onChange={(v) => {
          rememberCountry(v);
          set({ country: v });
        }}
        options={countries.map((c) => ({ value: c.code, label: c.code === here ? `${c.name} (you)` : c.name }))}
      />
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={!!query.worldwide} onChange={(e) => set({ worldwide: e.target.checked ? "1" : undefined })} className="size-4 rounded accent-foreground" />
        Worldwide only
      </label>
      <Select label="Experience" value={query.level} onChange={(v) => set({ level: v })} options={LEVELS.map((l) => ({ value: l.slug, label: l.name }))} />
      <Select label="Employment type" value={query.type} onChange={(v) => set({ type: v })} options={EMPLOYMENT_TYPES.map((l) => ({ value: l.slug, label: l.name }))} />
      <Select
        label="Posted"
        value={query.posted}
        onChange={(v) => set({ posted: v })}
        options={[
          { value: "24h", label: "Last 24 hours" },
          { value: "7d", label: "Last 7 days" },
          { value: "30d", label: "Last 30 days" },
        ]}
      />
      <div className="space-y-4 border-t pt-5">
        <div className="flex items-center justify-between text-xs font-semibold">
          Advanced
          {!advanced && (
            <Link href="/pricing" className="font-medium text-muted-foreground underline decoration-border underline-offset-4 hover:text-foreground">
              Unlock
            </Link>
          )}
        </div>
        <Select
          locked={!advanced}
          label="Minimum salary (USD/yr)"
          value={query.minSalary ? String(query.minSalary) : undefined}
          onChange={(v) => set({ minSalary: v })}
          options={[50, 75, 100, 125, 150, 200, 250].map((k) => ({ value: String(k * 1000), label: `$${k}k+` }))}
        />
        <Select
          locked={!advanced}
          label="Technology"
          value={query.skill}
          onChange={(v) => set({ skill: v })}
          options={Object.entries(SKILL_LABELS)
            .sort((a, b) => a[1].localeCompare(b[1]))
            .map(([value, label]) => ({ value, label }))}
        />
        <label className="block space-y-1.5">
          <span className="flex items-center gap-1 text-xs font-medium text-muted-foreground">Department {!advanced && <Lock className="size-3 text-tint-ink" />}</span>
          <Input
            disabled={!advanced}
            defaultValue={query.department}
            placeholder="e.g. Platform"
            className="h-9"
            onKeyDown={(e) => {
              if (e.key === "Enter") set({ department: (e.target as HTMLInputElement).value || undefined });
            }}
          />
        </label>
      </div>
    </div>
  );
}

export function JobFilters({ query, advanced, here }: { query: JobQuery; advanced: boolean; here?: string }) {
  return (
    <aside className="hidden w-56 shrink-0 lg:block">
      <div className="sticky top-24">
        <FilterFields query={query} advanced={advanced} here={here} />
      </div>
    </aside>
  );
}

export function MobileFilters({ query, advanced, here }: { query: JobQuery; advanced: boolean; here?: string }) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" className="h-10 lg:hidden">
          <SlidersHorizontal /> Filters
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-80 overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Filters</SheetTitle>
        </SheetHeader>
        <div className="px-4 pb-6">
          <FilterFields query={query} advanced={advanced} here={here} />
        </div>
      </SheetContent>
    </Sheet>
  );
}

export function SortSelect({ value, hasQuery, advanced }: { value?: string; hasQuery: boolean; advanced: boolean }) {
  const { set } = useSetParam();
  return (
    <select
      aria-label="Sort"
      value={value ?? (hasQuery ? "relevance" : "newest")}
      onChange={(e) => set({ sort: e.target.value })}
      className="h-8 rounded-lg bg-card px-2 text-sm shadow-[0_0_0_1px_var(--border)] outline-none"
    >
      {hasQuery && <option value="relevance">Most relevant</option>}
      <option value="newest">Newest</option>
      <option value="salary" disabled={!advanced}>
        Highest salary {advanced ? "" : "(Premium)"}
      </option>
    </select>
  );
}

export function ActiveFilters({ chips }: { chips: { key: string; label: string }[] }) {
  const { set } = useSetParam();
  if (!chips.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {chips.map((c) => (
        <button key={c.key} onClick={() => set({ [c.key]: undefined })} className="inline-flex h-7 items-center gap-1 rounded-full bg-card pr-2 pl-3 text-xs shadow-[0_0_0_1px_var(--border)] transition-[background-color,scale] duration-150 hover:bg-subtle active:scale-[0.96]" aria-label={`Remove filter ${c.label}`}>
          {c.label} <X className="size-3" />
        </button>
      ))}
    </div>
  );
}
