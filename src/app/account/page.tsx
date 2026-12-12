import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getViewer, requireUser } from "@/lib/session";

export default async function AccountPage() {
  const user = await requireUser();
  const { ent } = await getViewer();
  return (
    <div className="space-y-8">
      <Card>
        <CardHeader>
          <CardTitle className="text-lg font-semibold">{user.name || user.email}</CardTitle>
          <CardDescription>{user.email}</CardDescription>
        </CardHeader>
        <CardContent>
          Plan: <span className="font-medium">{ent.premium ? "Premium" : "Free"}</span>
          {ent.periodEnd && <span className="text-muted-foreground"> · access until {ent.periodEnd.toLocaleDateString()}</span>}
          {!ent.premium && (
            <Link href="/pricing" className="ml-2 font-medium underline underline-offset-4">
              Upgrade
            </Link>
          )}
        </CardContent>
      </Card>
      <p className="text-sm text-muted-foreground">
        New matches, saved jobs and recently viewed roles are on your <Link href="/dashboard" className="font-medium text-foreground underline underline-offset-4">dashboard</Link>.
      </p>
    </div>
  );
}
