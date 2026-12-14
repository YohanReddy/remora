import { PanelHeader } from "@/components/chart-panel";
import { PanelTabs } from "@/components/panel-tabs";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Admin", robots: { index: false } };

const NAV: [string, string][] = [
  ["/admin", "Overview"],
  ["/admin/data", "Data & ingestion"],
  ["/admin/content", "Companies & founders"],
  ["/admin/founders", "Founder review"],
  ["/admin/users", "Users & billing"],
  ["/admin/plans", "Plans"],
  ["/admin/campaigns", "Email"],
];

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  await requireAdmin();
  return (
    <div data-app-shell>
      <PanelHeader wide title="Admin">
        <PanelTabs label="Admin" items={NAV} />
      </PanelHeader>
      <div className="mx-auto max-w-7xl px-4 pt-8 pb-16">{children}</div>
    </div>
  );
}
