"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, Bookmark, Building2, CreditCard, LayoutGrid, LogOut, Settings, Shield, User } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "./ui/dropdown-menu";

export function AccountMenu({ name, email, image, premium, admin }: { name: string; email: string; image: string | null; premium: boolean; admin: boolean }) {
  const router = useRouter();
  const items = [
    { href: "/dashboard", label: "Dashboard", icon: LayoutGrid },
    { href: "/account", label: "Profile", icon: User },
    { href: "/account/saved", label: "Saved jobs", icon: Bookmark },
    { href: "/account/alerts", label: "Job alerts", icon: Bell },
    { href: "/account/companies", label: "Saved companies", icon: Building2 },
    { href: "/account/billing", label: "Subscription", icon: CreditCard },
    { href: "/account/settings", label: "Settings", icon: Settings },
  ];
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="rounded-full outline-none ring-offset-2 focus-visible:ring-2" aria-label="Account menu">
        <Avatar className="size-8">
          {image && <AvatarImage src={image} alt="" />}
          <AvatarFallback className="text-xs">{name.slice(0, 1).toUpperCase()}</AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="font-normal">
          <div className="truncate text-sm font-medium">{name}</div>
          <div className="truncate text-xs text-muted-foreground">{email}</div>
          {premium && <div className="mt-1 inline-block rounded bg-tint/12 px-1.5 py-0.5 text-[11px] font-medium text-tint-ink">Premium</div>}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {items.map((i) => (
          <DropdownMenuItem key={i.href} asChild>
            <Link href={i.href}>
              <i.icon /> {i.label}
            </Link>
          </DropdownMenuItem>
        ))}
        {admin && (
          <DropdownMenuItem asChild>
            <Link href="/admin">
              <Shield /> Admin
            </Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={async () => {
            await authClient.signOut();
            router.push("/");
            router.refresh();
          }}
        >
          <LogOut /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
