import { beforeAll, describe, expect, it, vi } from "vitest";
import { Webhook } from "standardwebhooks";
import type { PaymentProvider } from "@/lib/payments/types";

const SECRET = "whsec_" + Buffer.from("test-secret-for-remora-webhooks!").toString("base64");
let dodo: PaymentProvider;
let mapDodoSubscription: typeof import("@/lib/payments/dodo").mapDodoSubscription;
let mapDodoPayment: typeof import("@/lib/payments/dodo").mapDodoPayment;

beforeAll(async () => {
  vi.stubEnv("DODO_WEBHOOK_SECRET", SECRET);
  vi.stubEnv("DODO_API_KEY", "test_key");
  vi.resetModules();
  ({ dodo, mapDodoSubscription, mapDodoPayment } = await import("@/lib/payments/dodo"));
});

function signed(body: object, secret = SECRET, id = "msg_1") {
  const raw = JSON.stringify(body);
  const ts = new Date();
  const sig = new Webhook(secret).sign(id, ts, raw);
  return { raw, headers: new Headers({ "webhook-id": id, "webhook-timestamp": String(Math.floor(ts.getTime() / 1000)), "webhook-signature": sig }) };
}

const subEvent = { type: "subscription.active", data: { subscription_id: "sub_1", status: "active", product_id: "pdt_month", customer: { customer_id: "cus_1", email: "a@b.co" }, next_billing_date: "2026-07-15T00:00:00Z", metadata: { user_id: "u1" }, currency: "USD" } };

describe("mapDodoSubscription", () => {
  it("maps fields and statuses", () => {
    const s = mapDodoSubscription(subEvent.data);
    expect(s).toMatchObject({ provider: "dodo", providerSubscriptionId: "sub_1", providerCustomerId: "cus_1", productId: "pdt_month", status: "active", userId: "u1", cancelAtPeriodEnd: false });
    expect(s.currentPeriodEnd?.toISOString()).toBe("2026-07-15T00:00:00.000Z");
    expect(mapDodoSubscription({ ...subEvent.data, status: "paused" }).status).toBe("on_hold");
    expect(mapDodoSubscription({ ...subEvent.data, status: "something_new" }).status).toBe("pending");
  });
});

describe("mapDodoPayment", () => {
  it("maps payment event types to statuses", () => {
    const p = { payment_id: "pay_1", total_amount: 1900, currency: "USD" };
    expect(mapDodoPayment(p, "payment.succeeded").status).toBe("succeeded");
    expect(mapDodoPayment(p, "payment.failed").status).toBe("failed");
    expect(mapDodoPayment(p, "refund.succeeded").status).toBe("refunded");
    expect(mapDodoPayment(p, "payment.processing").status).toBe("processing");
  });
});

describe("webhook verification", () => {
  it("accepts a correctly signed event", async () => {
    const { raw, headers } = signed(subEvent);
    const r = await dodo.parseWebhook(raw, headers);
    expect(r.kind).toBe("subscription");
    expect(r.eventId).toBe("msg_1");
  });
  it("rejects a tampered body", async () => {
    const { headers } = signed(subEvent);
    const forged = JSON.stringify({ ...subEvent, data: { ...subEvent.data, product_id: "pdt_quarter" } });
    await expect(dodo.parseWebhook(forged, headers)).rejects.toThrow();
  });
  it("rejects a signature from another secret", async () => {
    const other = "whsec_" + Buffer.from("a-completely-different-secret!!!").toString("base64");
    const { raw, headers } = signed(subEvent, other);
    await expect(dodo.parseWebhook(raw, headers)).rejects.toThrow();
  });
  it("rejects missing signature headers", async () => {
    await expect(dodo.parseWebhook(JSON.stringify(subEvent), new Headers())).rejects.toThrow();
  });
  it("ignores unrelated event types", async () => {
    const { raw, headers } = signed({ type: "dispute.opened", data: {} });
    expect((await dodo.parseWebhook(raw, headers)).kind).toBe("ignored");
  });
});
