import Link from "next/link";
import { eq } from "drizzle-orm";
import { ProfileForm } from "@/components/account-forms";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { db, t } from "@/db";
import { formatDate } from "@/lib/format";
import { getViewer, requireUser } from "@/lib/session";

export default async function AccountPage() {
  const user = await requireUser();
  const { ent } = await getViewer();
  // Read from the database: the session cookie caches the user for a few minutes, so it lags an edit.
  const [profile] = await db.select({ name: t.user.name, country: t.user.country }).from(t.user).where(eq(t.user.id, user.id));
  return (
    <div className="space-y-8">
      <Card>
        <CardHeader>
          <CardTitle className="text-lg font-semibold">{profile?.name || user.email}</CardTitle>
          <CardDescription>{user.email}</CardDescription>
        </CardHeader>
        <CardContent>
          Plan: <span className="font-medium">{ent.premium ? "Premium" : "Free"}</span>
          {ent.periodEnd && <span className="text-muted-foreground"> · access until {formatDate(ent.periodEnd)}</span>}
          {!ent.premium && (
            <Link href="/pricing" className="ml-2 font-medium underline underline-offset-4">
              Upgrade
            </Link>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle><h2>Profile</h2></CardTitle>
        </CardHeader>
        <CardContent>
          <ProfileForm name={profile?.name ?? ""} country={profile?.country ?? null} />
        </CardContent>
      </Card>
      <p className="text-sm text-muted-foreground">
        New matches, saved jobs and recently viewed roles are on your <Link href="/dashboard" className="font-medium text-foreground underline underline-offset-4">dashboard</Link>.
      </p>
    </div>
  );
}
