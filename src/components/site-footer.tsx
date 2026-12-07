import Link from "next/link";
import { SAME_AS } from "@/lib/site";
import { CATEGORIES } from "@/lib/taxonomy";
import { Wordmark } from "./site-header";

const COLS = [
  { title: "Product", links: [["/jobs", "Remote jobs"], ["/startups", "Startups"], ["/map", "Startup map"], ["/resume-checker", "Resume checker"], ["/pricing", "Pricing"], ["/mcp", "Use with AI (MCP)"], ["/docs", "API docs"]] },
  { title: "Popular", links: CATEGORIES.slice(0, 6).map((c) => [`/jobs/remote-${c.slug}`, `Remote ${c.name}`]) },
  { title: "Countries", links: [["/jobs/country/united-states", "Remote jobs in the US"], ["/jobs/country/india", "Remote jobs in India"], ["/jobs/country/germany", "Remote jobs in Germany"], ["/jobs/country/united-kingdom", "Remote jobs in the UK"], ["/jobs/country/canada", "Remote jobs in Canada"], ["/startups/country/india", "Startups in India"]] },
  { title: "Company", links: [["/about", "About & data sources"], ["/contact", "Contact"], ["/corrections", "Corrections & removal"], ["/privacy", "Privacy"], ["/terms", "Terms"], ...SAME_AS.filter((u) => u.includes("github.com")).slice(0, 1).map((u) => [u, "GitHub"])] },
];

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:grid-cols-2 md:grid-cols-5">
        <div className="space-y-3">
          <Wordmark />
          <p className="text-sm text-muted-foreground">Remote jobs and startups, read directly from company career pages.</p>
        </div>
        {COLS.map((c) => (
          <div key={c.title}>
            <div className="mb-3 text-sm font-semibold">{c.title}</div>
            <ul className="space-y-2">
              {c.links.map(([href, label]) => (
                <li key={href}>
                  <Link href={href} className="text-sm text-muted-foreground transition-colors hover:text-foreground">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="mx-auto max-w-6xl px-4 pb-8 text-xs text-muted-foreground">© {new Date().getFullYear()} Remora. Job data is sourced from public company job boards and links to the original posting.</div>
    </footer>
  );
}
