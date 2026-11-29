import { describe, expect, it } from 'vitest';
import type { Recommendation } from '../../contracts/types';
import { createLocalStore } from '../../store/localStore';
import {
  budgetState,
  initialBudgetText,
  knownTotal,
  rupees,
  sortByUrgency,
  urgencyTier,
  validateBudget,
} from './procurementView';

const NOW = new Date('2026-11-29T10:00:00Z');
let tick = 0;
const fresh = () => createLocalStore({ storage: null, now: () => new Date(NOW.getTime() + tick++) });

const SIX = ['p-amulmilk', 'p-bread', 'p-fortune', 'p-maggi', 'p-parleg', 'p-tatasalt'];

describe('demo flow: after selling 10 Parle-G', () => {
  const setup = () => {
    const s = fresh();
    expect(s.recordSale('p-parleg', 10).ok).toBe(true);
    return s;
  };

  it('recommends the 6 demo products, already most-urgent first', () => {
    const recs = setup().recommend();
    expect(recs.map((r) => r.productId).sort()).toEqual(SIX);
    expect(sortByUrgency(recs)).toEqual(recs);
  });

  it('known total equals what the budget agent orders when the budget covers it (₹2801)', () => {
    const s = setup();
    const { total, unknownCount } = knownTotal(s.recommend());
    expect(unknownCount).toBe(0);
    expect(total).toBe(2801);
    const draft = s.buildPurchaseOrder(3000);
    expect(draft.total).toBe(total);
    expect(draft.deferred).toHaveLength(0);
  });

  it('budget helper: enough at ₹3000, not enough at ₹2000 (agent then defers items)', () => {
    const s = setup();
    const { total } = knownTotal(s.recommend());
    expect(budgetState(3000, total)).toBe('enough');
    expect(budgetState(2000, total)).toBe('notEnough');
    expect(s.buildPurchaseOrder(2000).deferred.length).toBeGreaterThan(0);
  });

  it('preparing an order approves nothing', () => {
    const s = setup();
    s.buildPurchaseOrder(3000);
    expect(s.listApprovedPOs()).toHaveLength(0);
  });
});

describe('fresh seed, no sales', () => {
  it('recommend() still returns products already below minimum, with known prices', () => {
    const recs = fresh().recommend();
    expect(recs.length).toBeGreaterThan(0);
    expect(recs.some((r) => r.productId === 'p-parleg')).toBe(false);
    expect(knownTotal(recs).unknownCount).toBe(0);
  });
});

const rec = (over: Partial<Recommendation>): Recommendation => ({
  productId: 'p',
  currentQty: 1,
  suggestedQty: 2,
  reason: 'r',
  urgency: 10,
  limitedData: false,
  ...over,
});

describe('totals', () => {
  it('a recommendation without a cost price is counted as unknown and left out of the total', () => {
    expect(knownTotal([rec({ estimatedCost: 100 }), rec({ estimatedCost: undefined }), rec({ estimatedCost: 50.5 })])).toEqual({
      total: 150.5,
      unknownCount: 1,
    });
    expect(knownTotal([])).toEqual({ total: 0, unknownCount: 0 });
  });

  it('budget equal to the total is enough', () => {
    expect(budgetState(2801, 2801)).toBe('enough');
  });
});

describe('urgency', () => {
  it('tiers: ≥40 high, ≥30 medium, else low', () => {
    expect([42, 40, 39.9, 30, 29.9, 0].map(urgencyTier)).toEqual(['high', 'high', 'medium', 'medium', 'low', 'low']);
  });
  it('sorts most urgent first with a stable tie-break and does not mutate input', () => {
    const input = [rec({ productId: 'b', urgency: 5 }), rec({ productId: 'c', urgency: 9 }), rec({ productId: 'a', urgency: 5 })];
    expect(sortByUrgency(input).map((r) => r.productId)).toEqual(['c', 'a', 'b']);
    expect(input[0].productId).toBe('b');
  });
});

describe('budget validation', () => {
  it.each(['', '  ', '0', '-500', '2.5', 'abc', '100000000'])('rejects %j', (raw) => {
    expect(validateBudget(raw).ok).toBe(false);
  });
  it('accepts whole rupees > 0, commas allowed', () => {
    expect(validateBudget(' 3000 ')).toEqual({ ok: true, value: 3000 });
    expect(validateBudget('3,000')).toEqual({ ok: true, value: 3000 });
    expect(validateBudget('')).toEqual({ ok: false, error: 'errBudgetRequired' });
    expect(validateBudget('0')).toEqual({ ok: false, error: 'errBudgetWhole' });
  });
  it('prefill: saved budget or empty', () => {
    expect(initialBudgetText(2000)).toBe('2000');
    expect(initialBudgetText(undefined)).toBe('');
    expect(initialBudgetText(0)).toBe('');
  });
  it('rupees formatting', () => {
    expect(rupees(2801)).toBe('₹2,801');
    expect(rupees(1540.5)).toBe('₹1,540.5');
  });
});
