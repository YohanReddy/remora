import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { CorrectionForm } from "@/components/correction-form";
import { ProsePage } from "@/components/prose-page";

export const metadata: Metadata = {
  title: "Corrections & removal requests",
  description: "Ask Remora to correct company or job information, remove founder details, or add a missing company.",
  ...pageMeta("/corrections"),
};

export default async function Corrections({ searchParams }: PageProps<"/corrections">) {
  const sp = await searchParams;
  const company = typeof sp.company === "string" ? sp.company.slice(0, 120) : undefined;
  const kind = typeof sp.kind === "string" ? sp.kind : undefined;
  return (
    <ProsePage title="Corrections & removal" intro="Founders and companies can ask us to fix or remove information at any time. Requests are reviewed by a person.">
      <ul>
        <li><b>Founder removal</b> hides the founder record and its contact details immediately once verified, and it won&apos;t be re-added.</li>
        <li><b>Job listings</b> mirror the company&apos;s own job board; removing a role there removes it here within hours.</li>
        <li>We may ask you to confirm from an address at the company&apos;s domain.</li>
      </ul>
      <div className="pt-4"><CorrectionForm company={company} kind={kind} /></div>
    </ProsePage>
  );
}
