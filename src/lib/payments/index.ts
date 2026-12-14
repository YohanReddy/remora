import { and, eq, sql } from "drizzle-orm";
import { db, t } from "@/db";
import { dodo } from "./dodo";
import type { DisputeState, PaymentProvider, PaymentState, RefundState, SubscriptionState } from "./types";
import { trackFunnel } from "@/lib/funnel";

export const providers: Record<string, PaymentProvider> = { dodo };
export const activeProvider: PaymentProvider = dodo;

/** Find which plan a provider product id belongs to (plans.providerProducts = {dodo:{USD:"pdt_..",INR:".."}}). */
export async function planForProduct(provider: string, productId: string) {
  const plans = await db.select().from(t.plans);
  return plans.find((p) => Object.values(p.providerProducts?.[provider] ?? {}).includes(productId)) ?? null;
}

async function resolveUserId(userId: string | null, email: string | null) {
  if (userId) {
    const u = await db.query.user.findFirst({ where: eq(t.user.id, userId), columns: { id: true } });
    if (u) return u.id;
  }
  if (email) {
    const u = await db.query.user.findFirst({ where: eq(t.user.email, email.toLowerCase()), columns: { id: true } });
    if (u) return u.id;
  }
  return null;
}

/**
 * Upsert a subscription from provider state. This is the ONLY place access is granted:
 * entitlements read this table, and it is written only from verified webhooks / provider API reads.
 */
export async function syncSubscription(s: SubscriptionState) {
  const plan = await planForProduct(s.provider, s.productId);
  if (!plan) throw new Error(`No plan mapped to ${s.provider} product ${s.productId}`);
  const existing = await db.query.subscriptions.findFirst({
    where: and(eq(t.subscriptions.provider, s.provider), eq(t.subscriptions.providerSubscriptionId, s.providerSubscriptionId)),
  });
  const userId = existing?.userId ?? (await resolveUserId(s.userId, s.email));
  if (!userId) throw new Error(`Cannot match subscription ${s.providerSubscriptionId} to a user`);
  const values = {
    userId,
    planId: plan.id,
    provider: s.provider,
    providerSubscriptionId: s.providerSubscriptionId,
    providerCustomerId: s.providerCustomerId,
    status: s.status,
    currency: s.currency,
    currentPeriodEnd: s.currentPeriodEnd,
    cancelAtPeriodEnd: s.cancelAtPeriodEnd,
    // Keep the first on_hold time across repeated syncs so the grace period can't keep restarting.
    onHoldSince: s.status === "on_hold" ? (existing?.status === "on_hold" && existing.onHoldSince ? existing.onHoldSince : new Date()) : null,
    updatedAt: new Date(),
  };
  const [row] = await db
    .insert(t.subscriptions)
    .values(values)
    .onConflictDoUpdate({ target: [t.subscriptions.provider, t.subscriptions.providerSubscriptionId], set: values })
    .returning();
  // A new paying member: the first time this subscription turns active. Renewals and recoveries from on_hold don't count.
  if (s.status === "active" && (!existing || existing.status === "pending" || existing.status === "failed")) {
    await trackFunnel("Paid", { plan: plan.id, currency: s.currency });
  }
  return row;
}

/** Payment statuses set by a refund or chargeback; a late or replayed payment event must not undo them. */
const FINAL_PAYMENT_STATUSES = ["refunded", "chargeback"];

export async function recordPayment(p: PaymentState) {
  const sub = p.providerSubscriptionId
    ? await db.query.subscriptions.findFirst({ where: and(eq(t.subscriptions.provider, p.provider), eq(t.subscriptions.providerSubscriptionId, p.providerSubscriptionId)) })
    : undefined;
  const userId = sub?.userId ?? (await resolveUserId(p.userId, p.email));
  const [row] = await db
    .insert(t.payments)
    .values({ userId, subscriptionId: sub?.id ?? null, provider: p.provider, providerPaymentId: p.providerPaymentId, amountCents: p.amountCents, currency: p.currency, status: p.status })
    .onConflictDoUpdate({
      target: [t.payments.provider, t.payments.providerPaymentId],
      set: {
        status: sql`case when ${t.payments.status} in (${sql.join(FINAL_PAYMENT_STATUSES.map((v) => sql`${v}`), sql`, `)}) then ${t.payments.status} else excluded.status end`,
        subscriptionId: sql`coalesce(${t.payments.subscriptionId}, excluded.subscription_id)`,
        userId: sql`coalesce(${t.payments.userId}, excluded.user_id)`,
      },
    })
    .returning();

  // A new successful charge after a refund (e.g. the next renewal) means the customer is paying again.
  if (p.status === "succeeded" && sub?.accessRevokedReason === "refund" && sub.accessRevokedPaymentId !== p.providerPaymentId) {
    const paidAt = p.createdAt ?? new Date();
    if (!sub.accessRevokedAt || paidAt > sub.accessRevokedAt) await setAccessRevoked(sub.id, null);
  }
  return row;
}

