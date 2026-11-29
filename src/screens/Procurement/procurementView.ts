/**
 * Pure logic for the Procurement screen. No React, no store access.
 */
import type { Recommendation } from '../../contracts/types';
import type { LabelKey } from './labels';

const round2 = (n: number) => Math.round(n * 100) / 100;

// ---------- urgency chip ----------

export type UrgencyTier = 'high' | 'medium' | 'low';

/**
 * `Recommendation.urgency` is a numeric score (higher = more urgent), built in
 * src/domain/reorder.ts as importance × 10 + days-left bonus + low-stock / out-of-stock bonuses.
 * Tiers for the chip:
 *   ≥ 40  high   (most-important product with low stock, or any product out of stock)
 *   ≥ 30  medium
 *   else  low
 */
export const URGENCY_HIGH = 40;
export const URGENCY_MEDIUM = 30;

export const urgencyTier = (urgency: number): UrgencyTier =>
  urgency >= URGENCY_HIGH ? 'high' : urgency >= URGENCY_MEDIUM ? 'medium' : 'low';

/** Most urgent first; ties by productId (same tie-break as the domain). Returns a new array. */
export function sortByUrgency(recs: ReadonlyArray<Recommendation>): Recommendation[] {
  return [...recs].sort((a, b) => b.urgency - a.urgency || a.productId.localeCompare(b.productId));
}

// ---------- totals ----------

export interface KnownTotal {
  /** Sum of estimatedCost for lines whose cost is known. */
  total: number;
  /** Lines with no cost price — left out of `total`, never estimated. */
  unknownCount: number;
}

export function knownTotal(recs: ReadonlyArray<Pick<Recommendation, 'estimatedCost'>>): KnownTotal {
  let total = 0;
  let unknownCount = 0;
  for (const r of recs) {
    if (r.estimatedCost === undefined) unknownCount++;
    else total += r.estimatedCost;
  }
  return { total: round2(total), unknownCount };
}

// ---------- budget ----------

export type BudgetState = 'enough' | 'notEnough';

/** Compares the budget with the known total only (unknown-price lines can't be compared). */
export const budgetState = (budget: number, total: number): BudgetState => (budget >= total ? 'enough' : 'notEnough');

export type Parsed = { ok: true; value: number } | { ok: false; error: LabelKey };

const WHOLE = /^\d+$/;
export const MAX_BUDGET = 10_000_000;

/** Whole rupees > 0. Commas are allowed ("3,000"). */
export function validateBudget(raw: string): Parsed {
  const v = raw.trim().replace(/,/g, '');
  if (!v) return { ok: false, error: 'errBudgetRequired' };
  if (!WHOLE.test(v) || Number(v) <= 0 || Number(v) > MAX_BUDGET) return { ok: false, error: 'errBudgetWhole' };
  return { ok: true, value: Number(v) };
}

/** Initial text for the budget field: saved daily budget, or empty. */
export const initialBudgetText = (dailyBudget: number | undefined) =>
  dailyBudget !== undefined && Number.isFinite(dailyBudget) && dailyBudget > 0 ? String(dailyBudget) : '';

// ---------- display ----------

/** ₹ with Indian digit grouping, up to 2 decimals. */
export function rupees(n: number): string {
  const abs = Math.abs(n).toLocaleString('en-IN', { maximumFractionDigits: 2 });
  return n < 0 ? `−₹${abs}` : `₹${abs}`;
}
