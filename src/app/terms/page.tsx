import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import Link from "next/link";
import { ProsePage } from "@/components/prose-page";
import { LEGAL_NAME, SITE_NAME } from "@/lib/site";

export const metadata: Metadata = { title: "Terms of service", description: "The terms for using Remora and Remora Premium.", ...pageMeta("/terms") };

export default function Terms() {
  return (
    <ProsePage publicDock title="Terms of service" updated="December 2026">
      <p>{SITE_NAME} is operated by {LEGAL_NAME} (&quot;we&quot;, &quot;us&quot;). By using {SITE_NAME} you agree to these terms.</p>
      <h2>The service</h2>
      <p>{SITE_NAME} indexes job postings and company information published by third parties. We don&apos;t employ anyone through the site, aren&apos;t party to any application, and can&apos;t guarantee that a posting is accurate, still open, or that you are eligible for it. Always confirm details with the employer.</p>
      <h2>Accounts</h2>
      <p>You&apos;re responsible for activity on your account and for keeping API keys secret. One person per account.</p>
      <h2>Premium subscriptions</h2>
      <ul>
        <li>Premium is billed weekly, monthly or quarterly through our merchant of record, Dodo Payments, and renews automatically until cancelled.</li>
        <li>You can cancel at any time from <Link href="/account/billing">Billing</Link>. You keep Premium until the end of the period you paid for; we don&apos;t pro-rate partial periods.</li>
        <li>If a renewal payment fails, access continues for a short grace period while payment is retried, then pauses.</li>
        <li>Prices may change for future periods; we&apos;ll tell you before a change affects your renewal.</li>
        <li>Payments are non-refundable, including for unused time in a period you cancel. We refund only a duplicate charge, a charge made after you cancelled, or where the law requires it. <Link href="/contact">Contact us</Link> within 7 days of the charge.</li>
        <li>If a payment is refunded or disputed with your bank, Premium on that subscription ends straight away.</li>
      </ul>
      <h2>Acceptable use</h2>
      <p>Don&apos;t scrape or bulk-download the site, resell our data, circumvent usage limits, share accounts, or use founder information for spam or harassment. Contacting founders must comply with anti-spam law (e.g. CAN-SPAM, GDPR/PECR). We may suspend accounts that break these rules. Programmatic access is available through our MCP server within its limits.</p>
      <h2>Content</h2>
      <p>Job postings and company descriptions belong to their respective owners. Corrections and removals can be requested <Link href="/corrections">here</Link>.</p>
      <h2>Liability</h2>
      <p>The service is provided &quot;as is&quot;. To the extent permitted by law, our total liability is limited to the amount you paid us in the 3 months before the claim.</p>
    </ProsePage>
  );
}
