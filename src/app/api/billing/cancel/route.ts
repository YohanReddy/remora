import { and, desc, eq, inArray } from "drizzle-orm";
import { db, t } from "@/db";
import { providers, syncSubscription } from "@/lib/payments";
import { getSession } from "@/lib/session";
import { absUrl } from "@/lib/site";

export async function POST() {
  const s = await getSession();
  if (!s?.user) return Response.redirect(absUrl("/login?next=/account/billing"), 303);
  const sub = await db.query.subscriptions.findFirst({
    where: and(eq(t.subscriptions.userId, s.user.id), inArray(t.subscriptions.status, ["active", "on_hold"])),
    orderBy: desc(t.subscriptions.currentPeriodEnd),
  });
  const provider = sub ? providers[sub.provider] : null;
  if (!sub || !provider?.configured) return Response.redirect(absUrl("/account/billing?error=cancel"), 303);
  try {
    await provider.cancelAtPeriodEnd(sub.providerSubscriptionId);
    await syncSubscription({ ...(await provider.getSubscription(sub.providerSubscriptionId)), userId: sub.userId });
    return Response.redirect(absUrl("/account/billing?cancelled=1"), 303);
  } catch (e) {
    console.error("[cancel]", (e as Error).message);
    return Response.redirect(absUrl("/account/billing?error=cancel"), 303);
  }
}
