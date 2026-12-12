import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { desc, eq } from "drizzle-orm";
import { db, t } from "@/db";
import { CompanyLogo } from "@/components/company-logo";
import { companiesByIds, logoFor } from "@/lib/companies";
import { requireUser } from "@/lib/session";

export default async function SavedCompanies() {
  const user = await requireUser();
  const saved = await db.select({ id: t.savedCompanies.companyId }).from(t.savedCompanies).where(eq(t.savedCompanies.userId, user.id)).orderBy(desc(t.savedCompanies.createdAt));
  const companies = await companiesByIds(saved.map((s) => s.id));
  return (
    <div>
      <h1 className="mb-6 text-2xl font-semibold tracking-[-0.03em]">Saved companies</h1>
      {companies.length ? (
        <div className="grid gap-2 sm:grid-cols-2">
          {companies.map((c) => (
            <Card key={c.id} size="sm" className="relative transition-colors hover:bg-subtle">
              <CardContent className="flex items-center gap-3">
                <CompanyLogo name={c.name} src={logoFor(c)} size={36} />
                <div className="min-w-0">
                  <Link href={`/startups/company/${c.slug}`} className="truncate font-medium after:absolute after:inset-0">{c.name}</Link>
                  <div className="text-xs text-muted-foreground">{c.remoteJobs} open remote roles</div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          Save companies from their profile to follow them. <Link href="/startups" className="underline">Browse startups</Link>
        </p>
      )}
    </div>
  );
}
