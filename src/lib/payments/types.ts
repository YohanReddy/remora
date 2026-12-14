export type Currency = "USD" | "INR";

/** Normalized subscription state, independent of the payment provider. */
export type SubscriptionState = {
  provider: string;
  providerSubscriptionId: string;
  providerCustomerId: string | null;
  productId: string;
  status: "pending" | "active" | "on_hold" | "cancelled" | "expired" | "failed";
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
  currency: string | null;
  userId: string | null; // from checkout metadata
  email: string | null;
};

export type PaymentState = {
  provider: string;
  providerPaymentId: string;
  providerSubscriptionId: string | null;
  amountCents: number;
  currency: string;
  status: "succeeded" | "failed" | "processing";
  createdAt: Date | null;
  userId: string | null;
  email: string | null;
};

/** A refund of one payment. Only `succeeded` moves money back. */
export type RefundState = {
  provider: string;
  providerRefundId: string;
  providerPaymentId: string;
  status: "succeeded" | "failed" | "pending" | "review";
  isPartial: boolean;
  amountCents: number | null;
};

/** What a dispute event means for the disputed payment's access. */
export type DisputeAction = "revoke" | "restore" | "lost";

export type DisputeState = {
  provider: string;
  providerDisputeId: string;
  providerPaymentId: string;
  action: DisputeAction | null;
};

/** The request is not a valid signed webhook (bad signature, missing headers, unparseable body): answer 400, never retry. */
export class InvalidWebhookError extends Error {
  name = "InvalidWebhookError";
}

export type WebhookResult =
  | { kind: "subscription"; eventId: string; type: string; state: SubscriptionState; raw: unknown }
  | { kind: "payment"; eventId: string; type: string; state: PaymentState; raw: unknown }
  | { kind: "refund"; eventId: string; type: string; state: RefundState; raw: unknown }
  | { kind: "dispute"; eventId: string; type: string; state: DisputeState; raw: unknown }
  | { kind: "ignored"; eventId: string; type: string; raw: unknown };

export interface PaymentProvider {
  id: string;
  configured: boolean;
  createCheckout(input: { productId: string; email: string; name?: string | null; userId: string; planId: string; returnUrl: string }): Promise<{ url: string }>;
  /** Verify signature and parse. Throws InvalidWebhookError on a bad signature or body. */
  parseWebhook(rawBody: string, headers: Headers): Promise<WebhookResult>;
  /** Re-fetch authoritative subscription state from the provider API. */
  getSubscription(id: string): Promise<SubscriptionState>;
  /** Re-fetch a payment from the provider API (used when a refund or dispute names a payment we never recorded). */
  getPayment(id: string): Promise<PaymentState>;
  cancelAtPeriodEnd(id: string): Promise<void>;
  customerPortalUrl(customerId: string): Promise<string | null>;
}
