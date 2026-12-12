import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Table as UITable, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/table";

export function Stat({ label, value, sub }: { label: string; value: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <Card size="sm" className="gap-1">
      <CardHeader>
        <CardTitle className="text-xs font-normal text-muted-foreground">{label}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="tabular text-2xl font-semibold">{value}</div>
        {sub && <div className="mt-0.5 text-xs text-muted-foreground">{sub}</div>}
      </CardContent>
    </Card>
  );
}

export function Table({ head, rows, empty = "Nothing here yet." }: { head: string[]; rows: React.ReactNode[][]; empty?: string }) {
  return (
    <div className="rounded-xl border">
      <UITable>
        <TableHeader className="bg-subtle">
          <TableRow>{head.map((h, i) => <TableHead key={i} className="text-xs text-muted-foreground">{h}</TableHead>)}</TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r, i) => (
            <TableRow key={i}>{r.map((c, j) => <TableCell key={j} className="align-top whitespace-normal">{c}</TableCell>)}</TableRow>
          ))}
          {!rows.length && <TableRow><TableCell colSpan={head.length} className="py-6 text-center text-muted-foreground">{empty}</TableCell></TableRow>}
        </TableBody>
      </UITable>
    </div>
  );
}

export function H({ children }: { children: React.ReactNode }) {
  return <h2 className="mt-8 mb-3 text-base font-semibold">{children}</h2>;
}
