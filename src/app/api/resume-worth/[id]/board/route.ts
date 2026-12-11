import { createHash } from "node:crypto";
import { and, eq, ne } from "drizzle-orm";
import { db, t } from "@/db";
import { boardName } from "@/lib/resume-worth";
import { getSession } from "@/lib/session";

const sha = (s: string) => createHash("sha256").update(s).digest("hex");

/**
 * Put a valuation on the public board. Needs an account (no anonymous names) and the token the
 * uploading browser was given, so nobody can claim someone else's number. One entry per person.
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const s = await getSession();
  if (!s?.user) return Response.json({ error: "Sign in to join the board." }, { status: 401 });
  const { id } = await ctx.params;
  const { token } = (await req.json().catch(() => ({}))) as { token?: string };
  const [row] = await db.select().from(t.resumeValuations).where(eq(t.resumeValuations.publicId, id)).limit(1);
  if (!row) return Response.json({ error: "That valuation no longer exists." }, { status: 404 });
  const owns = row.userId === s.user.id || (typeof token === "string" && sha(token) === row.claimHash);
  if (!owns || (row.userId && row.userId !== s.user.id)) return Response.json({ error: "Only the person who uploaded this resume can add it." }, { status: 403 });

  const displayName = boardName(s.user.name);
  await db.transaction(async (tx) => {
    await tx.update(t.resumeValuations).set({ onBoard: false }).where(and(eq(t.resumeValuations.userId, s.user.id), ne(t.resumeValuations.id, row.id)));
    await tx.update(t.resumeValuations).set({ userId: s.user.id, displayName, onBoard: true, joinedAt: new Date() }).where(eq(t.resumeValuations.id, row.id));
  });
  return Response.json({ ok: true, displayName });
}

/** Take yourself off the board. */
export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const s = await getSession();
  if (!s?.user) return Response.json({ error: "Sign in first." }, { status: 401 });
  const { id } = await ctx.params;
  await db.update(t.resumeValuations).set({ onBoard: false }).where(and(eq(t.resumeValuations.publicId, id), eq(t.resumeValuations.userId, s.user.id)));
  return Response.json({ ok: true });
}
