import { beforeAll, describe, expect, it, vi } from "vitest";
import { Webhook } from "standardwebhooks";
import type { PaymentProvider } from "@/lib/payments/types";

const SECRET = "whsec_" + Buffer.from("test-secret-for-remora-webhooks!").toString("base64");
let dodo: PaymentProvider;
let mapDodoSubscription: typeof import("@/lib/payments/dodo").mapDodoSubscription;
let mapDodoPayment: typeof import("@/lib/payments/dodo").mapDodoPayment;
let mapDodoRefund: typeof import("@/lib/payments/dodo").mapDodoRefund;
let disputeAction: typeof import("@/lib/payments/dodo").disputeAction;

beforeAll(async () => {
  vi.stubEnv("DODO_WEBHOOK_SECRET", SECRET);
  vi.stubEnv("DODO_API_KEY", "test_key");
  vi.resetModules();
  ({ dodo, mapDodoSubscription, mapDodoPayment, mapDodoRefund, disputeAction } = await import("@/lib/payments/dodo"));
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
    expect(mapDodoPayment(p, "payment.cancelled").status).toBe("failed");
    expect(mapDodoPayment(p, "payment.processing").status).toBe("processing");
  });
  it("uses the payment's own status when read from the API", () => {
    expect(mapDodoPayment({ payment_id: "pay_1", total_amount: 1900, currency: "USD", status: "succeeded", subscription_id: "sub_1" })).toMatchObject({ status: "succeeded", providerSubscriptionId: "sub_1" });
  });
});

describe("mapDodoRefund", () => {
  const r = { refund_id: "ref_1", payment_id: "pay_1", status: "succeeded", is_partial: false, amount: 1900 };
  it("reads the refund's own fields, not a payment's", () => {
    expect(mapDodoRefund(r, "refund.succeeded")).toEqual({ provider: "dodo", providerRefundId: "ref_1", providerPaymentId: "pay_1", status: "succeeded", isPartial: false, amountCents: 1900 });
  });
  it("takes the outcome from the event type", () => {
    expect(mapDodoRefund({ ...r, status: "pending" }, "refund.failed").status).toBe("failed");
    expect(mapDodoRefund({ ...r, amount: undefined, is_partial: true }, "refund.succeeded")).toMatchObject({ isPartial: true, amountCents: null });
  });
});

describe("disputeAction", () => {
  it("suspends access while open and decides it on resolution", () => {
    expect(disputeAction("dispute.opened")).toBe("revoke");
    expect(disputeAction("dispute.challenged")).toBe("revoke");
    expect(disputeAction("dispute.won")).toBe("restore");
    expect(disputeAction("dispute.cancelled")).toBe("restore");
    for (const t of ["dispute.lost", "dispute.accepted", "dispute.expired"]) expect(disputeAction(t)).toBe("lost");
    expect(disputeAction("dispute.something_new")).toBeNull();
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
  it("rejects missing signature headers as an invalid webhook", async () => {
    await expect(dodo.parseWebhook(JSON.stringify(subEvent), new Headers())).rejects.toMatchObject({ name: "InvalidWebhookError" });
  });
  it("rejects a bad signature as an invalid webhook", async () => {
    const { headers } = signed(subEvent);
    await expect(dodo.parseWebhook(JSON.stringify({ ...subEvent, type: "x" }), headers)).rejects.toMatchObject({ name: "InvalidWebhookError" });
  });
  it("rejects a correctly signed body that isn't an event", async () => {
    const { raw, headers } = signed({ hello: "world" });
    await expect(dodo.parseWebhook(raw, headers)).rejects.toMatchObject({ name: "InvalidWebhookError" });
  });
  it("routes refund and dispute events", async () => {
    const refund = signed({ type: "refund.succeeded", data: { refund_id: "ref_1", payment_id: "pay_1", status: "succeeded", is_partial: false, amount: 1900 } });
    expect((await dodo.parseWebhook(refund.raw, refund.headers)).kind).toBe("refund");
    const dispute = signed({ type: "dispute.opened", data: { dispute_id: "dis_1", payment_id: "pay_1" } });
    const d = await dodo.parseWebhook(dispute.raw, dispute.headers);
    expect(d).toMatchObject({ kind: "dispute", state: { providerPaymentId: "pay_1", action: "revoke" } });
  });
  it("ignores unrelated event types", async () => {
    const { raw, headers } = signed({ type: "license_key.created", data: {} });
    expect((await dodo.parseWebhook(raw, headers)).kind).toBe("ignored");
  });
});