async function setAccessRevoked(subscriptionId: number, revoke: { reason: "refund" | "dispute"; paymentId: string } | null) {
  await db
    .update(t.subscriptions)
    .set(
      revoke
        ? { accessRevokedAt: new Date(), accessRevokedReason: revoke.reason, accessRevokedPaymentId: revoke.paymentId, updatedAt: new Date() }
        : { accessRevokedAt: null, accessRevokedReason: null, accessRevokedPaymentId: null, updatedAt: new Date() },
    )
    .where(eq(t.subscriptions.id, subscriptionId));
}

/** Our row for a provider payment, fetching it from the provider if no payment webhook recorded it yet. */
async function ensurePayment(provider: PaymentProvider, providerPaymentId: string) {
  const where = and(eq(t.payments.provider, provider.id), eq(t.payments.providerPaymentId, providerPaymentId));
  const existing = await db.query.payments.findFirst({ where });
  if (existing?.subscriptionId) return existing;
  return recordPayment(await provider.getPayment(providerPaymentId));
}

/**
 * A full refund removes access to the subscription it paid for; a partial refund only adjusts the books.
 * Pending, under-review and failed refunds change nothing: no money has moved back.
 */
export async function recordRefund(provider: PaymentProvider, r: RefundState) {
  if (r.status !== "succeeded") return { refund: r.status };
  const payment = await ensurePayment(provider, r.providerPaymentId);
  const refunded = r.isPartial ? Math.min(payment.amountCents, payment.refundedCents + (r.amountCents ?? 0)) : payment.amountCents;
  const full = !r.isPartial || refunded >= payment.amountCents;
  await db
    .update(t.payments)
    .set({ refundedCents: refunded, ...(full ? { status: "refunded" } : {}) })
    .where(eq(t.payments.id, payment.id));
  if (full && payment.subscriptionId) await setAccessRevoked(payment.subscriptionId, { reason: "refund", paymentId: r.providerPaymentId });
  return { refund: full ? "full" : "partial" };
}

/** Suspend access while a dispute is open; restore it only if the same payment's dispute resolves in our favour. */
export async function recordDispute(provider: PaymentProvider, d: DisputeState) {
  if (!d.action) return { dispute: "ignored" };
  const payment = await ensurePayment(provider, d.providerPaymentId);
  const sub = payment.subscriptionId ? await db.query.subscriptions.findFirst({ where: eq(t.subscriptions.id, payment.subscriptionId) }) : undefined;
  if (d.action === "revoke") {
    if (sub) await setAccessRevoked(sub.id, { reason: "dispute", paymentId: d.providerPaymentId });
  } else if (d.action === "restore") {
    if (sub?.accessRevokedReason === "dispute" && sub.accessRevokedPaymentId === d.providerPaymentId) await setAccessRevoked(sub.id, null);
  } else {
    // Lost: the money went back to the cardholder. Access stays removed.
    await db.update(t.payments).set({ status: "chargeback", refundedCents: payment.amountCents }).where(eq(t.payments.id, payment.id));
    if (sub && !sub.accessRevokedAt) await setAccessRevoked(sub.id, { reason: "dispute", paymentId: d.providerPaymentId });
  }
  return { dispute: d.action };
}

/** Process one verified webhook event idempotently. */
export async function handleWebhook(provider: PaymentProvider, rawBody: string, headers: Headers) {
  const evt = await provider.parseWebhook(rawBody, headers); // throws on bad signature
  const id = `${provider.id}:${evt.eventId}`;
  const inserted = await db.insert(t.webhookEvents).values({ id, provider: provider.id, type: evt.type, payload: evt.raw as object }).onConflictDoNothing().returning();
  if (!inserted.length) {
    const prev = await db.query.webhookEvents.findFirst({ where: eq(t.webhookEvents.id, id) });
    if (prev?.status === "processed") return { duplicate: true };
  }
  try {
    if (evt.kind === "subscription") {
      // Defense in depth: trust the provider API's current state over the event payload when available.
      const fresh = await provider.getSubscription(evt.state.providerSubscriptionId).catch(() => null);
      await syncSubscription(fresh ? { ...fresh, userId: fresh.userId ?? evt.state.userId, email: fresh.email ?? evt.state.email } : evt.state);
    } else if (evt.kind === "payment") {
      await recordPayment(evt.state);
    } else if (evt.kind === "refund") {
      await recordRefund(provider, evt.state);
    } else if (evt.kind === "dispute") {
      await recordDispute(provider, evt.state);
    }
    await db.update(t.webhookEvents).set({ status: "processed", processedAt: new Date(), error: null }).where(eq(t.webhookEvents.id, id));
    return { ok: true };
  } catch (e) {
    await db.update(t.webhookEvents).set({ status: "error", error: String((e as Error).message).slice(0, 500) }).where(eq(t.webhookEvents.id, id));
    throw e;
  }
}

/** Expire subscriptions whose period ended without a renewal webhook (safety net, runs daily). */
export async function expireLapsedSubscriptions() {
  const rows = await db
    .update(t.subscriptions)
    .set({ status: "expired", updatedAt: new Date() })
    .where(sql`${t.subscriptions.status} in ('active','cancelled') and ${t.subscriptions.currentPeriodEnd} < now() - interval '2 days'`)
    .returning({ id: t.subscriptions.id });
  return rows.length;
}
