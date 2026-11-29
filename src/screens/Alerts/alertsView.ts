/**
 * Pure logic for the Alerts screen. No React, no store access —
 * the screen passes data in, so every rule here is unit-testable.
 */
import type { Batch, LedgerEntry, Product } from '../../contracts/types';

const DAY_MS = 86_400_000;

// ---------- low stock ----------

export interface LowStockRow {
  product: Product;
  qty: number;
  minStock: number;
  /** How far below (or at) the minimum: minStock − qty, never negative. */
  shortfall: number;
}

/** Largest shortfall first; ties by name so the order is stable. */
export function buildLowStock(items: ReadonlyArray<{ product: Product; qty: number }>): LowStockRow[] {
  return items
    .map(({ product, qty }) => ({ product, qty, minStock: product.minStock, shortfall: Math.max(0, product.minStock - qty) }))
    .sort((a, b) => b.shortfall - a.shortfall || a.product.name.localeCompare(b.product.name));
}

// ---------- expiry ----------

export type ExpiryTone = 'red' | 'amber';

/** ≤ 2 days (or already expired) red, otherwise amber. */
export const expiryTone = (daysLeft: number): ExpiryTone => (daysLeft <= 2 ? 'red' : 'amber');

/** "Check return with supplier" hint for ≤ 3 days (including already expired). */
export const showReturnHint = (daysLeft: number): boolean => daysLeft <= 3;

export interface ExpiryBatchRow {
  batch: Batch;
  daysLeft: number;
  tone: ExpiryTone;
  returnHint: boolean;
}

export interface ExpiryGroup {
  product: Product;
  batches: ExpiryBatchRow[]; // soonest first
  soonest: number;
}

/**
 * Groups expiring batches by product. Groups sorted by their soonest batch, then name.
 * Batches without an expiry date or with qty 0 are dropped — expiry is never invented.
 */
export function groupExpiry(items: ReadonlyArray<{ product: Product; batch: Batch; daysLeft: number }>): ExpiryGroup[] {
  const byProduct = new Map<string, ExpiryGroup>();
  for (const { product, batch, daysLeft } of items) {
    if (!batch.expiryDate || batch.qty <= 0) continue;
    const row: ExpiryBatchRow = { batch, daysLeft, tone: expiryTone(daysLeft), returnHint: showReturnHint(daysLeft) };
    const g = byProduct.get(product.id);
    if (g) g.batches.push(row);
    else byProduct.set(product.id, { product, batches: [row], soonest: daysLeft });
  }
  const groups = [...byProduct.values()];
  for (const g of groups) {
    g.batches.sort((a, b) => a.daysLeft - b.daysLeft);
    g.soonest = g.batches[0].daysLeft;
  }
  return groups.sort((a, b) => a.soonest - b.soonest || a.product.name.localeCompare(b.product.name));
}

export const expiryBatchCount = (groups: ReadonlyArray<ExpiryGroup>) => groups.reduce((n, g) => n + g.batches.length, 0);

// ---------- slow-moving ----------

export const SLOW_MOVING_DAYS = 7;

export interface SlowRow {
  product: Product;
  qty: number;
  /** Whole days since the most recent counted sale; undefined = never sold. */
  daysSinceSale?: number;
}

/**
 * The slow-moving rule, in one place:
 *   stock > 0  AND  no counted sale in the last `windowDays` days.
 * A "counted sale" is a `sale` entry that has not been fully undone. Correction
 * entries are never treated as sales; a sale whose corrections bring it to 0 is skipped.
 *
 * `history` is the product's ledger (any order, any types).
 */
export function slowMovingInfo(
  qty: number,
  history: ReadonlyArray<LedgerEntry>,
  now: Date,
  windowDays = SLOW_MOVING_DAYS,
): { slow: boolean; daysSinceSale?: number } {
  if (qty <= 0) return { slow: false };
  const last = lastCountedSale(history);
  if (last === undefined) return { slow: true, daysSinceSale: undefined };
  const ageMs = now.getTime() - last;
  return { slow: ageMs > windowDays * DAY_MS, daysSinceSale: Math.max(0, Math.floor(ageMs / DAY_MS)) };
}

/** Timestamp (ms) of the newest sale that was not fully undone. */
export function lastCountedSale(history: ReadonlyArray<LedgerEntry>): number | undefined {
  const correctionTotal = new Map<string, number>();
  for (const e of history) {
    if (e.type === 'correction' && e.correctsEntryId) {
      correctionTotal.set(e.correctsEntryId, (correctionTotal.get(e.correctsEntryId) ?? 0) + e.qtyDelta);
    }
  }
  let newest: number | undefined;
  for (const e of history) {
    if (e.type !== 'sale') continue;
    if (e.qtyDelta + (correctionTotal.get(e.id) ?? 0) >= 0) continue; // fully undone
    const t = Date.parse(e.at);
    if (newest === undefined || t > newest) newest = t;
  }
  return newest;
}

/** Slow-moving products, longest-idle first (never-sold first). */
export function buildSlowMoving(
  products: ReadonlyArray<Product>,
  data: { stockOf: (id: string) => number; historyOf: (id: string) => ReadonlyArray<LedgerEntry> },
  now: Date,
  windowDays = SLOW_MOVING_DAYS,
): SlowRow[] {
  const rows: SlowRow[] = [];
  for (const product of products) {
    const qty = data.stockOf(product.id);
    if (qty <= 0) continue;
    const info = slowMovingInfo(qty, data.historyOf(product.id), now, windowDays);
    if (info.slow) rows.push({ product, qty, daysSinceSale: info.daysSinceSale });
  }
  const key = (r: SlowRow) => r.daysSinceSale ?? Number.POSITIVE_INFINITY;
  return rows.sort((a, b) => key(b) - key(a) || a.product.name.localeCompare(b.product.name));
}

// ---------- display helpers ----------

// Latin digits everywhere so dates match quantities and prices on screen.
const LOCALE = { mr: 'mr-IN-u-nu-latn', hi: 'hi-IN-u-nu-latn', hinglish: 'en-IN' } as const;

/** "2026-12-01" → "1 डिसें" (shop language). Parsed as a local calendar date. */
export function formatExpiryDate(iso: string, lang: keyof typeof LOCALE): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return new Date(y, m - 1, d).toLocaleDateString(LOCALE[lang], { day: 'numeric', month: 'short' });
}
