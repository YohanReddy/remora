"use client";
import { usePathname } from "next/navigation";
import { authClient } from "@/lib/auth-client";

// App routes never show the marketing footer, even before the session check resolves.
const APP_PREFIXES = ["/account", "/dashboard", "/admin"];

// Hides the site footer once a user is signed in. The server still renders it, so
// signed-out visitors and crawlers get it in the HTML; the root layout stays static.
export function FooterGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { data: session } = authClient.useSession();
  if (APP_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return null;
  if (session?.user) return null;
  return children;
}
