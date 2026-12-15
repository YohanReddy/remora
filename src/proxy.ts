import { NextResponse, type NextRequest } from "next/server";
import { addVary, isMcpRequest, MD_PATH_HEADER, prefersMarkdown, routeKind } from "@/lib/agent";
import { agentLinkHeader } from "@/lib/discovery";
import { isBlockedClient } from "@/lib/bots";
import { CDN_KEY_PARAM, isCdnCacheable, SESSION_COOKIES } from "@/lib/cdn";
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

  // Bots and scripts never get a rendered page (they used up the plan's function CPU), except answer and search
  // bots and link previews, which bring people back. See src/lib/bots.ts.
  if (isBlockedClient(req.headers)) {
    return new NextResponse("Automated access is not allowed.\n", {
      status: 403,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
    });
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
    // Signed-out visitors and crawlers get a copy from Cloudflare's cache, so a page renders at most once an hour per
    // country instead of on every request. The rewrite (to the same page) puts the visitor's picked country in the
    // cache key, since pages answer "can I work from here?". Signed-in requests never get here: they always render fresh.
    const url = req.nextUrl.clone();
    url.searchParams.set(CDN_KEY_PARAM, visitorCountry(req));
    // The cache lifetime itself is set in next.config.ts: the cache doesn't see headers added here.
    res = NextResponse.rewrite(url);
  } else {
    res = NextResponse.next();
  }
  // RFC 8288: point agents at the API catalog, docs, MCP server card and AI catalog.
  if (pathname === "/" && !prefersMarkdown(accept)) res.headers.append("Link", agentLinkHeader());
  res.headers.set("Vary", addVary(res.headers.get("Vary"), "Accept"));
  return res;
}

/** Exactly the cookies next.config.ts checks, so a rewritten (country-keyed) request is the only kind that's cached. */
function hasSession(req: NextRequest) {
  return SESSION_COOKIES.some((name) => req.cookies.has(name));
}

/** Same as visitorGeo(): the visitor's own pick, if any. */
function visitorCountry(req: NextRequest) {
  const v = req.cookies.get(COUNTRY_COOKIE)?.value || "xx";
  return /^[a-z]{2}$/i.test(v) ? v.toLowerCase() : "xx";
}

export const config = {
  // Pages only: skip API routes, Next internals and any path with a file extension (llms.txt, robots.txt, images).
  matcher: ["/((?!api/|_next/|.*\\.[\\w]+$).*)"],
};
