export class FetchError extends Error {
  constructor(
    message: string,
    public status: number | null,
    public retriable: boolean,
  ) {
    super(message);
  }
}

const UA = process.env.INGEST_USER_AGENT || "RemoraBot/1.0";

/** Minimum pause after a host answers 429, whatever its Retry-After says (Workable sends "0" while still refusing). */
export const RATE_LIMIT_COOLDOWN_MS = 60_000;
const cooldownUntil = new Map<string, number>();

/** Test hook: forget every host's cooldown. */
export function resetCooldowns() {
  cooldownUntil.clear();
}

function retryAfterMs(res: Response): number {
  const v = res.headers.get("retry-after");
  const secs = v ? Number(v) : NaN;
  if (Number.isFinite(secs)) return secs * 1000;
  const at = v ? Date.parse(v) : NaN;
  return Number.isFinite(at) ? at - Date.now() : 0;
}

/**
 * GET with timeout + bounded retries (exponential backoff on 5xx/network errors).
 * A 429 pauses that host for everyone in this process: requests to it fail fast (retriable) until the cooldown ends,
 * so a rate-limited host isn't hammered by retries or by other workers.
 */
async function request<T>(url: string, accept: string, parse: (res: Response) => Promise<T>, { retries = 2, timeoutMs = 20000 } = {}): Promise<T> {
  // Pause the whole site, not one subdomain: Recruitee and Personio give every company its own.
  const host = new URL(url).hostname.split(".").slice(-2).join(".");
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const until = cooldownUntil.get(host) ?? 0;
    if (until > Date.now()) throw new FetchError(`Rate-limited by ${host}; cooling down`, 429, true);
    try {
      const res = await fetch(url, {
        headers: { "user-agent": UA, accept },
        signal: AbortSignal.timeout(timeoutMs),
        cache: "no-store",
      });
      if (res.ok) return await parse(res);
      if (res.status === 429) {
        cooldownUntil.set(host, Date.now() + Math.max(RATE_LIMIT_COOLDOWN_MS, retryAfterMs(res)));
        throw new FetchError(`HTTP 429 for ${url}`, 429, true);
      }
      const retriable = res.status >= 500;
      const err = new FetchError(`HTTP ${res.status} for ${url}`, res.status, retriable);
      if (!retriable) throw err;
      lastErr = err;
    } catch (e) {
      if (e instanceof FetchError && (!e.retriable || e.status === 429)) throw e;
      lastErr = e instanceof FetchError ? e : new FetchError(String((e as Error)?.message ?? e), null, true);
    }
    if (attempt < retries) await new Promise((r) => setTimeout(r, 500 * 2 ** attempt + Math.random() * 250));
  }
  throw lastErr;
}

/** GET JSON with timeout + bounded retries. */
export function getJson<T>(url: string, opts?: { retries?: number; timeoutMs?: number }): Promise<T> {
  return request(url, "application/json", (res) => res.json() as Promise<T>, opts);
}

/** GET a text body (e.g. an XML feed) with timeout + bounded retries. */
export function getText(url: string, opts?: { retries?: number; timeoutMs?: number }): Promise<string> {
  return request(url, "application/xml, text/xml, text/plain", (res) => res.text(), opts);
}

/** GET an HTML page with timeout + bounded retries. */
export function getHtml(url: string, opts?: { retries?: number; timeoutMs?: number }): Promise<string> {
  return request(url, "text/html, application/xhtml+xml", (res) => res.text(), opts);
}

/** Run async tasks with a concurrency cap. */
export async function pool<T, R>(items: T[], limit: number, fn: (item: T, i: number) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) {
      const idx = i++;
      out[idx] = await fn(items[idx], idx);
    }
  });
  await Promise.all(workers);
  return out;
}
