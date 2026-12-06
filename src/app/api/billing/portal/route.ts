import { and, desc, eq, isNotNull } from "drizzle-orm";
import { db, t } from "@/db";
import { providers } from "@/lib/payments";
import { getSession } from "@/lib/session";
import { absUrl } from "@/lib/site";

export async function POST() {
  const s = await getSession();
  if (!s?.user) return Response.redirect(absUrl("/login?next=/account/billing"), 303);
  const sub = await db.query.subscriptions.findFirst({
    where: and(eq(t.subscriptions.userId, s.user.id), isNotNull(t.subscriptions.providerCustomerId)),
    orderBy: desc(t.subscriptions.updatedAt),
  });
  const provider = sub ? providers[sub.provider] : null;
  if (!sub?.providerCustomerId || !provider?.configured) return Response.redirect(absUrl("/account/billing?error=portal"), 303);
  try {
    const url = await provider.customerPortalUrl(sub.providerCustomerId);
    return Response.redirect(url ?? absUrl("/account/billing?error=portal"), 303);
  } catch {
    return Response.redirect(absUrl("/account/billing?error=portal"), 303);
  }
}
