import { AppShell } from "@/components/app-shell";
import { getViewer, requireUser } from "@/lib/session";

export const metadata = { robots: { index: false } };

export default async function AccountLayout({ children }: LayoutProps<"/account">) {
  const user = await requireUser();
  const { ent } = await getViewer();
  return (
    <AppShell name={user.name || user.email} plan={ent.premium ? "Premium" : "Free plan"}>
      {children}
    </AppShell>
  );
}
