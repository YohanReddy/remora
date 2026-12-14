import type { Metadata } from "next";
import Link from "next/link";
import { ProsePage } from "@/components/prose-page";
import { pageMeta } from "@/lib/seo";
import { CONTACT_EMAIL, POSTAL_ADDRESS, SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: "Contact",
  description: `How to reach ${SITE_NAME} about corrections, founder data, privacy requests, billing and the API.`,
  ...pageMeta("/contact"),
};

export default function Contact() {
  const addr = POSTAL_ADDRESS ? Object.values(POSTAL_ADDRESS).filter(Boolean).join(", ") : null;
  return (
    <ProsePage publicDock title={`Contact ${SITE_NAME}`} intro="Every message is read by a person. Pick the channel that fits and we'll get back to you.">
      {CONTACT_EMAIL && (
        <p>
          Email us at <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> for anything not covered below, including partnerships, press and questions about the data.
        </p>
      )}
      <h2>Corrections and removal</h2>
      <p>If a job, company profile or founder record is wrong, or you want founder details removed, use the <Link href="/corrections">corrections & removal form</Link>. It goes straight to our review queue, and removed founder records are not re-added. Job listings mirror the company&apos;s own job board, so closing a role there removes it here within hours.</p>
      <h2>Privacy and data requests</h2>
      <p>To export or delete your account, or to exercise rights under GDPR, India&apos;s DPDP Act or similar laws, send a request through the <Link href="/corrections">request form</Link>. We respond within 30 days. The <Link href="/privacy">privacy policy</Link> explains what we collect and why.</p>
      <h2>Billing</h2>
      <p>Manage or cancel your plan from <Link href="/account/billing">Account → Billing</Link>; you keep access until the end of the period you paid for. Payments are handled by our merchant of record, Dodo Payments.</p>
      <h2>API and MCP</h2>
      <p>Developers and agents can start with the <Link href="/docs">{SITE_NAME} API docs</Link> and the <Link href="/mcp">MCP server</Link> setup guide.</p>
      {addr && (
        <>
          <h2>Address</h2>
          <p>{addr}</p>
        </>
      )}
    </ProsePage>
  );
}
