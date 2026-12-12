import { MCP_TOOLS } from "@/lib/agent-content";
import { Card } from "./ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/table";

/** The MCP tools and their free/premium limits, shared by /docs and /mcp. */
export function McpToolsTable() {
  return (
    <Card className="not-prose py-0">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Tool</TableHead>
            <TableHead>What it does</TableHead>
            <TableHead>Free</TableHead>
            <TableHead>Premium</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {MCP_TOOLS.map(([n, d, f, p]) => (
            <TableRow key={n} className="align-top">
              <TableCell className="font-mono text-xs">{n}</TableCell>
              <TableCell className="whitespace-normal">{d}</TableCell>
              <TableCell className="whitespace-normal text-muted-foreground">{f}</TableCell>
              <TableCell className="whitespace-normal">{p}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}
