import { describe, expect, it } from 'vitest';
import type { PurchaseOrderDraft } from '../../contracts/types';
import { createLocalStore } from '../../store/localStore';
import {
  approveBlocker,
  draftFromRouterState,
  hasEdits,
  isDraft,
  isOverBudget,
  lineCount,
  parseQty,
  recomputeDraft,
  rupees,
  validateBudget,
} from './approvalView';

const draft: PurchaseOrderDraft = {
  id: 'po-1',
  createdAt: '2026-11-29T10:00:00Z',
  budget: 1000,
  bySupplier: [
    {
      supplierId: 's-a',
      lines: [
        { productId: 'p1', qty: 10, unitCost: 13, lineTotal: 130 },
        { productId: 'p2', qty: 4, unitCost: 25.5, lineTotal: 102 },
      ],
      subtotal: 232,
    },
    {
      supplierId: 's-b',
      lines: [
        { productId: 'p3', qty: 2, unitCost: 140, lineTotal: 280 },
        { productId: 'p4', qty: 6 }, // unknown price
      ],
      subtotal: 280,
    },
  ],
  total: 512,
  remainingBudget: 488,
  deferred: [{ productId: 'p9', currentQty: 1, suggestedQty: 3, reason: 'x', urgency: 1, limitedData: false }],
  steps: [{ label: 'Budget ₹1000' }],
  hasUnknownPrices: true,
};

describe('isDraft / draftFromRouterState', () => {
  it('accepts a real draft', () => {
    expect(isDraft(draft)).toBe(true);
    expect(draftFromRouterState({ draft })).toBe(draft);
  });
  it.each([
    ['null state', null],
    ['no draft key', { other: 1 }],
    ['missing id', { draft: { ...draft, id: '' } }],
    ['bySupplier not array', { draft: { ...draft, bySupplier: {} } }],
    ['total not number', { draft: { ...draft, total: '512' } }],
    ['budget NaN', { draft: { ...draft, budget: NaN } }],
    ['string', 'po-1'],
  ])('rejects %s', (_n, state) => {
    expect(draftFromRouterState(state)).toBeUndefined();
  });
});

describe('recomputeDraft', () => {
  it('with no edits keeps the same numbers', () => {
    const r = recomputeDraft(draft, {});
    expect(r.total).toBe(512);
    expect(r.remainingBudget).toBe(488);
    expect(r.bySupplier.map((g) => g.subtotal)).toEqual([232, 280]);
  });

  it('recomputes line totals, subtotals, total and remaining after edits', () => {
    const r = recomputeDraft(draft, { p1: 20, p2: 3 });
    expect(r.bySupplier[0].lines.map((l) => l.lineTotal)).toEqual([260, 76.5]);
    expect(r.bySupplier[0].subtotal).toBe(336.5);
    expect(r.total).toBe(616.5);
    expect(r.remainingBudget).toBe(383.5);
  });

  it('removes zero lines and empty suppliers', () => {
    const r = recomputeDraft(draft, { p3: 0, p4: 0 });
    expect(r.bySupplier.map((g) => g.supplierId)).toEqual(['s-a']);
    expect(lineCount(r)).toBe(2);
    expect(r.total).toBe(232);
  });

  it('keeps unknown-price lines at 0, flagged, never estimated', () => {
    const r = recomputeDraft(draft, { p4: 50 });
    const line = r.bySupplier[1].lines.find((l) => l.productId === 'p4')!;
    expect(line.unitCost).toBeUndefined();
    expect(line.lineTotal).toBeUndefined();
    expect(r.total).toBe(512);
    expect(r.hasUnknownPrices).toBe(true);
    expect(recomputeDraft(draft, { p4: 0 }).hasUnknownPrices).toBe(false);
  });

  it('keeps id, budget, createdAt, steps and deferred unchanged', () => {
    const r = recomputeDraft(draft, { p1: 1 });
    expect(r.id).toBe(draft.id);
    expect(r.budget).toBe(draft.budget);
    expect(r.createdAt).toBe(draft.createdAt);
    expect(r.steps).toBe(draft.steps);
    expect(r.deferred).toBe(draft.deferred);
  });

  it('does not mutate the original draft', () => {
    const before = JSON.stringify(draft);
    recomputeDraft(draft, { p1: 99, p3: 0 });
    expect(JSON.stringify(draft)).toBe(before);
  });

  it('hasEdits only when a quantity differs from the agent', () => {
    expect(hasEdits(draft, {})).toBe(false);
    expect(hasEdits(draft, { p1: 10 })).toBe(false);
    expect(hasEdits(draft, { p1: 11 })).toBe(true);
  });
});

