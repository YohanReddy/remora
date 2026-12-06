import { and, desc, eq, isNull } from "drizzle-orm";
import { db, t } from "@/db";
import { ApiKeys } from "@/components/api-keys";
import { requireUser } from "@/lib/session";
import { absUrl } from "@/lib/site";

export default async function SettingsPage() {
  const user = await requireUser();
  const keys = await db
    .select({ id: t.apiKeys.id, name: t.apiKeys.name, prefix: t.apiKeys.prefix, lastUsedAt: t.apiKeys.lastUsedAt, createdAt: t.apiKeys.createdAt })
    .from(t.apiKeys)
    .where(and(eq(t.apiKeys.userId, user.id), isNull(t.apiKeys.revokedAt)))
    .orderBy(desc(t.apiKeys.createdAt));
  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-semibold tracking-[-0.03em]">Settings</h1>
      <section className="rounded-xl surface p-5">
        <h2 className="font-medium">API keys for AI assistants (MCP)</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Connect Claude, Cursor or any MCP client to <code className="rounded bg-muted px-1">{absUrl("/api/mcp")}</code> with an <code className="rounded bg-muted px-1">Authorization: Bearer</code> key. Limits follow your plan.
        </p>
        <ApiKeys keys={keys.map((k) => ({ ...k, lastUsedAt: k.lastUsedAt?.toISOString() ?? null, createdAt: k.createdAt.toISOString() }))} />
      </section>
      <section className="rounded-xl surface p-5">
        <h2 className="font-medium">Your data</h2>
        <p className="mt-1 text-sm text-muted-foreground">To export or delete your account and data, email us from {user.email}. We process requests within 30 days.</p>
      </section>
    </div>
  );
}
