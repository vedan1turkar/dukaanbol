import { describe, expect, it } from 'vitest';
import type { LedgerEntry, Product } from '../../contracts/types';
import { createLocalStore } from '../../store/localStore';
import {
  buildLowStock,
  buildSlowMoving,
  expiryTone,
  formatExpiryDate,
  groupExpiry,
  lastCountedSale,
  showReturnHint,
  slowMovingInfo,
} from './alertsView';

const NOW = new Date('2026-11-29T10:00:00Z');
const DAY = 86_400_000;
let tick = 0;
const fresh = () => createLocalStore({ storage: null, now: () => new Date(NOW.getTime() + tick++) });
const expiringGroups = (s: ReturnType<typeof fresh>) => groupExpiry(s.getExpiring(s.getSettings().expiryWarningDays));

describe('low stock (seed data)', () => {
  it('Maggi (18 of minimum 24) is low with shortfall 6', () => {
    const rows = buildLowStock(fresh().getLowStock());
    const maggi = rows.find((r) => r.product.id === 'p-maggi');
    expect(maggi).toMatchObject({ qty: 18, minStock: 24, shortfall: 6 });
  });

  it('after selling 10 Parle-G it is low too, and the biggest shortfall comes first', () => {
    const s = fresh();
    expect(buildLowStock(s.getLowStock()).some((r) => r.product.id === 'p-parleg')).toBe(false);
    expect(s.recordSale('p-parleg', 10).ok).toBe(true);
    const rows = buildLowStock(s.getLowStock());
    expect(rows.find((r) => r.product.id === 'p-parleg')).toMatchObject({ qty: 30, minStock: 30, shortfall: 0 });
    expect(rows[0].product.id).toBe('p-maggi');
    const shortfalls = rows.map((r) => r.shortfall);
    expect(shortfalls).toEqual([...shortfalls].sort((a, b) => b - a));
  });
});

describe('expiry (seed data)', () => {
  const groups = expiringGroups(fresh());
  const g = (id: string) => groups.find((x) => x.product.id === id);

  it('sorted soonest first: Amul Milk, Bread, Parle-G', () => {
    expect(groups.map((x) => x.product.id)).toEqual(['p-amulmilk', 'p-bread', 'p-parleg']);
  });

  it('Parle-G: batch of 12 in 5 days, amber, no return hint', () => {
    expect(g('p-parleg')?.batches).toEqual([expect.objectContaining({ daysLeft: 5, tone: 'amber', returnHint: false })]);
    expect(g('p-parleg')?.batches[0].batch.qty).toBe(12);
  });

  it('Amul Milk: 2 days, red, return hint', () => {
    expect(g('p-amulmilk')?.batches[0]).toMatchObject({ daysLeft: 2, tone: 'red', returnHint: true });
  });

  it('Bread: 3 days, amber, return hint', () => {
    expect(g('p-bread')?.batches[0]).toMatchObject({ daysLeft: 3, tone: 'amber', returnHint: true });
  });

  it('products with no expiry date never appear', () => {
    const s = fresh();
    s.recordArrival('p-sugar', 5); // no expiry given
    const ids = expiringGroups(s).map((x) => x.product.id);
    expect(ids).not.toContain('p-sugar');
    expect(ids).not.toContain('p-maggi'); // has an expiry, but 90 days away
  });

  it('groups several batches of one product under one heading', () => {
    const s = fresh();
    s.recordArrival('p-amulmilk', 10, { expiryDate: '2026-12-04' }); // 5 days
    const milk = expiringGroups(s).find((x) => x.product.id === 'p-amulmilk')!;
    expect(milk.batches.map((b) => b.daysLeft)).toEqual([2, 5]);
    expect(milk.soonest).toBe(2);
  });

  it('tone and hint rules by days left', () => {
    expect([-1, 0, 2, 3, 7].map(expiryTone)).toEqual(['red', 'red', 'red', 'amber', 'amber']);
    expect([-1, 3, 4].map(showReturnHint)).toEqual([true, true, false]);
  });

  it('drops batches without expiry or with qty 0', () => {
    const p = { id: 'x', name: 'X' } as Product;
    const out = groupExpiry([
      { product: p, batch: { id: 'a', productId: 'x', qty: 0, expiryDate: '2026-12-01', receivedAt: '' }, daysLeft: 2 },
      { product: p, batch: { id: 'b', productId: 'x', qty: 4, receivedAt: '' }, daysLeft: 2 },
    ]);
    expect(out).toEqual([]);
  });
});

