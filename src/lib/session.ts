import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { eq } from "drizzle-orm";
import { db, t } from "@/db";
import { auth } from "./auth";
import { getEntitlements } from "./entitlements";

export const getSession = cache(async () => auth.api.getSession({ headers: await headers() }));

export async function getViewer() {
  const s = await getSession();
  const user = s?.user ?? null;
  const ent = await getEntitlements(user?.id);
  return { user: user as (typeof user & { role?: string }) | null, ent };
}

export async function requireUser(next = "/account") {
  const s = await getSession();
  if (!s?.user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return s.user as typeof s.user & { role?: string };
}

export async function requireAdmin() {
  const u = await requireUser("/admin");
  if (u.role === "admin") return u;
  // Emails listed in ADMIN_EMAILS are promoted on first admin visit, even if the account predates the setting.
  const listed = (process.env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  if (u.emailVerified && listed.includes(u.email.toLowerCase())) {
    await db.update(t.user).set({ role: "admin" }).where(eq(t.user.id, u.id));
    return { ...u, role: "admin" };
  }
  redirect("/");
}
