import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/login-form";
import { authProviders } from "@/lib/auth";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" && sp.next.startsWith("/") && !sp.next.startsWith("//") ? sp.next : "/jobs";
  if ((await getSession())?.user) redirect(next);
  return (
    <div className="mx-auto flex max-w-sm flex-col px-4 py-20">
      <h1 className="text-2xl font-semibold tracking-tight">Sign in to Remora</h1>
      <p className="mt-1 text-sm text-muted-foreground">Save jobs, get alerts and manage your membership. No password needed.</p>
      <LoginForm next={next} google={authProviders.google} />
    </div>
  );
}
