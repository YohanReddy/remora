import { CampaignForm } from "@/components/admin-forms";
import { emailConfigured } from "@/lib/email";

export default function AdminCampaigns() {
  return (
    <div>
      <h1 className="text-xl font-semibold">Email campaigns</h1>
      <p className="mt-1 mb-6 text-sm text-muted-foreground">One-off announcements to your users. {emailConfigured ? "Sending via Resend." : "RESEND_API_KEY is not set — emails are only logged to the server console."}</p>
      <CampaignForm />
    </div>
  );
}
