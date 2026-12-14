import { and, count, eq, sql } from "drizzle-orm";
import { db, t } from "@/db";
import { addAlert } from "@/lib/alerts";
import { queryFromParams } from "@/lib/job-query";
import { getSession } from "@/lib/session";
import { absUrl } from "@/lib/site";

/**
 * The magic link from /signup (and the sign-up cards) lands here once the email is confirmed.
 * An account with no alert yet goes to /welcome, which asks two questions (pre-filled from the alert the
 * visitor picked) and creates the first alert. Otherwise this creates the picked alert, then sends them on.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const rawNext = url.searchParams.get("next");
  const next = rawNext && rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : null;
  const s = await getSession();
  if (!s?.user) return Response.redirect(absUrl(`/signup?${url.searchParams}`), 303);

  const [{ n }] = await db.select({ n: count() }).from(t.alerts).where(eq(t.alerts.userId, s.user.id));
  if (n === 0) {
    const to = new URLSearchParams();
    for (const k of ["alert", "freq", "next"]) {
      const v = url.searchParams.get(k);
      if (v !== null) to.set(k, v);
    }
    return Response.redirect(absUrl(`/welcome${to.size ? `?${to}` : ""}`), 303);
  }

  const alert = url.searchParams.get("alert");
  if (alert === null) return Response.redirect(absUrl(next ?? "/dashboard"), 303);

  const query = queryFromParams(new URLSearchParams(alert));
  // Opening the link twice, or signing up again from another page, shouldn't stack duplicate alerts.
  const dupe = await db.query.alerts.findFirst({ where: and(eq(t.alerts.userId, s.user.id), sql`${t.alerts.query} = ${JSON.stringify(query)}::jsonb`) });
  const r = dupe
    ? { ok: true as const }
    : await addAlert(s.user.id, {
        name: url.searchParams.get("name") ?? "",
        query,
        frequency: url.searchParams.get("freq") === "weekly" ? "weekly" : "daily",
      });
  const status = "ok" in r ? "created" : r.error === "limit" ? "full" : "failed";
  const to = new URLSearchParams({ welcome: status });
  if (next) to.set("back", next);
  return Response.redirect(absUrl(`/account/alerts?${to}`), 303);
}
