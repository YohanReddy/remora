import { handleWebhook } from "@/lib/payments";
import { dodo } from "@/lib/payments/dodo";
import { InvalidWebhookError } from "@/lib/payments/types";

export async function POST(req: Request) {
  if (!dodo.configured) return Response.json({ error: "payments not configured" }, { status: 503 });
  const raw = await req.text();
  try {
    const r = await handleWebhook(dodo, raw, req.headers);
    return Response.json(r);
  } catch (e) {
    const msg = (e as Error).message ?? "error";
    const bad = e instanceof InvalidWebhookError;
    console.error("[dodo webhook]", msg);
    // 400 for requests that aren't valid signed webhooks (don't retry); 500 for processing errors (provider retries)
    return Response.json({ error: bad ? "invalid signature" : "processing failed" }, { status: bad ? 400 : 500 });
  }
}
