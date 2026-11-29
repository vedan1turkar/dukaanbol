/**
 * Pure logic for the History screen (read-only audit trail). No React, no store access.
 * Nothing here hides, merges away or invents ledger data: every entry the store returns
 * is shown either as a top-level row or indented under the entry it corrects.
 */
import type { ApprovedPO, LedgerEntry } from '../../contracts/types';

// ---------- tabs ----------

export type Tab = 'all' | 'sale' | 'arrival' | 'correction' | 'orders';
export const TABS: Tab[] = ['all', 'sale', 'arrival', 'correction', 'orders'];

// ---------- movement rows ----------

/** An original entry with the corrections that point at it (oldest first). */
export interface EntryRow {
  kind: 'entry';
  entry: LedgerEntry;
  corrections: LedgerEntry[];
  /** Signed delta after corrections; equals entry.qtyDelta when there are none. */
  net: number;
}

/** Corrections tab: one correction, with the entry it corrects when that can be found. */
export interface CorrectionRow {
  kind: 'correction';
  entry: LedgerEntry;
  original?: LedgerEntry;
}

export type Row = EntryRow | CorrectionRow;

/**
 * `history` is newest first (as `store.getHistory()` returns it). Output keeps that order,
 * placed by each top-level entry's own time.
 *
 * A correction is matched to its original by `correctsEntryId === original.id`.
 * - all:        originals (incl. damage) with their corrections nested; orphan corrections stay top-level
 * - sale/arrival: originals of that type with their corrections nested; no correction at top level
 * - correction: every correction as its own row, with its original when found
 * - orders:     no movement rows
 */
export function rowsForTab(history: ReadonlyArray<LedgerEntry>, tab: Tab): Row[] {
  return byTimeDesc(buildRows(history, tab));
}

/**
 * Newest first by `at`. `getHistory()` is newest first by ledger position, which is not
 * time order for the seed (it is written product by product). Stable: equal times keep
 * the store's order.
 */
function byTimeDesc(rows: Row[]): Row[] {
  return rows
    .map((r, i) => ({ r, i, t: Date.parse(r.entry.at) }))
    .sort((a, b) => b.t - a.t || a.i - b.i)
    .map((x) => x.r);
}

function buildRows(history: ReadonlyArray<LedgerEntry>, tab: Tab): Row[] {
  if (tab === 'orders') return [];
  const byId = new Map(history.map((e) => [e.id, e]));

  if (tab === 'correction') {
    return history
      .filter((e) => e.type === 'correction')
      .map((e) => {
        const original = e.correctsEntryId ? byId.get(e.correctsEntryId) : undefined;
        return { kind: 'correction', entry: e, original: original && original.type !== 'correction' ? original : undefined };
      });
  }

  const isNested = (e: LedgerEntry) => {
    if (e.type !== 'correction' || !e.correctsEntryId) return false;
    const o = byId.get(e.correctsEntryId);
    return !!o && o.type !== 'correction';
  };
  const nested = new Map<string, LedgerEntry[]>();
  for (const e of history) {
    if (!isNested(e)) continue;
    const list = nested.get(e.correctsEntryId!) ?? [];
    list.unshift(e); // newest-first input → oldest-first list
    nested.set(e.correctsEntryId!, list);
  }

  const rows: Row[] = [];
  for (const e of history) {
    if (isNested(e)) continue;
    if (tab !== 'all' && e.type !== tab) continue; // sale/arrival tabs: no damage, no orphan corrections
    const corrections = nested.get(e.id) ?? [];
    rows.push({ kind: 'entry', entry: e, corrections, net: e.qtyDelta + corrections.reduce((s, c) => s + c.qtyDelta, 0) });
  }
  return rows;
}

/** Number of ledger entries a row represents (for "nothing hidden" checks). */
export const entriesIn = (rows: ReadonlyArray<Row>) => rows.reduce((n, r) => n + 1 + (r.kind === 'entry' ? r.corrections.length : 0), 0);

// ---------- net effect ----------

export interface NetEffect {
  from: number;
  to: number;
  undone: boolean;
}

/** For a corrected entry: quantities as the owner thinks of them ("10 → 12"; undo is "10 → 0"). */
export function netEffect(row: Pick<EntryRow, 'entry' | 'corrections' | 'net'>): NetEffect | undefined {
  if (row.corrections.length === 0) return undefined;
  return { from: Math.abs(row.entry.qtyDelta), to: Math.abs(row.net), undone: row.net === 0 };
}

export const netEffectText = (n: NetEffect) => `${n.from} → ${n.to}`;

// ---------- day grouping ----------

export function localDay(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export type DayLabel = { kind: 'today' } | { kind: 'yesterday' } | { kind: 'date'; date: string };

export function dayLabel(day: string, now: Date): DayLabel {
  if (day === localDay(now)) return { kind: 'today' };
  if (day === localDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1))) return { kind: 'yesterday' };
  return { kind: 'date', date: day };
}

export interface DayGroup<T> {
  day: string; // local YYYY-MM-DD
  label: DayLabel;
  rows: T[];
}

/** Consecutive rows on the same local day share a heading. Input order is kept. */
export function groupByDay<T extends { entry: { at: string } }>(rows: ReadonlyArray<T>, now: Date): DayGroup<T>[] {
  const out: DayGroup<T>[] = [];
  for (const r of rows) {
    const day = localDay(new Date(r.entry.at));
    const last = out[out.length - 1];
    if (last && last.day === day) last.rows.push(r);
    else out.push({ day, label: dayLabel(day, now), rows: [r] });
  }
  return out;
}

// ---------- pagination ----------

export const PAGE_SIZE = 50;

export function paginate<T>(rows: ReadonlyArray<T>, shown: number): { visible: T[]; remaining: number } {
  const visible = rows.slice(0, Math.max(0, shown));
  return { visible, remaining: rows.length - visible.length };
}

// ---------- approved orders ----------

export const APPROVED_STATUS_EN = 'Approved, not sent to distributor (prototype)';

export interface POSummary {
  id: string;
  approvedAt: string;
  total: number;
  budget: number;
  supplierCount: number;
  lineCount: number;
  /** Lines with no unit price — shown as "price unknown", never estimated. */
  unknownPriceLines: number;
  deferredCount: number;
  status: ApprovedPO['status'];
  statusEn: string;
}

export function poSummary(po: ApprovedPO): POSummary {
  const lines = po.bySupplier.flatMap((g) => g.lines);
  return {
    id: po.id,
    approvedAt: po.approvedAt,
    total: po.total,
    budget: po.budget,
    supplierCount: po.bySupplier.length,
    lineCount: lines.length,
    unknownPriceLines: lines.filter((l) => l.unitCost === undefined).length,
    deferredCount: po.deferred.length,
    status: po.status,
    statusEn: APPROVED_STATUS_EN,
  };
}

/** Newest approval first. Returns a new array. */
export const sortPOs = (pos: ReadonlyArray<ApprovedPO>) => [...pos].sort((a, b) => (a.approvedAt < b.approvedAt ? 1 : a.approvedAt > b.approvedAt ? -1 : 0));

// ---------- formatting ----------

export const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');

export function rupees(n: number): string {
  const abs = Math.abs(n).toLocaleString('en-IN', { maximumFractionDigits: 2 });
  return n < 0 ? `−₹${abs}` : `₹${abs}`;
}
