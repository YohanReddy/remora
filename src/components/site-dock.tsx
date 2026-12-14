import Link from "next/link";
import { AccountMenu } from "./account-menu";
import { Dock, type DockItem } from "./dock";
import { DockLogo, dockThemeToggle as toggle, PUBLIC_DOCK_ITEMS as PUBLIC, PublicDock } from "./public-dock";
import { getShellCounts } from "@/lib/home";
import { getViewer } from "@/lib/session";

export { DockLogo, PublicDock };

/** The site's navigation for whoever is looking: places and sign-in for visitors, their own app for members. */
export async function SiteDock() {
  const { user, ent } = await getViewer();
  if (!user) return <PublicDock />;

  const counts = await getShellCounts(user.id);
  const items: DockItem[] = [
    { href: "/dashboard", label: "Sonar" },
    ...PUBLIC.slice(0, 3),
    { href: "/account/saved", label: "Saved", count: counts.saved },
    { href: "/account/alerts", label: "Alerts", count: counts.alerts },
    ...PUBLIC.slice(3, 5),
  ];
  return (
    <Dock
      items={items}
      logo={<DockLogo href="/dashboard" />}
      end={
        <>
          {!ent.premium && (
            <Link href="/pricing" className="hero-pill rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors hover:bg-black/25">
              Upgrade
            </Link>
          )}
          {toggle}
          <AccountMenu name={user.name || user.email.split("@")[0]} email={user.email} image={user.image ?? null} premium={ent.premium} admin={user.role === "admin"} />
        </>
      }
    />
  );
}
