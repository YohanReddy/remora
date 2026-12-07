import type { Metadata } from "next";
import Link from "next/link";
import { ProsePage } from "@/components/prose-page";
import { MCP_TOOLS, MCP_URL, WHEN_NOT_TO_USE, WHEN_TO_USE } from "@/lib/agent-content";
import { pageMeta } from "@/lib/seo";
import { absUrl, SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: `${SITE_NAME} API docs`,
  description: `${SITE_NAME} API documentation: search remote jobs, startups and founders over MCP, with Markdown versions of every page for agents.`,
  ...pageMeta("/docs"),
};

export default function Docs() {
  const url = MCP_URL();
  return (
    <ProsePage title={`${SITE_NAME} API docs`} intro={`The ${SITE_NAME} API gives agents and developers the same live index of remote jobs and startups as the website, served as an MCP server and as Markdown pages.`}>
      <h2>When to use {SITE_NAME}</h2>
      <ul>{WHEN_TO_USE.map((w) => <li key={w}>{w}</li>)}</ul>
      <p>Not a fit:</p>
      <ul>{WHEN_NOT_TO_USE.map((w) => <li key={w}>{w}</li>)}</ul>
      <h2>MCP API</h2>
      <p>Endpoint, using the MCP Streamable HTTP transport (JSON-RPC 2.0):</p>
      <pre>{url}</pre>
      <p>Authentication is optional. Without a key you get the free tier; send <code>Authorization: Bearer rmr_…</code> with a key from <Link href="/account/settings">Account → Settings</Link> for Premium limits. Setup for Claude, Cursor and other clients is on the <Link href="/mcp">{SITE_NAME} MCP server</Link> page.</p>
      <div className="overflow-x-auto rounded-xl surface">
        <table className="w-full text-sm">
          <thead className="text-left"><tr className="border-b"><th className="px-3 py-2.5 font-medium">Tool</th><th className="px-3 py-2.5 font-medium">What it does</th><th className="px-3 py-2.5 font-medium">Free</th><th className="px-3 py-2.5 font-medium">Premium</th></tr></thead>
          <tbody>{MCP_TOOLS.map(([n, d, f, p]) => <tr key={n} className="border-t align-top"><td className="px-3 py-2.5 font-mono text-xs">{n}</td><td className="px-3 py-2.5">{d}</td><td className="px-3 py-2.5 text-muted-foreground">{f}</td><td className="px-3 py-2.5">{p}</td></tr>)}</tbody>
        </table>
      </div>
      <h2>Markdown pages</h2>
      <p>Request a page with <code>Accept: text/markdown</code> to get Markdown instead of HTML (<code>Content-Type: text/markdown</code>, <code>Vary: Accept</code>). This works for the homepage, job pages, company profiles, About, Docs, MCP and Contact. Unknown paths return a Markdown 404.</p>
      <pre>{`curl -H 'Accept: text/markdown' ${absUrl("/")}`}</pre>
      <h2>Machine-readable files</h2>
      <ul>
        <li><a href="/llms.txt">llms.txt</a> — what {SITE_NAME} is, when to use it and how to call it.</li>
        <li><a href="/mcp/server-card">MCP Server Card</a> (also at <code>/.well-known/mcp/server-card.json</code>).</li>
        <li><a href="/.well-known/api-catalog">API catalog</a> (RFC 9727), <a href="/.well-known/ai-catalog.json">AI catalog</a> and <a href="/.well-known/ard.json">ARD manifest</a>.</li>
        <li><a href="/.well-known/agent-skills/index.json">Agent Skills index</a> with a SKILL.md for searching {SITE_NAME}.</li>
        <li>Agent search: <code>GET /.well-known/search?q=&lt;query&gt;</code> returns Markdown results.</li>
        <li><a href="/api/health">Health</a> status endpoint.</li>
        <li><a href="/robots.txt">robots.txt</a> and the sitemaps it lists.</li>
      </ul>
      <p>Data is the same live index as the website, including the freshness and expiry rules on <Link href="/about">About</Link>. Questions: <Link href="/contact">Contact</Link>.</p>
    </ProsePage>
  );
}
