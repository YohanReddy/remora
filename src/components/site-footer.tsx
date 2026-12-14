import Link from "next/link";
import { ArrowUp } from "lucide-react";
import { LEGAL_NAME, SAME_AS, SOCIALS } from "@/lib/site";
import { CATEGORIES } from "@/lib/taxonomy";
import { HalftoneWordmark } from "./halftone";

const COLS = [
  { title: "Product", links: [["/jobs", "Remote jobs"], ["/startups", "Startups"], ["/map", "Startup map"], ["/resume-checker", "Resume checker"], ["/resume-worth", "Resume worth"], ["/pricing", "Pricing"]] },
  { title: "Popular", links: CATEGORIES.slice(0, 5).map((c) => [`/jobs/remote-${c.slug}`, c.name]) },
  { title: "Countries", links: [["/jobs/country/united-states", "United States"], ["/jobs/country/india", "India"], ["/jobs/country/germany", "Germany"], ["/jobs/country/united-kingdom", "United Kingdom"], ["/jobs/country/canada", "Canada"]] },
];

// For AI assistants and crawlers: the machine-readable ways in, shown as paths.
const ENDPOINTS = [
  ["/mcp", "/mcp"],
  ["/docs", "/docs"],
  ["/llms.txt", "/llms.txt"],
  ["/sitemap.xml", "/sitemap.xml"],
  ["/api/health", "/api/health"],
];

const LEGAL = [["/about", "About"], ["/contact", "Contact"], ["/corrections", "Corrections"], ["/privacy", "Privacy"], ["/terms", "Terms"], ...SAME_AS.filter((u) => u.includes("github.com")).slice(0, 1).map((u) => [u, "GitHub"])];

export function SiteFooter() {
  return (
    <footer data-site-footer className="mt-20 overflow-hidden border-t">
      <div className="mx-auto grid max-w-6xl gap-x-8 gap-y-10 px-4 pt-14 pb-10 grid-cols-2 sm:grid-cols-3 md:grid-cols-[1.4fr_repeat(4,1fr)]">
        <p className="col-span-2 max-w-[16rem] font-serif sm:col-span-3 md:col-span-1 text-[1.65rem] leading-[1.05] tracking-[-0.01em]">Remote jobs, read straight from the source.</p>
        {COLS.map((c) => (
          <nav key={c.title} aria-label={c.title}>
            <div className="print-label mb-4 text-muted-foreground">{c.title}</div>
            <ul className="space-y-2.5">
              {c.links.map(([href, label]) => (
                <li key={href}>
                  <Link href={href} className="text-sm text-foreground/80 transition-colors hover:text-tint-ink">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
        <nav aria-label="For AI agents">
          <div className="print-label mb-4 text-muted-foreground">For agents</div>
          <ul className="space-y-2.5">
            {ENDPOINTS.map(([href, label]) => (
              <li key={href}>
                <a href={href} className="font-mono text-[13px] text-foreground/80 transition-colors hover:text-tint-ink">
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-5 gap-y-2 border-t px-4 py-5 text-[13px] text-muted-foreground">
        <span>© {new Date().getFullYear()} Remora by {LEGAL_NAME}</span>
        {LEGAL.map(([href, label]) => (
          <Link key={href} href={href} className="transition-colors hover:text-foreground">
            {label}
          </Link>
        ))}
        {SOCIALS.map((s) => (
          <a key={s.href} href={s.href} target="_blank" rel="me noopener" className="transition-colors hover:text-foreground">
            {s.label}
          </a>
        ))}
        <span className="inline-flex items-center gap-2">
          <span className="live-dot" aria-hidden />
          Every listing links to the original posting
        </span>
        <a href="#" className="ml-auto inline-flex items-center gap-1 transition-colors hover:text-foreground">
          Back to top <ArrowUp className="size-3.5" />
        </a>
      </div>

      {/* The wordmark, printed as a halftone and sunk below the page edge. The letters fill the
          lower ~74% of the 4.6:1 canvas; cropping the box to 6.7:1 shows ~58% of their height. */}
      <div className="mx-auto aspect-[6.7/1] max-w-[1440px] overflow-hidden px-2 sm:px-3">
        <HalftoneWordmark word="remora" className="footer-mark block aspect-[4.6/1] w-full font-sans opacity-55" />
      </div>
    </footer>
  );
}