describe('isOverBudget / approveBlocker', () => {
  it('returns the amount over, 0 when within', () => {
    expect(isOverBudget({ total: 1240, budget: 1000 })).toBe(240);
    expect(isOverBudget({ total: 1000, budget: 1000 })).toBe(0);
    expect(isOverBudget({ total: 10.1 + 0.2, budget: 10.3 })).toBe(0); // float-safe
  });
  it('blocks over-budget and empty orders', () => {
    expect(approveBlocker(recomputeDraft(draft, { p3: 7 }))).toBe('overBudgetShort'); // 232 + 980 = 1212
    expect(approveBlocker(recomputeDraft(draft, { p1: 0, p2: 0, p3: 0, p4: 0 }))).toBe('emptyOrder');
    expect(approveBlocker(draft)).toBeUndefined();
  });
});

describe('input validation', () => {
  it('budget must be a whole number > 0', () => {
    expect(validateBudget('3000')).toEqual({ ok: true, value: 3000 });
    expect(validateBudget(' 3,000 ')).toEqual({ ok: true, value: 3000 });
    expect(validateBudget('')).toEqual({ ok: false, error: 'errBudgetRequired' });
    for (const bad of ['0', '-5', '12.5', 'abc']) {
      expect(validateBudget(bad)).toEqual({ ok: false, error: 'errBudgetWhole' });
    }
  });
  it('typed qty must be a whole number 0..9999', () => {
    expect(parseQty('0')).toBe(0);
    expect(parseQty(' 25 ')).toBe(25);
    expect(parseQty('-1')).toBeUndefined();
    expect(parseQty('2.5')).toBeUndefined();
    expect(parseQty('10000')).toBeUndefined();
  });
  it('formats rupees with Indian grouping', () => {
    expect(rupees(2801)).toBe('₹2,801');
    expect(rupees(125000.5)).toBe('₹1,25,000.5');
    expect(rupees(-61)).toBe('−₹61');
  });
});

describe('with the real store (seed data)', () => {
  const NOW = new Date('2026-11-29T10:00:00Z');
  let tick = 0;
  const fresh = () => {
    const s = createLocalStore({ storage: null, now: () => new Date(NOW.getTime() + tick++ * 1000) });
    expect(s.recordSale('p-parleg', 10).ok).toBe(true);
    return s;
  };

  it('₹3000 after selling 10 Parle-G: ₹2801 for 6 products, nothing deferred', () => {
    const po = fresh().buildPurchaseOrder(3000);
    expect(po.total).toBe(2801);
    expect(lineCount(po)).toBe(6);
    expect(po.deferred).toEqual([]);
    expect(isOverBudget(po)).toBe(0);
  });

  it('₹2000: total within budget and some items deferred', () => {
    const po = fresh().buildPurchaseOrder(2000);
    expect(po.total).toBeLessThanOrEqual(2000);
    expect(po.deferred.length).toBeGreaterThan(0);
  });

  it('an edited draft over budget is flagged and the store refuses it', () => {
    const s = fresh();
    const po = s.buildPurchaseOrder(3000);
    const maggi = po.bySupplier.flatMap((g) => g.lines).find((l) => l.productId === 'p-maggi')!;
    const edited = recomputeDraft(po, { 'p-maggi': maggi.qty + 30 }); // +30 × ₹13 = ₹390 more
    expect(isOverBudget(edited)).toBe(191);
    expect(s.approvePO(edited).ok).toBe(false);
    expect(s.listApprovedPOs()).toHaveLength(0);
  });

  it('a valid edited draft is approved once, marked not sent, and refused the second time', () => {
    const s = fresh();
    const po = s.buildPurchaseOrder(3000);
    const edited = recomputeDraft(po, { 'p-fortune': 1 });
    const r = s.approvePO(edited);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.status).toBe('approved_not_sent');
      expect(r.value.total).toBe(edited.total);
    }
    expect(s.listApprovedPOs()).toHaveLength(1);
    expect(s.approvePO(edited).ok).toBe(false);
    expect(s.listApprovedPOs()).toHaveLength(1);
  });
});
