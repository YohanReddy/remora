import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import Link from "next/link";
import { McpToolsTable } from "@/components/mcp-tools-table";
import { ProsePage } from "@/components/prose-page";
import { MCP_URL } from "@/lib/agent-content";
import { SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: `${SITE_NAME} MCP server`,
  description: "Connect Claude, Cursor or any MCP client to Remora to search remote jobs, startups and founders from your AI assistant.",
  ...pageMeta("/mcp"),
};


export default function McpDocs() {
  const url = MCP_URL();
  return (
    <ProsePage title={`${SITE_NAME} MCP server`} intro="Remora runs a Model Context Protocol (MCP) server, so assistants like Claude and Cursor can search live remote jobs and startups for you.">
      <h2>Endpoint</h2>
      <pre>{url}</pre>
      <p>Streamable HTTP transport (the same endpoint is also served at <code>/api/mcp</code>). Works without a key on the free tier; add an API key to use your Premium limits.</p>
      <h2>Connect</h2>
      <p><b>Claude Code</b></p>
      <pre>{`claude mcp add --transport http remora ${url} --header "Authorization: Bearer rmr_YOUR_KEY"`}</pre>
      <p><b>Cursor / other clients</b> (<code>mcp.json</code>)</p>
      <pre>{JSON.stringify({ mcpServers: { remora: { url, headers: { Authorization: "Bearer rmr_YOUR_KEY" } } } }, null, 2)}</pre>
      <p>Create a key in <Link href="/account/settings">Account → Settings</Link>. Keys are shown once and stored hashed; revoke them any time.</p>
      <h2>Tools and limits</h2>
      <McpToolsTable />
      <p>Limits are enforced on the server per account. Premium limits are set by your <Link href="/pricing">plan</Link>. Data is the same live index as the website, including the expiry rules described on <Link href="/about">About</Link>.</p>
      <p>For the full API overview, including Markdown pages for agents, see the <Link href="/docs">{SITE_NAME} API docs</Link>.</p>
      <h2>Example prompts</h2>
      <ul>
        <li>&quot;Find senior Rust jobs I can do from India, posted this week.&quot;</li>
        <li>&quot;Which fintech startups in Germany are hiring remotely?&quot;</li>
        <li>&quot;Show me details and the apply link for the second job.&quot;</li>
      </ul>
    </ProsePage>
  );
}
