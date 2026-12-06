import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db, t } from "@/db";
import { CheckoutPending } from "@/components/checkout-pending";
import { Button } from "@/components/ui/button";
import { getViewer, requireUser } from "@/lib/session";

export default async function BillingPage({ searchParams }: PageProps<"/account/billing">) {
  const sp = await searchParams;
  const user = await requireUser();
  const { ent } = await getViewer();
  const [subs, payments] = await Promise.all([
    db.select({ s: t.subscriptions, plan: t.plans.name }).from(t.subscriptions).innerJoin(t.plans, eq(t.plans.id, t.subscriptions.planId)).where(eq(t.subscriptions.userId, user.id)).orderBy(desc(t.subscriptions.updatedAt)),
    db.select().from(t.payments).where(eq(t.payments.userId, user.id)).orderBy(desc(t.payments.createdAt)).limit(24),
  ]);
  const current = subs[0];
  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-semibold tracking-[-0.03em]">Subscription</h1>
      {sp.checkout === "return" && !ent.premium && <CheckoutPending />}
      {sp.cancelled && <div className="rounded-lg border bg-subtle px-4 py-2 text-sm">Your subscription will not renew. You keep access until the end of the current period.</div>}
      {sp.error && <div className="rounded-xl surface-inset px-4 py-3 text-sm">That action isn&apos;t available right now. Contact support if this persists.</div>}
      <div className="rounded-xl surface p-5">
        {ent.premium && current ? (
          <div className="space-y-3">
            <div>
              <div className="font-medium">Premium · {current.plan}</div>
              <div className="text-sm text-muted-foreground">
                Status: {current.s.status}
                {current.s.currentPeriodEnd && ` · ${current.s.cancelAtPeriodEnd || current.s.status === "cancelled" ? "access ends" : "renews"} ${current.s.currentPeriodEnd.toLocaleDateString()}`}
              </div>
              {current.s.status === "on_hold" && <div className="mt-2 text-sm text-destructive">Your last renewal payment failed. Update your payment method to keep access.</div>}
            </div>
            <div className="flex flex-wrap gap-2">
              <form action="/api/billing/portal" method="post">
                <Button variant="outline" size="sm">Manage payment method & invoices</Button>
              </form>
              {current.s.status === "active" && !current.s.cancelAtPeriodEnd && (
                <form action="/api/billing/cancel" method="post">
                  <Button variant="ghost" size="sm" className="text-destructive">Cancel at period end</Button>
                </form>
              )}
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="font-medium">Free plan</div>
              <div className="text-sm text-muted-foreground">Upgrade to unlock apply links, full descriptions and founder contacts.</div>
            </div>
            <Button asChild><Link href="/pricing">See plans</Link></Button>
          </div>
        )}
      </div>
      <section>
        <h2 className="mb-3 text-lg font-semibold tracking-[-0.02em]">Billing history</h2>
        {payments.length ? (
          <table className="w-full overflow-hidden rounded-xl surface text-sm">
            <tbody>
              {payments.map((p) => (
                <tr key={p.id} className="border-t first:border-t-0">
                  <td className="px-4 py-2">{p.createdAt.toLocaleDateString()}</td>
                  <td className="px-4 py-2 tabular">{(p.amountCents / 100).toFixed(2)} {p.currency}</td>
                  <td className="px-4 py-2 capitalize text-muted-foreground">{p.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="text-sm text-muted-foreground">No payments yet.</p>
        )}
      </section>
    </div>
  );
}
