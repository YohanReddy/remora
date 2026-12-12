"use client";
import { Lock, Search, SlidersHorizontal, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useId, useState, useTransition } from "react";
import type { JobQuery } from "@/db/schema";
import { COUNTRIES } from "@/lib/geo";
import { CATEGORIES, EMPLOYMENT_TYPES, LEVELS, SKILL_LABELS } from "@/lib/taxonomy";
import { cn } from "@/lib/utils";
import { type Option, OptionSelect } from "./option-select";
import { Button } from "./ui/button";
import { Checkbox } from "./ui/checkbox";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Separator } from "./ui/separator";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "./ui/sheet";
import { ToggleGroup, ToggleGroupItem } from "./ui/toggle-group";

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

function FilterSelect({ label, value, onChange, options, locked }: { label: string; value?: string; onChange: (v?: string) => void; options: Option[]; locked?: boolean }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} className="gap-1 text-xs text-muted-foreground">
        {label} {locked && <Lock className="size-3 text-tint-ink" />}
      </Label>
      <OptionSelect id={id} disabled={locked} anyLabel="Any" value={value} onValueChange={onChange} options={options} className="w-full bg-card data-[size=default]:h-9" />
    </div>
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
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <span className="text-xs font-medium text-muted-foreground">Work type</span>
        <ToggleGroup type="single" variant="outline" className="w-full" value={query.remote ?? "remote"} onValueChange={(v) => v && set({ remote: v === "remote" ? undefined : v })} aria-label="Work type">
          <ToggleGroupItem value="remote" className="flex-1">Remote</ToggleGroupItem>
          <ToggleGroupItem value="hybrid" className="flex-1">Hybrid</ToggleGroupItem>
          <ToggleGroupItem value="any" className="flex-1">Both</ToggleGroupItem>
        </ToggleGroup>
      </div>
      <FilterSelect label="Category" value={query.category} onChange={(v) => set({ category: v })} options={CATEGORIES.map((c) => ({ value: c.slug, label: c.name }))} />
      <FilterSelect
        label="I can work from"
        value={query.country}
        onChange={(v) => {
          rememberCountry(v);
          set({ country: v });
        }}
        options={countries.map((c) => ({ value: c.code, label: c.code === here ? `${c.name} (you)` : c.name }))}
      />
      <Label className="font-normal">
        <Checkbox checked={!!query.worldwide} onCheckedChange={(c) => set({ worldwide: c === true ? "1" : undefined })} />
        Worldwide only
      </Label>
      <FilterSelect label="Experience" value={query.level} onChange={(v) => set({ level: v })} options={LEVELS.map((l) => ({ value: l.slug, label: l.name }))} />
      <FilterSelect label="Employment type" value={query.type} onChange={(v) => set({ type: v })} options={EMPLOYMENT_TYPES.map((l) => ({ value: l.slug, label: l.name }))} />
      <FilterSelect
        label="Posted"
        value={query.posted}
        onChange={(v) => set({ posted: v })}
        options={[
          { value: "24h", label: "Last 24 hours" },
          { value: "7d", label: "Last 7 days" },
          { value: "30d", label: "Last 30 days" },
        ]}
      />
      <Separator className="mt-1" />
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between text-xs font-semibold">
          Advanced
          {!advanced && (
            <Link href="/pricing" className="font-medium text-muted-foreground underline decoration-border underline-offset-4 hover:text-foreground">
              Unlock
            </Link>
          )}
        </div>
        <FilterSelect
          locked={!advanced}
          label="Minimum salary (USD/yr)"
          value={query.minSalary ? String(query.minSalary) : undefined}
          onChange={(v) => set({ minSalary: v })}
          options={[50, 75, 100, 125, 150, 200, 250].map((k) => ({ value: String(k * 1000), label: `$${k}k+` }))}
        />
        <FilterSelect
          locked={!advanced}
          label="Technology"
          value={query.skill}
          onChange={(v) => set({ skill: v })}
          options={Object.entries(SKILL_LABELS)
            .sort((a, b) => a[1].localeCompare(b[1]))
            .map(([value, label]) => ({ value, label }))}
        />
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="filter-department" className="gap-1 text-xs text-muted-foreground">Department {!advanced && <Lock className="size-3 text-tint-ink" />}</Label>
          <Input
            id="filter-department"
            disabled={!advanced}
            defaultValue={query.department}
            placeholder="e.g. Platform"
            className="h-9"
            onKeyDown={(e) => {
              if (e.key === "Enter") set({ department: (e.target as HTMLInputElement).value || undefined });
            }}
          />
        </div>
      </div>
    </div>
  );
}

export function JobFilters({ query, advanced, here }: { query: JobQuery; advanced: boolean; here?: string }) {
  return (
    <aside className="hidden w-56 shrink-0 lg:block">
      <div className="sticky top-6">
        <FilterFields query={query} advanced={advanced} here={here} />
      </div>
    </aside>
  );
}

export function MobileFilters({ query, advanced, here }: { query: JobQuery; advanced: boolean; here?: string }) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" size="sm" className="lg:hidden">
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
    <OptionSelect
      aria-label="Sort"
      size="sm"
      className="bg-card"
      value={value ?? (hasQuery ? "relevance" : "newest")}
      onValueChange={(v) => set({ sort: v })}
      options={[
        ...(hasQuery ? [{ value: "relevance", label: "Most relevant" }] : []),
        { value: "newest", label: "Newest" },
        { value: "salary", label: advanced ? "Highest salary" : "Highest salary (Premium)", disabled: !advanced },
      ]}
    />
  );
}

export function ActiveFilters({ chips }: { chips: { key: string; label: string }[] }) {
  const { set } = useSetParam();
  if (!chips.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {chips.map((c) => (
        <Button key={c.key} variant="outline" size="sm" onClick={() => set({ [c.key]: undefined })} className="rounded-full bg-card" aria-label={`Remove filter ${c.label}`}>
          {c.label} <X data-icon="inline-end" />
        </Button>
      ))}
    </div>
  );
}
