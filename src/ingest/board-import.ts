/**
 * Board-first import: register job boards found outside our company list (e.g. ATS URLs in Common Crawl).
 * Every board passes a quality gate first. Boards that look like agencies or mislabel everything as remote are
 * registered disabled, with a hold reason, and their company hidden, until an admin approves them.
 */
import { and, eq } from "drizzle-orm";
import { db, t } from "@/db";
import { ADAPTERS, type SourceType } from "./adapters";
import { FetchError, pool } from "./http";
import { cleanCompanyName, normalizePosting, normalizeTitle, slugify, type RawPosting } from "./normalize";

export type GateInput = { companyName: string | null; token: string; postings: RawPosting[] };
export type GateStats = { postings: number; remote: number; remoteShare: number; distinctTitleShare: number };
export type GateVerdict = { action: "import" | "hold" | "skip"; reason: string | null; stats: GateStats };

/** Names that say the board belongs to a recruiter or agency, not the employer. Held for review, not dropped: some are fine. */
export const AGENCY_NAME =
  /\b(staffing|recruit(?:ers?|ing|ment)|headhunt\w*|agency|agencies|manpower|placements?|outsourcing|employment (?:services|solutions|agency)|talent (?:partners|solutions|acquisition|group|network))\b/i;

export const GATE = {
  /** A board needs at least this many postings we would publish (we keep remote and hybrid roles only). */
  minRemote: 1,
  /** Boards this large with nearly everything flagged remote: the employer's flag is usually wrong (home care, field sales). */
  allRemoteMinPostings: 100,
  allRemoteShare: 0.9,
  /** Many postings, few distinct titles: the same ad repeated per city, typical of agencies and job farms. */
  repeatMinPostings: 30,
  repeatMaxDistinctShare: 0.25,
  /** Larger than nearly any single employer's remote-friendly board. */
  hugeBoard: 1000,
};

export function assessBoard({ companyName, token, postings }: GateInput, gate = GATE): GateVerdict {
  let remote = 0;
  const titles = new Set<string>();
  for (const p of postings) {
    titles.add(normalizeTitle(p.title).toLowerCase());
    try {
      if (normalizePosting(p).remoteType !== "onsite") remote++;
    } catch {
      /* an invalid posting is rejected at publish time anyway */
    }
  }
  const n = postings.length;
  const stats: GateStats = {
    postings: n,
    remote,
    remoteShare: n ? remote / n : 0,
    distinctTitleShare: n ? titles.size / n : 0,
  };
  const v = (action: GateVerdict["action"], reason: string | null): GateVerdict => ({ action, reason, stats });

  if (!n) return v("skip", "empty board");
  if (remote < gate.minRemote) return v("skip", "no remote or hybrid roles");
  const name = `${companyName ?? ""} ${token.replace(/[-_.]+/g, " ")}`;
  const agency = name.match(AGENCY_NAME);
  if (agency) return v("hold", `name suggests a recruiter or agency ("${agency[0]}")`);
  if (n >= gate.hugeBoard) return v("hold", `very large board (${n} postings)`);
  if (n >= gate.allRemoteMinPostings && stats.remoteShare >= gate.allRemoteShare)
    return v("hold", `${remote} of ${n} postings flagged remote`);
  if (n >= gate.repeatMinPostings && stats.distinctTitleShare < gate.repeatMaxDistinctShare)
    return v("hold", `${titles.size} distinct titles across ${n} postings`);
  return v("import", null);
}

export type ImportCandidate = { type: SourceType; token: string };
export type ImportRow = ImportCandidate & {
  outcome: "imported" | "held" | "attached" | "skipped" | "failed";
  reason: string | null;
  company: string | null;
  stats?: GateStats;
  /** The board doesn't state a company name (Lever), so it was made from the slug. Worth a look in admin. */
  nameFromToken?: boolean;
  sourceId?: number;
};

const titleCase = (token: string) => token.replace(/[-_.]+/g, " ").trim().replace(/\b\w/g, (m) => m.toUpperCase());
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/**
 * Probe each candidate board, gate it, and register it. `dryRun` probes and gates but writes nothing.
 * A board whose company we already know (same slug, same board-stated name, no board yet) is attached to that company.
 * A board whose name matches a company that already has a different board is skipped, to avoid duplicates.
 */
