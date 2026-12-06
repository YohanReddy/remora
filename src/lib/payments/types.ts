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
  status: "succeeded" | "failed" | "processing" | "refunded";
  userId: string | null;
  email: string | null;
};

export type WebhookResult =
  | { kind: "subscription"; eventId: string; type: string; state: SubscriptionState; raw: unknown }
  | { kind: "payment"; eventId: string; type: string; state: PaymentState; raw: unknown }
  | { kind: "ignored"; eventId: string; type: string; raw: unknown };

export interface PaymentProvider {
  id: string;
  configured: boolean;
  createCheckout(input: { productId: string; email: string; name?: string | null; userId: string; planId: string; returnUrl: string }): Promise<{ url: string }>;
  /** Verify signature and parse. Throws on invalid signature. */
  parseWebhook(rawBody: string, headers: Headers): Promise<WebhookResult>;
  /** Re-fetch authoritative subscription state from the provider API. */
  getSubscription(id: string): Promise<SubscriptionState>;
  cancelAtPeriodEnd(id: string): Promise<void>;
  customerPortalUrl(customerId: string): Promise<string | null>;
}
