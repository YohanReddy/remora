import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { magicLink } from "better-auth/plugins";
import { eq, sql } from "drizzle-orm";
import { db, t } from "@/db";
import { emailButton, emailLayout, emailParagraph, escapeHtml, mail, sendEmail } from "./email";
import { trackFunnel } from "./funnel";
import { SITE_URL } from "./site";

const adminEmails = (process.env.ADMIN_EMAILS ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
const googleConfigured = !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL || SITE_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: { user: t.user, session: t.session, account: t.account, verification: t.verification },
  }),
  user: { additionalFields: { role: { type: "string", input: false, defaultValue: "user" } } },
  session: { expiresIn: 60 * 60 * 24 * 30, cookieCache: { enabled: true, maxAge: 300 } },
  socialProviders: googleConfigured
    ? { google: { clientId: process.env.GOOGLE_CLIENT_ID!, clientSecret: process.env.GOOGLE_CLIENT_SECRET! } }
    : {},
  rateLimit: { enabled: true, window: 60, max: 30 },
  databaseHooks: {
    user: {
      create: {
        after: async (u) => {
          if (adminEmails.includes(u.email.toLowerCase())) await db.update(t.user).set({ role: "admin" }).where(eq(t.user.id, u.id));
          // Created only once the email is confirmed (magic link) or Google returns, so this is a real sign-up.
          await trackFunnel("Sign Up");
        },
      },
    },
  },
  plugins: [
    magicLink({
      expiresIn: 60 * 15,
      sendMagicLink: async ({ email, url }) => {
        // The same link signs in or creates the account, so word it for whichever this is.
        const existing = await db.query.user.findFirst({ where: eq(sql`lower(${t.user.email})`, email.toLowerCase()), columns: { id: true } });
        const [subject, title, body, cta] = existing
          ? ["Your Remora sign-in link", "Sign in to Remora", "Tap the button to sign in. No password needed.", "Sign in"]
          : ["Confirm your email to start your Remora alert", "One click and you're in.", "Confirm your email to finish creating your free account. If you set up a job alert, your first matches arrive right after.", "Confirm my email"];
        await sendEmail({
          to: email,
          subject,
          text: `${title}\n\n${body}\n\n${cta}: ${url}\n\nThis link expires in 15 minutes. If you didn't request it, ignore this email and nothing happens.`,
          html: emailLayout(
            title,
            `${emailParagraph(body)}
             <div style="margin:22px 0">${emailButton(url, cta)}</div>
             <p style="font-size:12px;line-height:1.55;color:${mail.muted};margin:0">The link expires in 15 minutes. Button not working? Paste this into your browser:<br><span style="word-break:break-all">${escapeHtml(url)}</span><br>Didn't ask for this? Ignore it and nothing happens.</p>`,
          ),
        });
      },
    }),
    nextCookies(),
  ],
});

export const authProviders = { google: googleConfigured };
