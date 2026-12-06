"use client";
import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { COUNTRIES } from "@/lib/geo";
import { Button } from "./ui/button";

export function HeroSearch() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [country, setCountry] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const sp = new URLSearchParams();
        if (q.trim()) sp.set("q", q.trim());
        if (country) sp.set("country", country);
        router.push(`/jobs?${sp.toString()}`);
      }}
      className="flex flex-col gap-2 rounded-2xl border bg-background p-2 shadow-sm sm:flex-row sm:items-center"
    >
      <div className="relative flex-1">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Job title, skill or company" aria-label="Search jobs" className="h-11 w-full rounded-xl bg-transparent pr-3 pl-9 text-[15px] outline-none" />
      </div>
      <div className="hidden h-6 w-px bg-border sm:block" />
      <select value={country} onChange={(e) => setCountry(e.target.value)} aria-label="Where can you work from" className="h-11 rounded-xl bg-transparent px-3 text-sm text-muted-foreground outline-none sm:w-48">
        <option value="">Anywhere</option>
        {[...COUNTRIES]
          .sort((a, b) => a.name.localeCompare(b.name))
          .map((c) => (
            <option key={c.code} value={c.code}>
              I&apos;m in {c.name}
            </option>
          ))}
      </select>
      <Button type="submit" size="lg" className="h-11 rounded-xl px-6">
        Search
      </Button>
    </form>
  );
}
