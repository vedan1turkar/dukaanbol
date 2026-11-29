/**
 * Pure logic for the Product Detail screen. No React, no store access.
 */
import type { Batch, Lang, LedgerEntry, Product, Result } from '../../contracts/types';
import type { LabelKey } from './labels';

const DAY_MS = 86_400_000;

// ---------- which rows can be undone / edited ----------

/**
 * Seed (demo) history must never be undone or edited. The contract has no flag for it,
 * and `store.correct()` does not refuse seed rows, so the screen has to tell them apart.
 * Seed entries are created by src/seed/seed.ts with ids `l-<n>`; entries the store creates
 * have ids `l-<time36>-<seq36>`. Keep this in ONE place so it can switch to a contract
 * flag later (proposed in the PR).
 */
export const isSeedEntry = (e: Pick<LedgerEntry, 'id'>): boolean => /^l-\d+$/.test(e.id);

/** Sum of correction deltas per original entry id. */
export function correctionTotals(history: ReadonlyArray<LedgerEntry>): Map<string, number> {
  const m = new Map<string, number>();
  for (const e of history) {
    if (e.type === 'correction' && e.correctsEntryId) m.set(e.correctsEntryId, (m.get(e.correctsEntryId) ?? 0) + e.qtyDelta);
  }
  return m;
}

/** Original delta + its corrections. 0 means the entry was undone. */
export const effectiveDelta = (e: LedgerEntry, totals: Map<string, number>) => e.qtyDelta + (totals.get(e.id) ?? 0);

/**
 * Id of the entry `store.undoLast()` would reverse, mirroring the store's rule:
 * newest non-correction entry that is not already undone; seed history is never a target.
 * `allHistory` is the WHOLE ledger (undo is global, not per product), newest first.
 */
export function undoTargetId(allHistory: ReadonlyArray<LedgerEntry>): string | undefined {
  const totals = correctionTotals(allHistory);
  for (const e of allHistory) {
    if (e.type === 'correction') continue;
    if (isSeedEntry(e)) return undefined;
    if (effectiveDelta(e, totals) !== 0) return e.id;
  }
  return undefined;
}

/** Edit is offered on non-seed originals that are not undone. */
export const canEdit = (e: LedgerEntry, totals: Map<string, number>) =>
  e.type !== 'correction' && !isSeedEntry(e) && effectiveDelta(e, totals) !== 0;

// ---------- movements, corrections grouped under originals ----------

export interface MovementRow {
  entry: LedgerEntry;
  /** Corrections that point at this entry, oldest first. */
  corrections: LedgerEntry[];
  /** Signed delta after corrections (0 = undone). For orphan corrections, the correction's own delta. */
  effective: number;
}

/** `history` newest first (as store.getHistory returns). Output newest first. */
export function groupMovements(history: ReadonlyArray<LedgerEntry>): MovementRow[] {
  const originals = new Set(history.filter((e) => e.type !== 'correction').map((e) => e.id));
  const byOriginal = new Map<string, LedgerEntry[]>();
  const rows: MovementRow[] = [];
  for (const e of history) {
    if (e.type === 'correction' && e.correctsEntryId && originals.has(e.correctsEntryId)) {
      const list = byOriginal.get(e.correctsEntryId) ?? [];
      list.unshift(e); // history is newest first → unshift gives oldest first
      byOriginal.set(e.correctsEntryId, list);
    }
  }
  for (const e of history) {
    if (e.type === 'correction' && e.correctsEntryId && originals.has(e.correctsEntryId)) continue;
    const corrections = byOriginal.get(e.id) ?? [];
    rows.push({ entry: e, corrections, effective: e.qtyDelta + corrections.reduce((s, c) => s + c.qtyDelta, 0) });
  }
  return rows;
}

// ---------- 14-day sales series ----------

export interface SalesDay {
  date: string; // local YYYY-MM-DD
  qty: number;
}

export function localDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Last `days` local days ending today; undone/corrected sales are netted out on the sale's own day. */
export function salesSeries(history: ReadonlyArray<LedgerEntry>, now: Date, days = 14): SalesDay[] {
  const totals = correctionTotals(history);
  const out: SalesDay[] = [];
  const index = new Map<string, number>();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    index.set(localDate(d), out.length);
    out.push({ date: localDate(d), qty: 0 });
  }
  for (const e of history) {
    if (e.type !== 'sale') continue;
    const i = index.get(localDate(new Date(e.at)));
    if (i === undefined) continue;
    out[i].qty += Math.max(0, -effectiveDelta(e, totals));
  }
  return out;
}

// ---------- batches ----------

export type DayTone = 'red' | 'amber' | 'ok';

/** Days from today to an expiry date, on the same UTC calendar the store uses for alerts. */
export function daysUntil(expiryDate: string, now: Date): number {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.round((Date.parse(expiryDate + 'T00:00:00Z') - today) / DAY_MS);
}

