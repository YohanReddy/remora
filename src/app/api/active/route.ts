import { trackActive } from "@/lib/analytics";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

const done = () => new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });

/** Daily-active ping sent by <ActivePing /> from the browser, so only visitors that run the page's JavaScript are counted. */
export async function POST(req: Request) {
  // Browsers mark a script's own request as same-origin; scripted clients usually send no Sec-Fetch headers.
  if (req.headers.get("sec-fetch-site") !== "same-origin") return done();
  const s = await getSession().catch(() => null);
  await trackActive(s?.user.id ?? null, req.headers).catch(() => {});
  return done();
}
