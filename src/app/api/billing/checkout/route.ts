import { eq } from "drizzle-orm";
import { db, t } from "@/db";
import { getEntitlements } from "@/lib/entitlements";
import { activeProvider } from "@/lib/payments";
import { getSession } from "@/lib/session";
import { absUrl } from "@/lib/site";
import { trackFunnel } from "@/lib/funnel";

/** POST form: plan=week|month|quarter, currency=USD|INR → redirect to hosted checkout. */
export async function POST(req: Request) {
  const s = await getSession();
  const form = await req.formData();
  const planId = String(form.get("plan") ?? "");
  const currency = form.get("currency") === "INR" ? "INR" : "USD";
  if (!s?.user) return Response.redirect(absUrl(`/login?next=${encodeURIComponent(`/pricing?plan=${planId}`)}`), 303);
  // One paid plan at a time: a second checkout would start a second, separately billed subscription.
  if ((await getEntitlements(s.user.id)).premium) return Response.redirect(absUrl("/account/billing?error=already-subscribed"), 303);
  const plan = await db.query.plans.findFirst({ where: eq(t.plans.id, planId) });
  if (!plan || !plan.active || plan.interval === "none") return Response.redirect(absUrl("/pricing?error=plan"), 303);
  const productId = plan.providerProducts?.[activeProvider.id]?.[currency] ?? plan.providerProducts?.[activeProvider.id]?.USD;
  if (!activeProvider.configured || !productId) return Response.redirect(absUrl("/pricing?error=unavailable"), 303);
  try {
    const { url } = await activeProvider.createCheckout({
      productId,
      email: s.user.email,
      name: s.user.name,
      userId: s.user.id,
      planId: plan.id,
      returnUrl: absUrl("/account/billing?checkout=return"),
    });
    await trackFunnel("Checkout Start", { plan: plan.id, currency });
    return Response.redirect(url, 303);
  } catch (e) {
    console.error("[checkout]", (e as Error).message);
    return Response.redirect(absUrl("/pricing?error=checkout"), 303);
  }
}
