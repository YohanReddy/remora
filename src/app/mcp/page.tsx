import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import Link from "next/link";
import { ProsePage } from "@/components/prose-page";
import { absUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "Use Remora with AI assistants (MCP)",
  description: "Connect Claude, Cursor or any MCP client to Remora to search remote jobs, startups and founders from your AI assistant.",
  ...pageMeta("/mcp"),
};

const TOOLS = [
  ["search_jobs", "Search active remote jobs by keywords, country you live in, category or worldwide.", "5 results", "15 per page, paginated"],
  ["get_job_details", "Full details for a job id, including skills, salary and last-verified time.", "Preview description", "Full description + apply link"],
  ["search_startups", "Search startups by name/keywords, country, industry and hiring status.", "6 results", "20 per page"],
  ["get_company_details", "Company profile by slug.", "Public profile", "Careers page, LinkedIn, founders"],
  ["search_founders", "Founders and published/verified contacts for up to 10 companies.", "—", "50 companies / day"],
];

export default function McpDocs() {
  const url = absUrl("/api/mcp");
  return (
    <ProsePage title="Use Remora from your AI assistant" intro="Remora runs a Model Context Protocol (MCP) server, so assistants like Claude and Cursor can search live remote jobs and startups for you.">
      <h2>Endpoint</h2>
      <pre>{url}</pre>
      <p>Streamable HTTP transport. Works without a key on the free tier; add an API key to use your Premium limits.</p>
      <h2>Connect</h2>
      <p><b>Claude Code</b></p>
      <pre>{`claude mcp add --transport http remora ${url} --header "Authorization: Bearer rmr_YOUR_KEY"`}</pre>
      <p><b>Cursor / other clients</b> (<code>mcp.json</code>)</p>
      <pre>{JSON.stringify({ mcpServers: { remora: { url, headers: { Authorization: "Bearer rmr_YOUR_KEY" } } } }, null, 2)}</pre>
      <p>Create a key in <Link href="/account/settings">Account → Settings</Link>. Keys are shown once and stored hashed; revoke them any time.</p>
      <h2>Tools and limits</h2>
      <div className="overflow-x-auto rounded-xl surface">
        <table className="w-full text-sm">
          <thead className="text-left"><tr className="border-b"><th className="px-3 py-2.5 font-medium">Tool</th><th className="px-3 py-2.5 font-medium">What it does</th><th className="px-3 py-2.5 font-medium">Free</th><th className="px-3 py-2.5 font-medium">Premium</th></tr></thead>
          <tbody>{TOOLS.map(([n, d, f, p]) => <tr key={n} className="border-t align-top"><td className="px-3 py-2.5 font-mono text-xs">{n}</td><td className="px-3 py-2.5">{d}</td><td className="px-3 py-2.5 text-muted-foreground">{f}</td><td className="px-3 py-2.5">{p}</td></tr>)}</tbody>
        </table>
      </div>
      <p>Limits are enforced on the server per account. Premium limits are set by your <Link href="/pricing">plan</Link>. Data is the same live index as the website, including the expiry rules described on <Link href="/about">About</Link>.</p>
      <h2>Example prompts</h2>
      <ul>
        <li>&quot;Find senior Rust jobs I can do from India, posted this week.&quot;</li>
        <li>&quot;Which fintech startups in Germany are hiring remotely?&quot;</li>
        <li>&quot;Show me details and the apply link for the second job.&quot;</li>
      </ul>
    </ProsePage>
  );
}