/** ≤ 2 days (or expired) red, 3–7 amber, otherwise ok. */
export const dayTone = (days: number): DayTone => (days <= 2 ? 'red' : days <= 7 ? 'amber' : 'ok');

/** Soonest expiry first; batches without expiry last; ties by received date (oldest first). */
export function sortBatches(batches: ReadonlyArray<Batch>): Batch[] {
  return [...batches].sort((a, b) => {
    if (a.expiryDate && b.expiryDate && a.expiryDate !== b.expiryDate) return a.expiryDate < b.expiryDate ? -1 : 1;
    if (!!a.expiryDate !== !!b.expiryDate) return a.expiryDate ? -1 : 1;
    return a.receivedAt < b.receivedAt ? -1 : a.receivedAt > b.receivedAt ? 1 : 0;
  });
}

// ---------- status chip (same meaning as Inventory) ----------

export interface ProductStatus {
  low: boolean;
  expiringDays?: number;
  ok: boolean;
}

export function productStatus(
  product: Pick<Product, 'id' | 'minStock'>,
  stock: number,
  expiring: ReadonlyArray<{ product: { id: string }; daysLeft: number }>,
): ProductStatus {
  const low = stock <= product.minStock;
  let expiringDays: number | undefined;
  for (const e of expiring) {
    if (e.product.id === product.id && (expiringDays === undefined || e.daysLeft < expiringDays)) expiringDays = e.daysLeft;
  }
  return { low, expiringDays, ok: !low && expiringDays === undefined };
}

// ---------- form validation ----------

export type Parsed<T> = { ok: true; value: T } | { ok: false; error: LabelKey };

const WHOLE = /^\d+$/;
export const MAX_QTY = 9999;

/** Whole number, min..9999. Sale/arrival/damage use min 1; edit allows 0. */
export function validateQty(raw: string, min = 1): Parsed<number> {
  const v = raw.trim();
  if (!v) return { ok: false, error: 'errRequired' };
  if (!WHOLE.test(v)) return { ok: false, error: 'errWhole' };
  const n = Number(v);
  if (n < min || n > MAX_QTY) return { ok: false, error: min === 0 ? 'errWhole0' : 'errWhole' };
  return { ok: true, value: n };
}

/** Optional expiry: '' → undefined; otherwise YYYY-MM-DD not before `today` (local). */
export function validateExpiry(raw: string, today: string): Parsed<string | undefined> {
  const v = raw.trim();
  if (!v) return { ok: true, value: undefined };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v))) return { ok: false, error: 'errDate' };
  if (v < today) return { ok: false, error: 'errPastDate' };
  return { ok: true, value: v };
}

// ---------- confirm summaries ----------

export type Action = 'sale' | 'arrival' | 'damage';

export function confirmText(
  lang: Lang,
  a: { action: Action; qty: number; name: string; unit: string; expiryLabel?: string },
): string {
  const { qty, name, unit } = a;
  const exp = a.expiryLabel;
  switch (lang) {
    case 'mr':
      if (a.action === 'sale') return `${qty} ${name} ${unit} विकले, बरोबर?`;
      if (a.action === 'damage') return `${qty} ${name} ${unit} खराब झाले, बरोबर?`;
      return `${qty} ${name} ${unit} stock मध्ये add करू?${exp ? ` (Expiry ${exp})` : ''}`;
    case 'hi':
      if (a.action === 'sale') return `${qty} ${name} ${unit} बिके, सही?`;
      if (a.action === 'damage') return `${qty} ${name} ${unit} खराब हुए, सही?`;
      return `${qty} ${name} ${unit} stock में जोड़ें?${exp ? ` (Expiry ${exp})` : ''}`;
    case 'hinglish':
      if (a.action === 'sale') return `${qty} ${name} ${unit} bike, sahi?`;
      if (a.action === 'damage') return `${qty} ${name} ${unit} kharab hue, sahi?`;
      return `${qty} ${name} ${unit} stock mein add karein?${exp ? ` (Expiry ${exp})` : ''}`;
  }
}

export function editConfirmText(lang: Lang, a: { name: string; from: number; to: number; unit: string }): string {
  return {
    mr: `${a.name}: quantity ${a.from} वरून ${a.to} ${a.unit} करू?`,
    hi: `${a.name}: quantity ${a.from} से ${a.to} ${a.unit} करें?`,
    hinglish: `${a.name}: quantity ${a.from} se ${a.to} ${a.unit} karein?`,
  }[lang];
}

export function undoConfirmText(lang: Lang, a: { what: string }): string {
  return { mr: `मागचा update undo करू? (${a.what})`, hi: `पिछला update undo करें? (${a.what})`, hinglish: `Pichla update undo karein? (${a.what})` }[lang];
}

/** UI shows exactly the store's reason on failure — never a rewritten message. */
export function failureReason<T>(r: Result<T>): string | undefined {
  return r.ok ? undefined : r.reason;
}
