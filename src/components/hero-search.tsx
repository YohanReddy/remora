"use client";
import { ArrowRight, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { COUNTRIES } from "@/lib/geo";

const SORTED_COUNTRIES = [...COUNTRIES].sort((a, b) => a.name.localeCompare(b.name));

export function HeroSearch() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState("");
  const [country, setCountry] = useState("");

  // "/" focuses the search, like most tools people already use daily.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const el = document.activeElement;
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement || (el as HTMLElement | null)?.isContentEditable) return;
      e.preventDefault();
      inputRef.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const sp = new URLSearchParams();
        if (q.trim()) sp.set("q", q.trim());
        if (country) sp.set("country", country);
        router.push(`/jobs?${sp.toString()}`);
      }}
      className="flex flex-col gap-1 rounded-xl bg-card p-1 shadow-[0_0_0_1px_var(--border),0_1px_2px_rgb(0_0_0/0.04),0_6px_16px_-8px_rgb(0_0_0/0.08)] transition-shadow duration-200 focus-within:shadow-[0_0_0_1px_oklch(0.2_0.006_260/0.5),0_0_0_4px_oklch(0.2_0.006_260/0.06),0_6px_16px_-8px_rgb(0_0_0/0.08)] @xl:flex-row @xl:items-center"
    >
      <div className="relative flex flex-1 items-center">
        <Search className="pointer-events-none absolute left-3 size-4 text-muted-foreground" />
        <input
          ref={inputRef}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Role, skill or company"
          aria-label="Search jobs"
          className="peer h-11 w-full rounded-lg bg-transparent pr-10 pl-9 text-[15px] outline-none placeholder:text-muted-foreground/80"
        />
        <kbd className="pointer-events-none absolute right-2.5 hidden h-5 min-w-5 place-items-center rounded border bg-subtle px-1 font-mono text-[11px] text-muted-foreground transition-opacity peer-focus:opacity-0 sm:grid">/</kbd>
      </div>
      <div className="flex items-center gap-1 border-t pt-1 @xl:border-t-0 @xl:pt-0">
      <div className="hidden h-5 w-px bg-border @xl:block" />
      <select
        value={country}
        onChange={(e) => setCountry(e.target.value)}
        aria-label="Where can you work from"
        className="h-11 rounded-lg bg-transparent px-3 text-sm text-muted-foreground min-w-0 flex-1 outline-none hover:text-foreground @xl:w-36 @xl:flex-none"
      >
        <option value="">From anywhere</option>
        {SORTED_COUNTRIES.map((c) => (
          <option key={c.code} value={c.code}>
            From {c.name}
          </option>
        ))}
      </select>
      <button
        type="submit"
        className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground transition-[transform,background-color] duration-150 hover:bg-primary/90 active:scale-[0.96]"
      >
        Search <ArrowRight className="size-4" />
      </button>
      </div>
    </form>
  );
}
