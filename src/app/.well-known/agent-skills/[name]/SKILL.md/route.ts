import { DISCOVERY_CORS, SKILL_NAME, skillMd } from "@/lib/discovery";

/** SKILL.md files listed in the agent-skills index; bytes match the index digest. */
async function handler(req: Request, { params }: RouteContext<"/.well-known/agent-skills/[name]/SKILL.md">) {
  const { name } = await params;
  if (name !== SKILL_NAME) return new Response("Not found\n", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  const body = skillMd();
  return new Response(req.method === "HEAD" ? null : body, {
    headers: { "Content-Type": "text/markdown; charset=utf-8", "Cache-Control": "public, max-age=3600", ...DISCOVERY_CORS },
  });
}
export { handler as GET, handler as HEAD };
