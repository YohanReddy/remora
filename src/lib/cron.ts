/** Cron routes are public paths, so every request must present CRON_SECRET (Vercel sends it automatically). */
export function authorizeCron(req: Request) {
  const secret = process.env.CRON_SECRET;
  return !!secret && secret.length >= 16 && req.headers.get("authorization") === `Bearer ${secret}`;
}

export function cronHandler(fn: () => Promise<unknown>) {
  return async (req: Request) => {
    if (!authorizeCron(req)) return new Response("Unauthorized", { status: 401 });
    try {
      return Response.json({ ok: true, result: await fn() });
    } catch (e) {
      console.error("[cron]", e);
      return Response.json({ ok: false, error: (e as Error).message }, { status: 500 });
    }
  };
}
