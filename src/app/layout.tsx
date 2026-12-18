import type { Metadata, Viewport } from "next";
import { Geist_Mono, Instrument_Serif, Schibsted_Grotesk } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { ActivePing } from "@/components/active-ping";
import { SiteFooter } from "@/components/site-footer";
import { FooterGate } from "@/components/footer-gate";
import { ThemeProvider } from "@/components/theme-provider";
import Script from "next/script";
import { agentSearchMeta } from "@/lib/discovery";
import { OG_BASE } from "@/lib/seo";
import { SITE_DESCRIPTION, SITE_NAME, SITE_TAGLINE, SITE_URL } from "@/lib/site";
import "./globals.css";

const sans = Schibsted_Grotesk({ variable: "--font-sans", subsets: ["latin"] });
const mono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
// Display serif for the landing headline and its printed numerals.
const serif = Instrument_Serif({ variable: "--font-serif", subsets: ["latin"], weight: "400" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${SITE_NAME} - ${SITE_TAGLINE}`, template: `%s · ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  // Static files in public/, served by Cloudflare's asset layer without running the Worker.
  icons: { icon: { url: "/icon.png", type: "image/png", sizes: "512x512" }, apple: "/apple-icon.png" },
  // No canonical here: it would be inherited by every page that doesn't set its own.
  openGraph: OG_BASE,
  twitter: { card: "summary_large_image" },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 } },
  formatDetection: { telephone: false, email: false, address: false },
  // Cloudflare "Search for Agents": advertise the site search endpoint to agents.
  other: Object.fromEntries(Object.entries(agentSearchMeta()).map(([k, v]) => [`agent:${k}`, v])),
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fdfaf7" },
    { media: "(prefers-color-scheme: dark)", color: "#0f1218" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable} ${serif.variable} h-full`} suppressHydrationWarning>
      <body className="flex min-h-full flex-col">
        <ThemeProvider>
          <main className="flex-1">{children}</main>
          <FooterGate>
            <SiteFooter />
          </FooterGate>
          <Toaster position="bottom-center" />
          <ActivePing />
          {/* WebMCP: registers read-only Remora tools with in-browser agents (document.modelContext). No-op elsewhere. */}
          <Script src="/api/mcp?webmcp-script" strategy="afterInteractive" />
        </ThemeProvider>
      </body>
    </html>
  );
}
