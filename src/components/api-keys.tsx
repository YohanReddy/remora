"use client";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { createApiKey, revokeApiKey } from "@/app/actions";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

export function ApiKeys({ keys }: { keys: { id: number; name: string; prefix: string; lastUsedAt: string | null; createdAt: string }[] }) {
  const [name, setName] = useState("");
  const [fresh, setFresh] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="mt-4 space-y-3">
      {fresh && (
        <div className="rounded-lg border border-brand/30 bg-brand/5 p-3 text-sm">
          Copy this key now — it won&apos;t be shown again:
          <code className="mt-1 block break-all rounded bg-background px-2 py-1 font-mono text-xs">{fresh}</code>
        </div>
      )}
      {keys.map((k) => (
        <div key={k.id} className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm">
          <div>
            <span className="font-medium">{k.name}</span> <span className="font-mono text-xs text-muted-foreground">{k.prefix}…</span>
            <div className="text-xs text-muted-foreground">{k.lastUsedAt ? `Last used ${new Date(k.lastUsedAt).toLocaleDateString()}` : "Never used"}</div>
          </div>
          <Button variant="ghost" size="sm" disabled={pending} onClick={() => start(async () => void (await revokeApiKey(k.id)))}>
            Revoke
          </Button>
        </div>
      ))}
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const r = await createApiKey(name);
            if ("key" in r && r.key) {
              setFresh(r.key);
              setName("");
            } else toast.error("Couldn't create key (max 5 active keys)");
          });
        }}
      >
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Key name, e.g. Claude Desktop" className="h-9" />
        <Button size="sm" className="h-9" disabled={pending}>Create key</Button>
      </form>
    </div>
  );
}