export async function importBoards(
  candidates: ImportCandidate[],
  { dryRun = false, concurrency = 4, gate = GATE, onRow }: { dryRun?: boolean; concurrency?: number; gate?: typeof GATE; onRow?: (r: ImportRow) => void } = {},
): Promise<{ rows: ImportRow[]; counts: Record<ImportRow["outcome"], number> }> {
  const known = new Set((await db.select({ type: t.sources.type, token: t.sources.token }).from(t.sources)).map((s) => `${s.type}:${s.token.toLowerCase()}`));
  const seen = new Set<string>();
  const rows: ImportRow[] = [];
  const claimedSlugs = new Set<string>(); // slugs taken earlier in this run, so two new boards can't race for one

  const push = (r: ImportRow) => {
    rows.push(r);
    onRow?.(r);
  };

  await pool(candidates, concurrency, async (c) => {
    const key = `${c.type}:${c.token.toLowerCase()}`;
    if (known.has(key) || seen.has(key)) return push({ ...c, outcome: "skipped", reason: "already a source", company: null });
    seen.add(key);
    const adapter = ADAPTERS[c.type];
    if (!adapter) return push({ ...c, outcome: "failed", reason: `unknown adapter ${c.type}`, company: null });

    let board: Awaited<ReturnType<typeof adapter.fetchBoard>>;
    try {
      board = await adapter.fetchBoard(c.token, { probe: true });
    } catch (e) {
      const gone = e instanceof FetchError && !e.retriable;
      return push({ ...c, outcome: gone ? "skipped" : "failed", reason: gone ? "board not found" : (e as Error).message.slice(0, 200), company: null });
    }

    const verdict = assessBoard({ companyName: board.companyName, token: c.token, postings: board.postings }, gate);
    const boardName = board.companyName ? cleanCompanyName(board.companyName) || null : null;
    const name = (boardName || titleCase(c.token)).slice(0, 120);
    const base = { ...c, company: name, nameFromToken: !boardName, stats: verdict.stats };
    if (verdict.action === "skip") return push({ ...base, outcome: "skipped", reason: verdict.reason });

    const slug = slugify(name);
    if (!slug) return push({ ...base, outcome: "skipped", reason: "no usable company name" });
    if (claimedSlugs.has(slug)) return push({ ...base, outcome: "skipped", reason: "another board in this run has the same company name" });
    claimedSlugs.add(slug);

    const existing = await db.query.companies.findFirst({ where: eq(t.companies.slug, slug) });
    // Attach only on a name the board itself states: a name guessed from the slug ("ben") is too weak to merge on.
    if (existing && (existing.atsType || !boardName || norm(existing.name) !== norm(name)))
      return push({
        ...base,
        outcome: "skipped",
        reason: existing.atsType ? `company already has a ${existing.atsType} board` : `name clash with "${existing.name}"${boardName ? "" : " (name guessed from slug)"}`,
      });

    const held = verdict.action === "hold";
    const outcome: ImportRow["outcome"] = held ? "held" : existing ? "attached" : "imported";
    if (dryRun) return push({ ...base, outcome, reason: verdict.reason });

    const sourceId = await db.transaction(async (tx) => {
      const boardFields = { atsType: c.type, atsToken: c.token, atsCheckedAt: new Date(), careersUrl: adapter.boardUrl(c.token) };
      let companyId = existing?.id;
      if (companyId) {
        await tx.update(t.companies).set({ ...boardFields, updatedAt: new Date() }).where(eq(t.companies.id, companyId));
      } else {
        [{ id: companyId }] = await tx
          .insert(t.companies)
          .values({ slug, name, source: "ats", sourceRef: `${c.type}:${c.token}`, status: held ? "review" : "active", ...boardFields })
          .returning({ id: t.companies.id });
      }
      const [src] = await tx
        .insert(t.sources)
        .values({ type: c.type, token: c.token, companyId, enabled: !held, holdReason: held ? verdict.reason : null })
        .onConflictDoNothing()
        .returning({ id: t.sources.id });
      return src?.id;
    });
    push({ ...base, outcome, reason: verdict.reason, sourceId });
  });

  const counts = { imported: 0, held: 0, attached: 0, skipped: 0, failed: 0 };
  for (const r of rows) counts[r.outcome]++;
  return { rows, counts };
}

/** Admin decision on a held board: approve publishes it on the next ingestion run; reject keeps it off for good. */
export async function reviewHeldSource(sourceId: number, approve: boolean) {
  const src = await db.query.sources.findFirst({ where: eq(t.sources.id, sourceId) });
  if (!src?.holdReason) throw new Error("This source is not held for review");
  await db.transaction(async (tx) => {
    await tx
      .update(t.sources)
      .set(approve ? { enabled: true, holdReason: null, consecutiveFailures: 0 } : { enabled: false, holdReason: `rejected: ${src.holdReason}` })
      .where(eq(t.sources.id, sourceId));
    if (src.companyId)
      await tx
        .update(t.companies)
        .set({ status: approve ? "active" : "inactive", updatedAt: new Date() })
        .where(and(eq(t.companies.id, src.companyId), eq(t.companies.status, "review")));
  });
}
