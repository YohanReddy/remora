import { NextResponse, type NextRequest } from "next/server";
import { addVary, isMcpRequest, MD_PATH_HEADER, prefersMarkdown, routeKind } from "@/lib/agent";
import { agentLinkHeader } from "@/lib/discovery";
import { CDN_KEY_PARAM } from "@/lib/cdn";
import { COUNTRY_COOKIE } from "@/lib/visitor";

/**
 * Agent-facing routing, before pages render:
 * - `/mcp` speaks MCP Streamable HTTP to MCP clients (rewritten to /api/mcp) and stays a docs page for browsers.
 * - `Accept: text/markdown` gets a Markdown rendition (or a Markdown 404) from /api/md.
 * Every page response carries `Vary: Accept`, since its body depends on it.
 */
export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const accept = req.headers.get("accept");

  if (pathname === "/mcp" && isMcpRequest(req.method, accept)) {
    return NextResponse.rewrite(new URL("/api/mcp", req.url));
  }

  let res: NextResponse;
  if ((req.method === "GET" || req.method === "HEAD") && prefersMarkdown(accept) && routeKind(pathname) !== "html") {
    const target = new URL("/api/md", req.url);
    target.searchParams.set("path", pathname);
    // The handler sees the original URL on a rewrite, so pass the page path as a header too.
    const headers = new Headers(req.headers);
    headers.set(MD_PATH_HEADER, pathname);
    res = NextResponse.rewrite(target, { request: { headers } });
  } else if ((req.method === "GET" || req.method === "HEAD") && isCdnCacheable(pathname) && !hasSession(req)) {
    // Signed-out visitors and crawlers get a copy from Vercel's CDN, so a page renders at most once an hour per
    // country instead of on every request. The rewrite (to the same page) puts the visitor's country in the cache
    // key, since pages answer "can I work from here?". Signed-in requests never get here: they always render fresh.
    const url = req.nextUrl.clone();
    url.searchParams.set(CDN_KEY_PARAM, visitorCountry(req));
    res = NextResponse.rewrite(url);
    res.headers.set("Vercel-CDN-Cache-Control", "max-age=3600, stale-while-revalidate=86400");
  } else {
    res = NextResponse.next();
  }
  // RFC 8288: point agents at the API catalog, docs, MCP server card and AI catalog.
  if (pathname === "/" && !prefersMarkdown(accept)) res.headers.append("Link", agentLinkHeader());
  res.headers.set("Vary", addVary(res.headers.get("Vary"), "Accept"));
  return res;
}

/** Public pages that look the same for every signed-out visitor from one country. */
const CDN_CACHEABLE = /^\/(?:$|about$|job\/|jobs(?:$|\/)|startups(?:$|\/))/;
function isCdnCacheable(pathname: string) {
  return CDN_CACHEABLE.test(pathname);
}

/** Better Auth's session cookie ("better-auth.session_token", "__Secure-" prefixed over HTTPS). */
function hasSession(req: NextRequest) {
  return req.cookies.getAll().some((c) => c.name.endsWith("session_token") && c.value);
}

/** Same precedence as visitorGeo(): the visitor's own pick, then Vercel's IP country. */
function visitorCountry(req: NextRequest) {
  const v = req.cookies.get(COUNTRY_COOKIE)?.value || req.headers.get("x-vercel-ip-country") || "xx";
  return /^[a-z]{2}$/i.test(v) ? v.toLowerCase() : "xx";
}

export const config = {
  // Pages only: skip API routes, Next internals and any path with a file extension (llms.txt, robots.txt, images).
  matcher: ["/((?!api/|_next/|.*\\.[\\w]+$).*)"],
};
