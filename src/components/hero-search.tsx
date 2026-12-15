"use client";
import { ArrowRight, Hash, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { COUNTRIES } from "@/lib/geo";
import { nf } from "@/lib/format";
import type { Suggestion } from "@/lib/suggest";
import { cn } from "@/lib/utils";
import { CompanyLogo } from "./company-logo";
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
  const [items, setItems] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const listId = useId();

  // Debounced typeahead; a newer keystroke aborts the older request.
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return; // the list is hidden below two characters
    const ctl = new AbortController();
    const timer = setTimeout(() => {
      fetch(`/api/suggest?q=${encodeURIComponent(term)}`, { signal: ctl.signal })
        .then((r) => (r.ok ? r.json() : { items: [] }))
        .then((d: { items: Suggestion[] }) => {
          setItems(d.items);
          setActive(-1);
        })
        .catch(() => {});
    }, 120);
    return () => {
      clearTimeout(timer);
      ctl.abort();
    };
  }, [q]);

  const go = (s: Suggestion) => {
    setOpen(false);
    if (s.type === "role") {
      setQ(s.q);
      const sp = new URLSearchParams({ q: s.q });
      if (country) sp.set("country", country);
      router.push(`/jobs?${sp.toString()}`);
    } else router.push(s.href);
  };

  const showList = open && items.length > 0 && q.trim().length >= 2;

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
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={(e) => {
            if (e.key === "Escape") return setOpen(false);
            if (!showList) return;
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              const d = e.key === "ArrowDown" ? 1 : -1;
              // Cycles through -1 (the typed text) and each suggestion.
              setActive((i) => ((i + 1 + d + items.length + 1) % (items.length + 1)) - 1);
            } else if (e.key === "Enter" && active >= 0 && items[active]) {
              e.preventDefault();
              go(items[active]);
            }
          }}
          placeholder="Role, skill or company"
          aria-label="Search jobs"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showList}
          aria-controls={listId}
          aria-activedescendant={showList && active >= 0 ? `${listId}-${active}` : undefined}
          autoComplete="off"
          className="peer h-11 rounded-lg border-0 bg-transparent pr-10 pl-9 text-[15px] shadow-none placeholder:text-muted-foreground/80 focus-visible:ring-0 md:text-[15px] dark:bg-transparent"
        />
        <Kbd className="pointer-events-none absolute right-3 hidden bg-transparent text-muted-foreground/70 shadow-[0_0_0_1px_var(--border)] transition-opacity peer-focus:opacity-0 sm:inline-flex">/</Kbd>
        {showList && (
          <ul
            id={listId}
            role="listbox"
            aria-label="Suggestions"
            className="absolute top-full right-0 left-0 z-50 mt-2 max-h-[min(24rem,60vh)] overflow-y-auto rounded-xl bg-popover p-1 text-popover-foreground shadow-[0_0_0_1px_var(--border),0_12px_32px_-12px_rgb(0_0_0/0.25)]"
          >
            {items.map((s, i) => (
              <li
                key={`${s.type}:${s.label}`}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                // mousedown, not click: fires before the input's blur closes the list.
                onMouseDown={(e) => {
                  e.preventDefault();
                  go(s);
                }}
                onMouseMove={() => setActive(i)}
                className={cn("flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 text-[14px]", i === active && "bg-subtle")}
              >
                {s.type === "company" ? (
                  <CompanyLogo name={s.label} src={s.logo} size={22} />
                ) : (
                  <span className="flex size-[22px] shrink-0 items-center justify-center text-muted-foreground">
                    {s.type === "topic" ? <Hash className="size-3.5" /> : <Search className="size-3.5" />}
                  </span>
                )}
                <span className="min-w-0 flex-1 truncate">{s.label}</span>
                <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                  {s.type === "topic" ? "field" : s.type === "company" ? `${nf(s.count)} open` : `${nf(s.count)}`}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="flex items-center gap-1 border-t pt-1 @xl:border-t-0 @xl:pt-0">
      <Separator orientation="vertical" className="mx-1 hidden h-6 data-vertical:self-center @xl:block" />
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
