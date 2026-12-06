import type { Metadata } from "next";
import { MIN_INDEXABLE } from "./taxonomy";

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
