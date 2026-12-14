import { Resend } from "resend";

const key = process.env.RESEND_API_KEY;
const from = process.env.EMAIL_FROM || "Remora <hello@send.remora.works>";
const resend = key ? new Resend(key) : null;

export const emailConfigured = !!resend;

/** Sends via Resend. Without RESEND_API_KEY it logs to the server console (dev only) and reports not-sent. */
export async function sendEmail(msg: { to: string; subject: string; html: string; text?: string; headers?: Record<string, string> }) {
  if (!resend) {
    console.log(`\n[email:dev] to=${msg.to} subject="${msg.subject}"\n${msg.text ?? msg.html.replace(/<[^>]+>/g, " ").slice(0, 1500)}\n`);
    return { sent: false as const };
  }
  const { error } = await resend.emails.send({ from, ...msg });
  if (error) throw new Error(`Resend: ${error.message}`);
  return { sent: true as const };
}

export function emailLayout(title: string, body: string) {
  return `<!doctype html><html><body style="margin:0;background:#fafafa;font-family:-apple-system,Segoe UI,Inter,sans-serif;color:#0a0a0a">
<div style="max-width:560px;margin:0 auto;padding:32px 20px">
<div style="font-weight:600;font-size:15px;margin-bottom:24px">Remora</div>
<div style="background:#fff;border:1px solid #e5e5e5;border-radius:12px;padding:24px">
<h1 style="font-size:18px;margin:0 0 16px">${title}</h1>${body}</div>
<p style="font-size:12px;color:#737373;margin-top:20px">Remora · Remote jobs and startups, from the source.</p>
</div></body></html>`;
}
