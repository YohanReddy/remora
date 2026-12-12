import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/login-form";
import { ChartPanel, PanelInset } from "@/components/chart-panel";
import { authProviders } from "@/lib/auth";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" && sp.next.startsWith("/") && !sp.next.startsWith("//") ? sp.next : "/dashboard";
  if ((await getSession())?.user) redirect(next);
  return (
    <ChartPanel>
      <div className="mx-auto flex max-w-md flex-col px-4 pt-6 pb-16 sm:pt-12 sm:pb-28">
        <div className="hero-copy text-center">
          <h1 className="font-serif text-[3rem] leading-[0.95] tracking-[-0.02em] sm:text-[3.8rem]">Sign in to Remora</h1>
          <p className="mt-4 text-[15.5px] font-medium opacity-95">Save jobs, get alerts and manage your membership. No password, just a link in your inbox.</p>
        </div>
        <PanelInset className="mt-8 p-5 sm:p-6">
          <LoginForm next={next} google={authProviders.google} />
        </PanelInset>
      </div>
    </ChartPanel>
  );
}
