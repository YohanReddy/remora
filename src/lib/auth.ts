import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { magicLink } from "better-auth/plugins";
import { eq } from "drizzle-orm";
import { db, t } from "@/db";
import { emailLayout, sendEmail } from "./email";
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
        },
      },
    },
  },
  plugins: [
    magicLink({
      expiresIn: 60 * 15,
      sendMagicLink: async ({ email, url }) => {
        await sendEmail({
          to: email,
          subject: "Your Remora sign-in link",
          text: `Sign in to Remora: ${url}\n\nThis link expires in 15 minutes.`,
          html: emailLayout(
            "Sign in to Remora",
            `<p style="font-size:14px;line-height:1.6">Click the button below to sign in. The link expires in 15 minutes.</p>
             <p><a href="${url}" style="display:inline-block;background:#0a0a0a;color:#fff;text-decoration:none;padding:10px 16px;border-radius:8px;font-size:14px">Sign in</a></p>
             <p style="font-size:12px;color:#737373">If you didn't request this, you can ignore this email.</p>`,
          ),
        });
      },
    }),
    nextCookies(),
  ],
});

export const authProviders = { google: googleConfigured };
