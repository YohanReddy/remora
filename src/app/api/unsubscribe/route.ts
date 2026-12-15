import { db, t } from "@/db";
import { verifyUnsubscribeToken } from "@/lib/email";

/** Opts a user out of product-update campaigns. Job alerts have their own unsubscribe link. */
async function optOut(req: Request) {
  const id = verifyUnsubscribeToken(new URL(req.url).searchParams.get("token") ?? "");
  if (!id) return null;
  await db.insert(t.emailOptouts).values({ userId: id }).onConflictDoNothing();
  return id;
}

export async function GET(req: Request) {
  const ok = await optOut(req);
  const body = ok
    ? `<h2>You're unsubscribed</h2><p>You won't get product updates from Remora any more. Job alerts and sign-in emails are separate, and you can manage alerts from your account.</p><a href="/account/alerts">Manage alerts</a>`
    : `<h2>This link isn't valid</h2><p>It may have been copied incompletely.</p>`;
  return new Response(`<!doctype html><html lang="en"><meta name=viewport content="width=device-width"><title>Unsubscribe</title><body style="font-family:system-ui;max-width:420px;margin:80px auto;padding:0 20px">${body}</body></html>`, {
    status: ok ? 200 : 400,
    headers: { "content-type": "text/html" },
  });
}

/** RFC 8058 one-click unsubscribe: a blank 200 on success. */
export async function POST(req: Request) {
  return new Response(null, { status: (await optOut(req)) ? 200 : 400 });
}
