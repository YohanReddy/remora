import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/login-form";
import { Card, CardContent } from "@/components/ui/card";
import { authProviders } from "@/lib/auth";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" && sp.next.startsWith("/") && !sp.next.startsWith("//") ? sp.next : "/jobs";
  if ((await getSession())?.user) redirect(next);
  return (
    <div className="mx-auto flex max-w-sm flex-col px-4 py-16 md:py-24">
      <h1 className="text-[1.75rem] leading-tight font-semibold tracking-[-0.03em]">Sign in to Remora</h1>
      <p className="mt-2 text-[15px] text-muted-foreground">Save jobs, get alerts and manage your membership. No password, just a link in your inbox.</p>
      <Card className="mt-8">
        <CardContent>
          <LoginForm next={next} google={authProviders.google} />
        </CardContent>
      </Card>
    </div>
  );
}
