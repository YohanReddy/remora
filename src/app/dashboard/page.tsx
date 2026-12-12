import type { Metadata } from "next";
import { headers } from "next/headers";
import { after } from "next/server";
import { SiteDock } from "@/components/site-dock";
import { SonarDashboard } from "@/components/sonar-dashboard";
import { trackActive } from "@/lib/analytics";
import { getHomeData } from "@/lib/home";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Dashboard", robots: { index: false } };

export default async function DashboardPage() {
  const user = await requireUser("/dashboard");
  const [data, h] = await Promise.all([getHomeData(user.id), headers()]);
  // Record today's visit after reading the last one, so "since your last visit" moves forward next time.
  after(() => trackActive(user.id, h).catch(() => {}));
  return (
    <div data-app-shell>
      <SonarDashboard data={data} dock={<SiteDock />} />
    </div>
  );
}
