import { and, eq, sql } from "drizzle-orm";
import { db, t } from "@/db";
import { dodo } from "./dodo";
import type { PaymentProvider, PaymentState, SubscriptionState } from "./types";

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
    updatedAt: new Date(),
  };
  const [row] = await db
    .insert(t.subscriptions)
    .values(values)
    .onConflictDoUpdate({ target: [t.subscriptions.provider, t.subscriptions.providerSubscriptionId], set: values })
    .returning();
  return row;
}

export async function recordPayment(p: PaymentState) {
  const sub = p.providerSubscriptionId
    ? await db.query.subscriptions.findFirst({ where: and(eq(t.subscriptions.provider, p.provider), eq(t.subscriptions.providerSubscriptionId, p.providerSubscriptionId)) })
    : undefined;
  const userId = sub?.userId ?? (await resolveUserId(p.userId, p.email));
  await db
    .insert(t.payments)
    .values({ userId, subscriptionId: sub?.id ?? null, provider: p.provider, providerPaymentId: p.providerPaymentId, amountCents: p.amountCents, currency: p.currency, status: p.status })
    .onConflictDoUpdate({ target: [t.payments.provider, t.payments.providerPaymentId], set: { status: p.status } });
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