describe('slow-moving', () => {
  const sale = (id: string, daysAgo: number, qty = 1): LedgerEntry => ({
    id,
    type: 'sale',
    productId: 'p',
    qtyDelta: -qty,
    at: new Date(NOW.getTime() - daysAgo * DAY).toISOString(),
    source: 'manual',
  });

  it('last sale 8 days ago with stock → slow (8 days)', () => {
    expect(slowMovingInfo(5, [sale('a', 8)], NOW)).toEqual({ slow: true, daysSinceSale: 8 });
  });

  it('last sale 3 days ago → not slow', () => {
    expect(slowMovingInfo(5, [sale('a', 20), sale('b', 3)], NOW)).toEqual({ slow: false, daysSinceSale: 3 });
  });

  it('stock 0 → never slow, even if never sold', () => {
    expect(slowMovingInfo(0, [], NOW).slow).toBe(false);
  });

  it('never sold with stock → slow, no day count', () => {
    expect(slowMovingInfo(3, [], NOW)).toEqual({ slow: true, daysSinceSale: undefined });
  });

  it('corrections are not sales, and a fully undone sale does not count', () => {
    const undoneRecent: LedgerEntry = { ...sale('u', 1, 4) };
    const undo: LedgerEntry = { id: 'c', type: 'correction', productId: 'p', qtyDelta: 4, at: NOW.toISOString(), source: 'manual', correctsEntryId: 'u' };
    const history = [sale('a', 10), undoneRecent, undo];
    expect(lastCountedSale(history)).toBe(NOW.getTime() - 10 * DAY);
    expect(slowMovingInfo(5, history, NOW)).toEqual({ slow: true, daysSinceSale: 10 });
    // a partly corrected sale still counts
    const partial: LedgerEntry = { ...undo, qtyDelta: 2 };
    expect(slowMovingInfo(5, [sale('a', 10), undoneRecent, partial], NOW).slow).toBe(false);
  });

  it('with the real store: fresh seed has no slow items; 8 days later everything in stock is', () => {
    const s = fresh();
    const added = s.addProduct({ name: 'Kurkure', aliases: [], unit: 'packet', minStock: 2, importance: 2 }, 5);
    const empty = s.addProduct({ name: 'Bhujia', aliases: [], unit: 'packet', minStock: 2, importance: 2 }, 0);
    if (!added.ok || !empty.ok) throw new Error('setup');
    const data = { stockOf: s.getStock, historyOf: (id: string) => s.getHistory({ productId: id }) };

    const today = buildSlowMoving(s.listProducts(), data, NOW);
    expect(today.map((r) => r.product.name)).toEqual(['Kurkure']); // in stock, never sold
    expect(today[0].daysSinceSale).toBeUndefined();

    // seed's last sales were yesterday; 7 days (+1 h margin for the test clock) later they are 8 days old
    const later = buildSlowMoving(s.listProducts(), data, new Date(NOW.getTime() + 7 * DAY + 3_600_000));
    expect(later.some((r) => r.product.id === 'p-maggi' && r.daysSinceSale === 8)).toBe(true);
    expect(later.some((r) => r.product.name === 'Bhujia')).toBe(false); // stock 0
    expect(later[0].product.name).toBe('Kurkure'); // never-sold first

    // 3 days later: last sale 4 days ago → not slow
    const soon = buildSlowMoving(s.listProducts(), data, new Date(NOW.getTime() + 3 * DAY));
    expect(soon.map((r) => r.product.name)).toEqual(['Kurkure']);
  });
});

describe('formatExpiryDate', () => {
  it('formats a local calendar date without shifting the day', () => {
    expect(formatExpiryDate('2026-12-01', 'hinglish')).toMatch(/^1 Dec/);
    expect(formatExpiryDate('bad', 'mr')).toBe('bad');
  });
});
