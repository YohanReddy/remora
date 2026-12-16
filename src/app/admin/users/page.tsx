import { and, desc, eq, ilike, isNull, ne, or } from "drizzle-orm";
import { Input } from "@/components/ui/input";
import { db, t } from "@/db";
import { H, Table } from "@/components/admin-ui";
import { RoleToggle } from "@/components/admin-forms";
import { timeAgo } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function AdminUsers({ searchParams }: PageProps<"/admin/users">) {
  const q = typeof (await searchParams).q === "string" ? ((await searchParams).q as string) : "";
  const [users, subs, payments, hooks] = await Promise.all([
    db.select().from(t.user).where(and(ne(t.user.role, "admin"), q ? or(ilike(t.user.email, `%${q}%`), ilike(t.user.name, `%${q}%`)) : undefined)).orderBy(desc(t.user.createdAt)).limit(100),
    db.select({ s: t.subscriptions, email: t.user.email }).from(t.subscriptions).innerJoin(t.user, eq(t.user.id, t.subscriptions.userId)).where(ne(t.user.role, "admin")).orderBy(desc(t.subscriptions.updatedAt)).limit(100),
    db.select({ p: t.payments, email: t.user.email }).from(t.payments).leftJoin(t.user, eq(t.user.id, t.payments.userId)).where(or(isNull(t.user.id), ne(t.user.role, "admin"))).orderBy(desc(t.payments.createdAt)).limit(50),
    db.select().from(t.webhookEvents).orderBy(desc(t.webhookEvents.receivedAt)).limit(30),
  ]);
  return (
    <div>
      <h1 className="text-xl font-semibold">Users & billing</h1>
      <form className="mt-4"><Input name="q" defaultValue={q} placeholder="Search email or name" aria-label="Search email or name" className="h-9 w-72" /></form>
      <H>Users</H>
      <Table head={["Email", "Name", "Role", "Joined", ""]} rows={users.map((u) => [u.email, u.name, u.role, timeAgo(u.createdAt), <RoleToggle key="r" userId={u.id} role={u.role} />])} />
      <H>Subscriptions</H>
      <Table head={["User", "Plan", "Status", "Period end", "Cancel at end", "Provider id", "Updated"]} rows={subs.map(({ s, email }) => [email, s.planId, s.status, s.currentPeriodEnd?.toLocaleDateString() ?? "-", s.cancelAtPeriodEnd ? "yes" : "", <span key="i" className="font-mono text-xs">{s.providerSubscriptionId}</span>, timeAgo(s.updatedAt)])} />
      <H>Payments</H>
      <Table head={["When", "User", "Amount", "Status", "Provider id"]} rows={payments.map(({ p, email }) => [timeAgo(p.createdAt), email ?? "-", `${(p.amountCents / 100).toFixed(2)} ${p.currency}`, p.status, <span key="i" className="font-mono text-xs">{p.providerPaymentId}</span>])} />
      <H>Webhook events</H>
      <Table head={["Received", "Type", "Status", "Error"]} rows={hooks.map((h) => [timeAgo(h.receivedAt), h.type, h.status, <span key="e" className="text-xs text-destructive">{h.error}</span>])} />
    </div>
  );
}
