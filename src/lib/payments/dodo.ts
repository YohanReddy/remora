import { Webhook } from "standardwebhooks";
import type { PaymentProvider, PaymentState, SubscriptionState, WebhookResult } from "./types";

/**
 * Dodo Payments (merchant of record). Docs: https://docs.dodopayments.com
 * - Checkout sessions: POST /checkouts
 * - Webhooks follow the Standard Webhooks spec (webhook-id / webhook-signature / webhook-timestamp)
 */
const env = process.env.DODO_ENVIRONMENT === "live_mode" ? "live" : "test";
const BASE = env === "live" ? "https://live.dodopayments.com" : "https://test.dodopayments.com";
const KEY = process.env.DODO_API_KEY;
const SECRET = process.env.DODO_WEBHOOK_SECRET;

async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (!KEY) throw new Error("DODO_API_KEY is not configured");
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { authorization: `Bearer ${KEY}`, "content-type": "application/json", ...(init.headers ?? {}) },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Dodo ${init.method ?? "GET"} ${path} → ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return res.json() as Promise<T>;
}

type DodoSub = {
  subscription_id: string;
  status: string;
  product_id: string;
  customer?: { customer_id?: string; email?: string };
  next_billing_date?: string | null;
  expires_at?: string | null;
  cancel_at_next_billing_date?: boolean;
  currency?: string;
  metadata?: Record<string, string>;
};

type DodoPayment = {
  payment_id: string;
  subscription_id?: string | null;
  total_amount: number;
  currency: string;
  status?: string;
  customer?: { customer_id?: string; email?: string };
  metadata?: Record<string, string>;
};

const SUB_STATUS: Record<string, SubscriptionState["status"]> = {
  pending: "pending",
  active: "active",
  on_hold: "on_hold",
  paused: "on_hold",
  cancelled: "cancelled",
  failed: "failed",
  expired: "expired",
};

export function mapDodoSubscription(s: DodoSub): SubscriptionState {
  return {
    provider: "dodo",
    providerSubscriptionId: s.subscription_id,
    providerCustomerId: s.customer?.customer_id ?? null,
    productId: s.product_id,
    status: SUB_STATUS[s.status] ?? "pending",
    currentPeriodEnd: s.next_billing_date ? new Date(s.next_billing_date) : s.expires_at ? new Date(s.expires_at) : null,
    cancelAtPeriodEnd: !!s.cancel_at_next_billing_date,
    currency: s.currency ?? null,
    userId: s.metadata?.user_id ?? null,
    email: s.customer?.email ?? null,
  };
}

export function mapDodoPayment(p: DodoPayment, type: string): PaymentState {
  const status: PaymentState["status"] = type === "payment.succeeded" ? "succeeded" : type === "payment.failed" ? "failed" : type.startsWith("refund") ? "refunded" : "processing";
  return {
    provider: "dodo",
    providerPaymentId: p.payment_id,
    providerSubscriptionId: p.subscription_id ?? null,
    amountCents: p.total_amount,
    currency: p.currency,
    status,
    userId: p.metadata?.user_id ?? null,
    email: p.customer?.email ?? null,
  };
}

export const dodo: PaymentProvider = {
  id: "dodo",
  configured: !!(KEY && SECRET),

  async createCheckout({ productId, email, name, userId, planId, returnUrl }) {
    const r = await api<{ checkout_url: string }>("/checkouts", {
      method: "POST",
      body: JSON.stringify({
        product_cart: [{ product_id: productId, quantity: 1 }],
        customer: { email, name: name || email.split("@")[0] },
        return_url: returnUrl,
        metadata: { user_id: userId, plan_id: planId },
      }),
    });
    return { url: r.checkout_url };
  },

  async parseWebhook(rawBody, headers) {
    if (!SECRET) throw new Error("DODO_WEBHOOK_SECRET is not configured");
    const wh = new Webhook(SECRET);
    const id = headers.get("webhook-id") ?? "";
    wh.verify(rawBody, { "webhook-id": id, "webhook-signature": headers.get("webhook-signature") ?? "", "webhook-timestamp": headers.get("webhook-timestamp") ?? "" });
    const evt = JSON.parse(rawBody) as { type: string; data: Record<string, unknown> };
    if (evt.type.startsWith("subscription.")) return { kind: "subscription", eventId: id, type: evt.type, state: mapDodoSubscription(evt.data as DodoSub), raw: evt };
    if (evt.type.startsWith("payment.") || evt.type.startsWith("refund.")) return { kind: "payment", eventId: id, type: evt.type, state: mapDodoPayment(evt.data as DodoPayment, evt.type), raw: evt };
    return { kind: "ignored", eventId: id, type: evt.type, raw: evt } satisfies WebhookResult;
  },

  async getSubscription(id) {
    return mapDodoSubscription(await api<DodoSub>(`/subscriptions/${encodeURIComponent(id)}`));
  },

  async cancelAtPeriodEnd(id) {
    await api(`/subscriptions/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify({ cancel_at_next_billing_date: true }) });
  },

  async customerPortalUrl(customerId) {
    const r = await api<{ link: string }>(`/customers/${encodeURIComponent(customerId)}/customer-portal/session`, { method: "POST" });
    return r.link ?? null;
  },
};
