import { eq } from "drizzle-orm";
import { db, t } from "@/db";

async function unsubscribe(req: Request) {
  const token = new URL(req.url).searchParams.get("token") ?? "";
  if (token.length < 10) return new Response("Invalid link", { status: 400 });
  const r = await db.update(t.alerts).set({ active: false }).where(eq(t.alerts.unsubscribeToken, token)).returning({ id: t.alerts.id });
  return r.length;
}

export async function GET(req: Request) {
  const n = await unsubscribe(req);
  if (n instanceof Response) return n;
  return new Response(`<!doctype html><meta name=viewport content="width=device-width"><body style="font-family:system-ui;max-width:420px;margin:80px auto;padding:0 20px"><h2>You're unsubscribed</h2><p>${n ? "This alert is paused. You can re-enable it from your account." : "This alert was already removed."}</p><a href="/account/alerts">Manage alerts</a></body>`, { headers: { "content-type": "text/html" } });
}

/** RFC 8058 one-click unsubscribe */
export async function POST(req: Request) {
  const n = await unsubscribe(req);
  return n instanceof Response ? n : new Response(null, { status: 204 });
}
