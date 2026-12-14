import { Webhook } from "standardwebhooks";
import { InvalidWebhookError, type DisputeAction, type DisputeState, type PaymentProvider, type PaymentState, type RefundState, type SubscriptionState, type WebhookResult } from "./types";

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
  status?: string | null;
  created_at?: string;
  customer?: { customer_id?: string; email?: string };
  metadata?: Record<string, string>;
};

type DodoRefund = {
  refund_id: string;
  payment_id: string;
  status: string;
  is_partial?: boolean;
  amount?: number | null;
};

type DodoDispute = {
  dispute_id: string;
  payment_id: string;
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

/** Payment status from a `payment.*` event type, or from the payment object's own status when read from the API. */
function paymentStatus(statusOrType: string | null | undefined): PaymentState["status"] {
  const v = (statusOrType ?? "").replace(/^payment\./, "");
  if (v === "succeeded") return "succeeded";
  if (v === "failed" || v === "cancelled") return "failed";
  return "processing";
}

export function mapDodoPayment(p: DodoPayment, type?: string): PaymentState {
  return {
    provider: "dodo",
    providerPaymentId: p.payment_id,
    providerSubscriptionId: p.subscription_id ?? null,
    amountCents: p.total_amount,
    currency: p.currency,
    status: paymentStatus(type ?? p.status),
    createdAt: p.created_at ? new Date(p.created_at) : null,
    userId: p.metadata?.user_id ?? null,
    email: p.customer?.email ?? null,
  };
}

const REFUND_STATUS = new Set<RefundState["status"]>(["succeeded", "failed", "pending", "review"]);

export function mapDodoRefund(r: DodoRefund, type: string): RefundState {
  // The event type is the source of truth for what happened; fall back to the object's status.
  const fromType = type.replace(/^refund\./, "") as RefundState["status"];
  const status = REFUND_STATUS.has(fromType) ? fromType : REFUND_STATUS.has(r.status as RefundState["status"]) ? (r.status as RefundState["status"]) : "pending";
  return {
    provider: "dodo",
    providerRefundId: r.refund_id,
    providerPaymentId: r.payment_id,
    status,
    isPartial: !!r.is_partial,
    amountCents: typeof r.amount === "number" ? r.amount : null,
  };
}

/**
 * Open or contested disputes suspend access; a dispute that ends in the merchant's favour (or is withdrawn) restores it;
 * one the cardholder wins (lost, accepted, or left to expire) keeps access removed.
 */
export function disputeAction(type: string): DisputeAction | null {
  switch (type) {
    case "dispute.opened":
    case "dispute.challenged":
      return "revoke";
    case "dispute.won":
    case "dispute.cancelled":
      return "restore";
    case "dispute.lost":
    case "dispute.accepted":
    case "dispute.expired":
      return "lost";
    default:
      return null;
  }
}

export function mapDodoDispute(d: DodoDispute, type: string): DisputeState {
  return { provider: "dodo", providerDisputeId: d.dispute_id, providerPaymentId: d.payment_id, action: disputeAction(type) };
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
    const id = headers.get("webhook-id") ?? "";
    try {
      new Webhook(SECRET).verify(rawBody, { "webhook-id": id, "webhook-signature": headers.get("webhook-signature") ?? "", "webhook-timestamp": headers.get("webhook-timestamp") ?? "" });
    } catch (e) {
      throw new InvalidWebhookError(`signature: ${(e as Error).message}`);
    }
    let evt: { type: string; data: Record<string, unknown> };
    try {
      evt = JSON.parse(rawBody);
    } catch {
      throw new InvalidWebhookError("body is not JSON");
    }
    if (typeof evt?.type !== "string" || !evt.data || typeof evt.data !== "object") throw new InvalidWebhookError("body has no type or data");
    const base = { eventId: id, type: evt.type, raw: evt };
    if (evt.type.startsWith("subscription.")) return { ...base, kind: "subscription", state: mapDodoSubscription(evt.data as DodoSub) };
    if (evt.type.startsWith("payment.")) return { ...base, kind: "payment", state: mapDodoPayment(evt.data as DodoPayment, evt.type) };
    if (evt.type.startsWith("refund.")) return { ...base, kind: "refund", state: mapDodoRefund(evt.data as DodoRefund, evt.type) };
    if (evt.type.startsWith("dispute.")) return { ...base, kind: "dispute", state: mapDodoDispute(evt.data as DodoDispute, evt.type) };
    return { ...base, kind: "ignored" } satisfies WebhookResult;
  },

  async getSubscription(id) {
    return mapDodoSubscription(await api<DodoSub>(`/subscriptions/${encodeURIComponent(id)}`));
  },

  async getPayment(id) {
    return mapDodoPayment(await api<DodoPayment>(`/payments/${encodeURIComponent(id)}`));
  },

  async cancelAtPeriodEnd(id) {
    await api(`/subscriptions/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify({ cancel_at_next_billing_date: true }) });
  },

  async customerPortalUrl(customerId) {
    const r = await api<{ link: string }>(`/customers/${encodeURIComponent(customerId)}/customer-portal/session`, { method: "POST" });
    return r.link ?? null;
  },
};
