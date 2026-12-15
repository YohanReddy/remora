import { createHmac, timingSafeEqual } from "node:crypto";
import { Resend } from "resend";
import { absUrl } from "./site";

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

/* ───────────────────────── Design tokens ─────────────────────────
 * "Reef" on paper, as inline hex (email clients ignore CSS variables and oklch).
 * Fonts: Gmail, Outlook and most webmail drop web fonts, so the site's Instrument Serif and
 * Schibsted Grotesk can't load. We use Georgia for headlines and the system sans stack for text;
 * both are installed everywhere and still read as "serif headline over clean sans".
 */
export const mail = {
  page: "#f6f1ea",
  card: "#fffcf9",
  line: "#eadfd2",
  ink: "#1c1b1a",
  text: "#4a4642",
  muted: "#8a8379",
  coral: "#cf5331",
  onCoral: "#fffcf9",
  tint: "#f1e6d9",
  tintInk: "#8a4a2f",
  serif: "Georgia,'Times New Roman',serif",
  sans: "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif",
};

export const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** One primary button. Live text, so it still reads with images off. */
export function emailButton(href: string, label: string, opts: { block?: boolean } = {}) {
  return `<a href="${href}" style="display:${opts.block ? "block;text-align:center" : "inline-block"};background:${mail.coral};color:${mail.onCoral};text-decoration:none;padding:13px 22px;border-radius:9px;font-size:15px;font-weight:600;font-family:${mail.sans}">${label}</a>`;
}

export const emailParagraph = (html: string) => `<p style="font-size:15px;line-height:1.6;color:${mail.text};margin:0 0 16px">${html}</p>`;

/**
 * Shared shell for every email: brand mark, one h1, the body, and a footer line.
 * Layout tables carry role="presentation"; `lang` is on <html>. `footer` is HTML shown under the card
 * (unsubscribe and "why you got this"); pass it for anything that isn't strictly transactional.
 */
export function emailLayout(title: string, body: string, footer?: string) {
  const foot = footer ?? `Remora · Remote jobs and startups, from the source.`;
  return `<!doctype html><html lang="en" dir="ltr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${title}</title></head>
<body style="margin:0;padding:0;background:${mail.page};font-family:${mail.sans};color:${mail.ink}" lang="en" dir="ltr">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:${mail.page}"><tr><td align="center" style="padding:28px 16px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:540px">
<tr><td style="padding-bottom:20px"><table role="presentation" cellspacing="0" cellpadding="0"><tr>
<td style="width:28px;height:28px;border-radius:7px;background:${mail.coral};color:${mail.onCoral};font-weight:700;font-size:15px;text-align:center;line-height:28px;font-family:${mail.sans}">r</td>
<td style="padding-left:9px;font-weight:600;font-size:16px;font-family:${mail.sans};color:${mail.ink}">remora</td></tr></table></td></tr>
<tr><td style="background:${mail.card};border:1px solid ${mail.line};border-radius:14px;padding:30px 28px">
<h1 style="font-family:${mail.serif};font-weight:400;font-size:26px;line-height:1.2;margin:0 0 14px;color:${mail.ink}">${title}</h1>
${body}</td></tr>
<tr><td style="padding-top:18px;font-size:12px;line-height:1.5;color:${mail.muted};text-align:center;font-family:${mail.sans}">${foot}</td></tr>
</table></td></tr></table></body></html>`;
}

/* ───────────────────────── Product-update unsubscribe ─────────────────────────
 * Campaigns go to everyone, so each recipient gets a signed one-click link. The token is an HMAC of the
 * user id, so no extra column or lookup is needed to issue it and it can't be guessed for another user.
 */
const unsubSecret = () => process.env.BETTER_AUTH_SECRET || "dev-only-secret";
const sign = (userId: string) => createHmac("sha256", unsubSecret()).update(`unsub:${userId}`).digest("base64url");

export const unsubscribeToken = (userId: string) => `${userId}.${sign(userId)}`;

/** Returns the user id if the token is genuine, else null. */
export function verifyUnsubscribeToken(token: string): string | null {
  const i = token.lastIndexOf(".");
  if (i < 1) return null;
  const id = token.slice(0, i);
  const a = Buffer.from(token.slice(i + 1));
  const b = Buffer.from(sign(id));
  return a.length === b.length && timingSafeEqual(a, b) ? id : null;
}

export const unsubscribeUrl = (userId: string) => absUrl(`/api/unsubscribe?token=${encodeURIComponent(unsubscribeToken(userId))}`);

/** RFC 8058 one-click headers, as Resend documents them for bulk mail. */
export const unsubscribeHeaders = (url: string) => ({ "List-Unsubscribe": `<${url}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" });
