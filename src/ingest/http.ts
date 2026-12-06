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

/** GET JSON with timeout + bounded retries (exponential backoff on 429/5xx/network errors). */
export async function getJson<T>(url: string, { retries = 2, timeoutMs = 20000 } = {}): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { "user-agent": UA, accept: "application/json" },
        signal: AbortSignal.timeout(timeoutMs),
        cache: "no-store",
      });
      if (res.ok) return (await res.json()) as T;
      const retriable = res.status === 429 || res.status >= 500;
      const err = new FetchError(`HTTP ${res.status} for ${url}`, res.status, retriable);
      if (!retriable) throw err;
      lastErr = err;
    } catch (e) {
      if (e instanceof FetchError && !e.retriable) throw e;
      lastErr = e instanceof FetchError ? e : new FetchError(String((e as Error)?.message ?? e), null, true);
    }
    if (attempt < retries) await new Promise((r) => setTimeout(r, 500 * 2 ** attempt + Math.random() * 250));
  }
  throw lastErr;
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
