import { asc } from "drizzle-orm";
import { db, t } from "@/db";
import { PlanForm } from "@/components/admin-forms";

export const dynamic = "force-dynamic";

export default async function AdminPlans() {
  const plans = await db.select().from(t.plans).orderBy(asc(t.plans.sortOrder));
  return (
    <div>
      <h1 className="text-xl font-semibold">Plans</h1>
      <p className="mt-1 mb-6 text-sm text-muted-foreground">Prices and features are read from the database at request time. Create matching subscription products in Dodo Payments and paste their product ids here.</p>
      <div className="grid gap-4 lg:grid-cols-2">{plans.map((p) => <PlanForm key={p.id} plan={p} />)}</div>
    </div>
  );
}
