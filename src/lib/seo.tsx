import type { Metadata } from "next";
import { SITE_NAME } from "./site";
import { MIN_INDEXABLE } from "./taxonomy";

/** Open Graph fields every page shares. A page's `openGraph` replaces its parent's wholesale, so spread this in. */
export const OG_BASE = { siteName: SITE_NAME, locale: "en_US", type: "website" } as const;

/** Canonical URL plus a matching og:url, keeping the shared OG fields. Use on every indexable page. */
export function pageMeta(path: string, type: "website" | "article" | "profile" = "website"): Pick<Metadata, "alternates" | "openGraph"> {
  return { alternates: { canonical: path }, openGraph: { ...OG_BASE, type, url: path } };
}

/** Thin pages (fewer than MIN_INDEXABLE live records) render for users but are not indexed. */
export function indexable(count: number): Metadata["robots"] {
  return count >= MIN_INDEXABLE ? undefined : { index: false, follow: true };
}

export function breadcrumbLd(items: { name: string; url: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: it.url })),
  };
}

export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
