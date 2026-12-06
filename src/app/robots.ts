import type { MetadataRoute } from "next";
import { absUrl } from "@/lib/site";
import { SITEMAP_IDS } from "./sitemap";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/account", "/admin", "/login"] }],
    sitemap: SITEMAP_IDS.map((id) => absUrl(`/sitemap/${id}.xml`)),
  };
}
