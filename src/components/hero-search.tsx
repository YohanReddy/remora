"use client";
import { ArrowRight, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { COUNTRIES } from "@/lib/geo";
import { OptionSelect } from "./option-select";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Kbd } from "./ui/kbd";
import { Separator } from "./ui/separator";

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
      className="flex flex-col gap-1 rounded-xl bg-card p-1 shadow-[0_0_0_1px_var(--border),0_1px_2px_rgb(0_0_0/0.04),0_6px_16px_-8px_rgb(0_0_0/0.08)] transition-shadow duration-200 focus-within:shadow-[0_0_0_1px_var(--ring),0_0_0_4px_var(--tint-halo),0_6px_16px_-8px_rgb(0_0_0/0.08)] @xl:flex-row @xl:items-center"
    >
      <div className="relative flex flex-1 items-center">
        <Search className="pointer-events-none absolute left-3 size-4 text-muted-foreground" />
        <Input
          ref={inputRef}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Role, skill or company"
          aria-label="Search jobs"
          className="peer h-11 rounded-lg border-0 bg-transparent pr-10 pl-9 text-[15px] shadow-none placeholder:text-muted-foreground/80 focus-visible:ring-0 md:text-[15px] dark:bg-transparent"
        />
        <Kbd className="pointer-events-none absolute right-2.5 hidden transition-opacity peer-focus:opacity-0 sm:inline-flex">/</Kbd>
      </div>
      <div className="flex items-center gap-1 border-t pt-1 @xl:border-t-0 @xl:pt-0">
      <Separator orientation="vertical" className="hidden h-5 @xl:block" />
      <OptionSelect
        value={country}
        onValueChange={(v) => setCountry(v ?? "")}
        anyLabel="From anywhere"
        options={SORTED_COUNTRIES.map((c) => ({ value: c.code, label: `From ${c.name}` }))}
        aria-label="Where can you work from"
        className="min-w-0 flex-1 border-0 bg-transparent text-muted-foreground shadow-none hover:text-foreground focus-visible:ring-0 data-[size=default]:h-11 @xl:w-36 @xl:flex-none dark:bg-transparent dark:hover:bg-transparent"
      />
      <Button type="submit" size="lg" className="h-11 px-5">
        Search <ArrowRight data-icon="inline-end" />
      </Button>
      </div>
    </form>
  );
}
