import { and, desc, eq, isNull } from "drizzle-orm";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { db, t } from "@/db";
import { Download } from "lucide-react";
import { DeleteAccountForm } from "@/components/account-forms";
import { ApiKeys } from "@/components/api-keys";
import { Button } from "@/components/ui/button";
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
      <Card>
        <CardHeader>
          <CardTitle><h2>API keys for AI assistants (MCP)</h2></CardTitle>
          <CardDescription>
          Connect Claude, Cursor or any MCP client to <code className="rounded bg-muted px-1">{absUrl("/api/mcp")}</code> with an <code className="rounded bg-muted px-1">Authorization: Bearer</code> key. Limits follow your plan.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ApiKeys keys={keys.map((k) => ({ ...k, lastUsedAt: k.lastUsedAt?.toISOString() ?? null, createdAt: k.createdAt.toISOString() }))} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle><h2>Your data</h2></CardTitle>
          <CardDescription>Download everything we store about you, or delete your account. Deleting removes your alerts, saved jobs and companies, API keys and history straight away.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <Button asChild variant="outline">
            <a href="/api/account/export" download>
              <Download /> Download my data (JSON)
            </a>
          </Button>
          <DeleteAccountForm email={user.email} />
        </CardContent>
      </Card>
    </div>
  );
}
