import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db, t } from "@/db";
import { CheckoutPending } from "@/components/checkout-pending";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent } from "@/components/ui/card";
import { CircleAlert, Info } from "lucide-react";
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table";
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
      {sp.cancelled && (
        <Alert>
          <Info />
          <AlertTitle>Your subscription will not renew.</AlertTitle>
          <AlertDescription>You keep access until the end of the current period.</AlertDescription>
        </Alert>
      )}
      {sp.error === "already-subscribed" ? (
        <Alert>
          <CircleAlert />
          <AlertTitle>You already have an active plan.</AlertTitle>
          <AlertDescription>Your current plan stays in place, so you weren&apos;t charged again.</AlertDescription>
        </Alert>
      ) : sp.error && (
        <Alert variant="destructive">
          <CircleAlert />
          <AlertTitle>That action isn&apos;t available right now.</AlertTitle>
          <AlertDescription>Contact support if this persists.</AlertDescription>
        </Alert>
      )}
      <Card>
        <CardContent>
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
              <div className="text-sm text-muted-foreground">Upgrade to unlock apply links, full descriptions and founder profiles.</div>
            </div>
            <Button asChild><Link href="/pricing">See plans</Link></Button>
          </div>
        )}
        </CardContent>
      </Card>
      <section>
        <h2 className="mb-3 text-lg font-semibold tracking-[-0.02em]">Billing history</h2>
        {payments.length ? (
          <Card className="py-0">
            <Table>
              <TableBody>
                {payments.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="px-4">{p.createdAt.toLocaleDateString()}</TableCell>
                    <TableCell className="tabular px-4">{(p.amountCents / 100).toFixed(2)} {p.currency}</TableCell>
                    <TableCell className="px-4 capitalize text-muted-foreground">{p.status}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        ) : (
          <p className="text-sm text-muted-foreground">No payments yet.</p>
        )}
      </section>
    </div>
  );
}
