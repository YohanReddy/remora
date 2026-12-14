// Pure helpers for agent-facing behaviour (content negotiation, routing). No db imports:
// proxy.ts runs this on every page request.

type MediaRange = { type: string; q: number };

/** Parse an HTTP Accept header (RFC 9110 §12.5.1) into media ranges with their q-values. */
export function parseAccept(accept: string | null | undefined): MediaRange[] {
  if (!accept) return [];
  return accept
    .split(",")
    .map((part) => {
      const [type, ...params] = part.trim().split(";");
      const qParam = params.map((p) => p.trim()).find((p) => /^q=/i.test(p));
      const q = qParam ? Number(qParam.slice(2)) : 1;
      return { type: type.trim().toLowerCase(), q: Number.isFinite(q) ? Math.min(Math.max(q, 0), 1) : 1 };
    })
    .filter((r) => r.type);
}

const qOf = (ranges: MediaRange[], types: string[]) => Math.max(0, ...ranges.filter((r) => types.includes(r.type)).map((r) => r.q));

/**
 * True when the client explicitly asks for Markdown and doesn't rank HTML above it.
 * Wildcards never select Markdown, so browsers (text/html, *\/*) and plain curl keep HTML.
 */
export function prefersMarkdown(accept: string | null | undefined): boolean {
  const ranges = parseAccept(accept);
  const md = qOf(ranges, ["text/markdown", "text/x-markdown"]);
  return md > 0 && md >= qOf(ranges, ["text/html", "application/xhtml+xml"]);
}

/**
 * MCP Streamable HTTP requests to /mcp: any POST/DELETE (JSON-RPC messages, session end), or a GET
 * that asks for an SSE stream / JSON rather than a page. Browsers and Markdown readers get the docs.
 */
export function isMcpRequest(method: string, accept: string | null | undefined): boolean {
  const m = method.toUpperCase();
  if (m === "POST" || m === "DELETE") return true;
  if (m !== "GET") return false;
  const ranges = parseAccept(accept);
  if (qOf(ranges, ["text/html", "text/markdown"]) > 0) return false;
  return qOf(ranges, ["text/event-stream", "application/json"]) > 0;
}

/** Request header proxy.ts uses to tell /api/md which page was asked for. */
export const MD_PATH_HEADER = "x-remora-md-path";

/** Pages with a Markdown rendition (see /api/md). */
const MARKDOWN_PAGES = new Set(["/", "/about", "/docs", "/mcp", "/contact"]);
const MARKDOWN_PATTERNS = [/^\/job\/[^/]+$/, /^\/startups\/company\/[^/]+$/];

/** Every other route the app serves (pages and well-known documents). These keep their own format even when Markdown is asked for. */
const HTML_PAGES = new Set(["/mcp/server-card", "/jobs", "/startups", "/map", "/resume-checker", "/resume-worth", "/pricing", "/corrections", "/privacy", "/terms", "/login", "/signup", "/icon", "/apple-icon"]);
const HTML_PATTERNS = [
  /^\/(account|admin)(\/.*)?$/,
  /^\/jobs\/[^/]+$/,
  /^\/resume-worth\/[^/]+$/,
  /^\/jobs\/(company|country)\/[^/]+$/,
  /^\/startups\/(country|industry)\/[^/]+$/,
  /\/opengraph-image(-\w+)?$/,
  /^\/sitemap\//,
  /^\/\.well-known\//,
];

export type RouteKind = "markdown" | "html" | "unknown";

/** How a path behaves for a Markdown request: rendered as Markdown, left as HTML, or a 404. */
export function routeKind(pathname: string): RouteKind {
  const p = pathname.length > 1 ? pathname.replace(/\/$/, "") : pathname;
  if (MARKDOWN_PAGES.has(p) || MARKDOWN_PATTERNS.some((r) => r.test(p))) return "markdown";
  if (HTML_PAGES.has(p) || HTML_PATTERNS.some((r) => r.test(p))) return "html";
  return "unknown";
}

/** Add a token to a Vary header value without duplicating it. */
export function addVary(existing: string | null, token: string): string {
  const parts = (existing ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if (parts.some((p) => p.toLowerCase() === token.toLowerCase() || p === "*")) return parts.join(", ");
  return [...parts, token].join(", ");
}
