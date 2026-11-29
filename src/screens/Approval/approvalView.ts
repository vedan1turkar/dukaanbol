/**
 * Pure logic for the Approval screen. No React, no store access.
 * All money maths for owner edits lives here so it can be unit-tested.
 */
import type { POLine, PurchaseOrderDraft } from '../../contracts/types';
import type { LabelKey } from './labels';

/** Owner edits: productId → new quantity. */
export type QtyEdits = Readonly<Record<string, number>>;

export const MAX_QTY = 9999;

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Router-state guard: `navigate('/approval', { state: { draft } })`. */
export function isDraft(x: unknown): x is PurchaseOrderDraft {
  if (!x || typeof x !== 'object') return false;
  const d = x as Record<string, unknown>;
  return (
    typeof d.id === 'string' &&
    d.id.length > 0 &&
    Array.isArray(d.bySupplier) &&
    typeof d.total === 'number' &&
    Number.isFinite(d.total) &&
    typeof d.budget === 'number' &&
    Number.isFinite(d.budget)
  );
}

/** Reads `{ draft }` from router state; anything else means "no draft". */
export function draftFromRouterState(state: unknown): PurchaseOrderDraft | undefined {
  const draft = state && typeof state === 'object' ? (state as { draft?: unknown }).draft : undefined;
  return isDraft(draft) ? draft : undefined;
}

export const hasUnknownPrice = (line: POLine) => line.unitCost === undefined;

/**
 * Applies owner edits to the agent's original draft.
 * - qty 0 removes the line; a supplier with no lines is removed
 * - line totals, subtotals, total and remainingBudget are recomputed
 * - lines with unknown price count as 0 and stay flagged (never estimated)
 * - id, budget, createdAt, steps and deferred are kept unchanged
 */
export function recomputeDraft(original: PurchaseOrderDraft, edits: QtyEdits): PurchaseOrderDraft {
  const bySupplier = original.bySupplier
    .map((group) => {
      const lines: POLine[] = [];
      for (const line of group.lines) {
        const qty = edits[line.productId] ?? line.qty;
        if (qty <= 0) continue;
        lines.push(
          hasUnknownPrice(line)
            ? { productId: line.productId, qty }
            : { productId: line.productId, qty, unitCost: line.unitCost, lineTotal: round2(qty * line.unitCost!) },
        );
      }
      const subtotal = round2(lines.reduce((s, l) => s + (l.lineTotal ?? 0), 0));
      return { supplierId: group.supplierId, lines, subtotal };
    })
    .filter((g) => g.lines.length > 0);

  const total = round2(bySupplier.reduce((s, g) => s + g.subtotal, 0));
  return {
    ...original,
    bySupplier,
    total,
    remainingBudget: round2(original.budget - total),
    hasUnknownPrices: bySupplier.some((g) => g.lines.some(hasUnknownPrice)),
  };
}

/** Amount over budget (₹), or 0 when within budget. */
export function isOverBudget(draft: Pick<PurchaseOrderDraft, 'total' | 'budget'>): number {
  return Math.max(0, round2(draft.total - draft.budget));
}

export const lineCount = (draft: PurchaseOrderDraft) => draft.bySupplier.reduce((n, g) => n + g.lines.length, 0);

/** True if the owner changed anything compared to the agent's draft. */
export function hasEdits(original: PurchaseOrderDraft, edits: QtyEdits): boolean {
  const qtys = new Map(original.bySupplier.flatMap((g) => g.lines.map((l) => [l.productId, l.qty] as const)));
  return Object.entries(edits).some(([id, q]) => qtys.get(id) !== q);
}

/** Why Approve is disabled, or undefined if it can be approved. */
export function approveBlocker(draft: PurchaseOrderDraft): LabelKey | undefined {
  if (lineCount(draft) === 0) return 'emptyOrder';
  if (isOverBudget(draft) > 0) return 'overBudgetShort';
  return undefined;
}

// ---------- input validation ----------

const WHOLE = /^\d+$/;

export type Parsed = { ok: true; value: number } | { ok: false; error: LabelKey };

/** Budget: whole number of rupees > 0. */
export function validateBudget(raw: string): Parsed {
  const v = raw.trim().replace(/,/g, '');
  if (!v) return { ok: false, error: 'errBudgetRequired' };
  if (!WHOLE.test(v) || Number(v) <= 0) return { ok: false, error: 'errBudgetWhole' };
  return { ok: true, value: Number(v) };
}

/** Typed quantity: whole number 0..MAX_QTY. */
export function parseQty(raw: string): number | undefined {
  const v = raw.trim();
  if (!WHOLE.test(v)) return undefined;
  const n = Number(v);
  return n <= MAX_QTY ? n : undefined;
}

/** ₹ with Indian digit grouping, up to 2 decimals; negatives as −₹61. */
export function rupees(n: number): string {
  const abs = Math.abs(n).toLocaleString('en-IN', { maximumFractionDigits: 2 });
  return n < 0 ? `−₹${abs}` : `₹${abs}`;
}
