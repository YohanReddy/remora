import { PanelHeader } from "./chart-panel";
import { PanelTabs } from "./panel-tabs";

const TABS: [string, string][] = [
  ["/account", "Profile"],
  ["/account/saved", "Saved jobs"],
  ["/account/alerts", "Alerts"],
  ["/account/companies", "Companies"],
  ["/account/billing", "Subscription"],
  ["/account/settings", "Settings"],
];

/**
 * Frame for the signed-in pages under /account: the chart with the account's tabs, then the page.
 * `data-app-shell` drops the marketing footer (see globals.css).
 */
export function AppShell({ name, plan, children }: { name: string; plan: string; children: React.ReactNode }) {
  return (
    <div data-app-shell className="min-h-dvh">
      <PanelHeader title="Your account" meta={<span>{name} · {plan}</span>}>
        <PanelTabs label="Account" items={TABS} />
      </PanelHeader>
      <main className="mx-auto max-w-4xl px-4 pt-10 pb-20 sm:px-6">{children}</main>
    </div>
  );
}
