import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { magicLink } from "better-auth/plugins";
import { eq, sql } from "drizzle-orm";
import { db, t } from "@/db";
import { emailLayout, sendEmail } from "./email";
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
          ? ["Your Remora sign-in link", "Sign in to Remora", "Click the button below to sign in.", "Sign in"]
          : ["Confirm your email for Remora", "Welcome to Remora", "Confirm your email to finish creating your free account. Your job alert starts as soon as you do.", "Confirm and continue"];
        await sendEmail({
          to: email,
          subject,
          text: `${title}: ${url}\n\nThis link expires in 15 minutes.`,
          html: emailLayout(
            title,
            `<p style="font-size:14px;line-height:1.6">${body} The link expires in 15 minutes.</p>
             <p><a href="${url}" style="display:inline-block;background:#0a0a0a;color:#fff;text-decoration:none;padding:10px 16px;border-radius:8px;font-size:14px">${cta}</a></p>
             <p style="font-size:12px;color:#737373">If you didn't request this, you can ignore this email.</p>`,
          ),
        });
      },
    }),
    nextCookies(),
  ],
});

export const authProviders = { google: googleConfigured };
