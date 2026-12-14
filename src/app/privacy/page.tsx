import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import Link from "next/link";
import { ProsePage } from "@/components/prose-page";
import { LEGAL_NAME, SITE_NAME } from "@/lib/site";

export const metadata: Metadata = { title: "Privacy policy", description: "What data Remora collects, why, and your choices.", ...pageMeta("/privacy") };

export default function Privacy() {
  return (
    <ProsePage publicDock title="Privacy policy" updated="December 2026">
      <p>This policy explains what {SITE_NAME} collects when you use the site, why, and the choices you have. {SITE_NAME} is operated by {LEGAL_NAME}, which is responsible for this data.</p>
      <h2>Account data</h2>
      <ul>
        <li><b>Email and name</b> when you sign in by email link or Google, used to run your account and send the emails you ask for.</li>
        <li><b>Saved items, alerts, saved searches and recently viewed jobs</b>, stored so the features work.</li>
        <li><b>Resumes</b> you upload to the resume checker are processed in memory to produce your report. We store the score and findings, not the file. Premium AI reviews send the extracted text to our AI provider for that one request.</li>
      </ul>
      <h2>Payments</h2>
      <p>Payments are processed by our merchant of record, Dodo Payments, which collects your payment details directly. We receive subscription status, amounts and a customer reference - never your card number.</p>
      <h2>Usage data</h2>
      <p>We record searches, page views of jobs and companies, and daily activity, linked to your account if signed in, to improve search and show aggregate statistics. We don&apos;t sell personal data or use third-party advertising trackers.</p>
      <h2>Founder and company data</h2>
      <p>Startup profiles contain business information published by companies. Founder records contain only information the founder or company published publicly, with its source. If you are a founder and want your record corrected or removed, use the <Link href="/corrections">corrections form</Link>.</p>
      <h2>Email</h2>
      <p>Job alert emails contain a one-click unsubscribe link. Transactional email is delivered through Resend.</p>
      <h2>Cookies</h2>
      <p>We use a session cookie to keep you signed in, and local storage for UI preferences. No advertising cookies.</p>
      <h2>Retention and your rights</h2>
      <p>You can delete alerts, saved items and API keys yourself at any time. You can also download your data or delete your account under <Link href="/account/settings">Account → Settings</Link>; deletion is immediate, except payment records we must keep for tax purposes. For anything else under GDPR, India&apos;s DPDP Act or similar laws, contact us through the <Link href="/corrections">request form</Link>; we respond within 30 days.</p>
    </ProsePage>
  );
}
