import { describe, expect, it } from 'vitest';
import type { ApprovedPO, LedgerEntry } from '../../contracts/types';
import { createLocalStore } from '../../store/localStore';
import {
  APPROVED_STATUS_EN,
  dayLabel,
  entriesIn,
  groupByDay,
  netEffect,
  netEffectText,
  PAGE_SIZE,
  paginate,
  poSummary,
  rowsForTab,
  sortPOs,
  type EntryRow,
} from './historyView';

const NOW = new Date('2026-11-29T10:00:00Z');
let tick = 0;
const fresh = () => createLocalStore({ storage: null, now: () => new Date(NOW.getTime() + tick++) });

const entryRows = (rows: ReturnType<typeof rowsForTab>) => rows.filter((r): r is EntryRow => r.kind === 'entry');

describe('undo shows as a reversing correction under the sale', () => {
  it('"all" nests it; Corrections tab has one row pointing at the sale', () => {
    const s = fresh();
    const sale = s.recordSale('p-parleg', 10, { source: 'manual' });
    if (!sale.ok) throw new Error();
    const u = s.undoLast();
    if (!u.ok) throw new Error();
    const history = s.getHistory();

    const all = rowsForTab(history, 'all');
    expect(all.some((r) => r.entry.id === u.value.id)).toBe(false); // no extra top-level row
    const row = entryRows(all).find((r) => r.entry.id === sale.value.id)!;
    expect(row.corrections.map((c) => c.id)).toEqual([u.value.id]);
    expect(row.net).toBe(0);
    expect(netEffect(row)).toEqual({ from: 10, to: 0, undone: true });
    expect(all[0].entry.id).toBe(sale.value.id); // newest first
    expect(entriesIn(all)).toBe(history.length); // nothing hidden

    const corr = rowsForTab(history, 'correction');
    expect(corr).toHaveLength(1);
    expect(corr[0]).toMatchObject({ kind: 'correction', entry: { id: u.value.id }, original: { id: sale.value.id } });
  });
});

describe('edit shows the net effect', () => {
  it('sale 10 corrected to 12 reads 10 → 12', () => {
    const s = fresh();
    const sale = s.recordSale('p-parleg', 10);
    if (!sale.ok) throw new Error();
    expect(s.correct(sale.value.id, 12).ok).toBe(true);
    const row = entryRows(rowsForTab(s.getHistory(), 'sale')).find((r) => r.entry.id === sale.value.id)!;
    const n = netEffect(row)!;
    expect(netEffectText(n)).toBe('10 → 12');
    expect(n.undone).toBe(false);
  });

  it('an uncorrected entry has no net effect', () => {
    const s = fresh();
    s.recordSale('p-maggi', 2);
    expect(netEffect(entryRows(rowsForTab(s.getHistory(), 'sale'))[0])).toBeUndefined();
  });
});

describe('tab filtering', () => {
  it('damage shows only in "all"', () => {
    const s = fresh();
    const d = s.recordDamage('p-bread', 1, 'फाटलेला');
    if (!d.ok) throw new Error();
    const h = s.getHistory();
    expect(rowsForTab(h, 'all').some((r) => r.entry.id === d.value.id)).toBe(true);
    for (const tab of ['sale', 'arrival', 'correction', 'orders'] as const) {
      expect(rowsForTab(h, tab).some((r) => r.entry.id === d.value.id)).toBe(false);
    }
  });

  it('sales and arrivals tabs have no corrections at top level, and only their type', () => {
    const s = fresh();
    const a = s.recordArrival('p-sugar', 5);
    const b = s.recordSale('p-maggi', 3);
    if (!a.ok || !b.ok) throw new Error();
    s.correct(a.value.id, 6);
    s.undoLast();
    const h = s.getHistory();
    for (const tab of ['sale', 'arrival'] as const) {
      const rows = rowsForTab(h, tab);
      expect(rows.length).toBeGreaterThan(0);
      expect(rows.every((r) => r.kind === 'entry' && r.entry.type === tab)).toBe(true);
    }
    const arrival = entryRows(rowsForTab(h, 'arrival')).find((r) => r.entry.id === a.value.id)!;
    expect(arrival.corrections).toHaveLength(1);
  });

  it('orders tab has no movement rows', () => {
    expect(rowsForTab(fresh().getHistory(), 'orders')).toEqual([]);
  });
});

describe('orphan corrections', () => {
  const orphan: LedgerEntry = { id: 'c1', type: 'correction', productId: 'p-maggi', qtyDelta: 2, at: NOW.toISOString(), source: 'manual', correctsEntryId: 'missing' };
  it('do not throw and stay visible', () => {
    expect(() => rowsForTab([orphan], 'all')).not.toThrow();
    expect(rowsForTab([orphan], 'all')).toEqual([{ kind: 'entry', entry: orphan, corrections: [], net: 2 }]);
    expect(rowsForTab([orphan], 'correction')).toEqual([{ kind: 'correction', entry: orphan, original: undefined }]);
    expect(rowsForTab([orphan], 'sale')).toEqual([]);
  });
});

describe('seed history', () => {
  it('shows in "all" with every entry accounted for', () => {
    const h = fresh().getHistory();
    const rows = rowsForTab(h, 'all');
    expect(rows.length).toBe(h.length);
    expect(entriesIn(rows)).toBe(h.length);
  });

  it('rows come out in time order, so each day appears under one heading', () => {
    const s = fresh();
    s.recordSale('p-parleg', 3);
    const rows = rowsForTab(s.getHistory(), 'all');
    const times = rows.map((r) => Date.parse(r.entry.at));
    expect(times).toEqual([...times].sort((a, b) => b - a));
    const groups = groupByDay(rows, NOW);
    expect(new Set(groups.map((g) => g.day)).size).toBe(groups.length);
  });
});

describe('day grouping', () => {
  const local = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).toISOString();
  const now = new Date(2026, 10, 29, 18);
  it('labels today, yesterday, then dates', () => {
    expect(dayLabel('2026-11-29', now)).toEqual({ kind: 'today' });
    expect(dayLabel('2026-11-28', now)).toEqual({ kind: 'yesterday' });
    expect(dayLabel('2026-11-20', now)).toEqual({ kind: 'date', date: '2026-11-20' });
    expect(dayLabel('2026-11-30', new Date(2026, 11, 1, 9))).toEqual({ kind: 'yesterday' }); // across a month
  });
  it('groups consecutive rows by local day, keeping order', () => {
    const rows = [local(2026, 11, 29, 15), local(2026, 11, 29, 9), local(2026, 11, 28), local(2026, 11, 20)].map((at) => ({ entry: { at } }));
    const groups = groupByDay(rows, now);
    expect(groups.map((g) => [g.label.kind, g.rows.length])).toEqual([
      ['today', 2],
      ['yesterday', 1],
      ['date', 1],
    ]);
  });
});

describe('pagination', () => {
  it('50 first, then the rest', () => {
    const rows = Array.from({ length: 73 }, (_, i) => i);
    const first = paginate(rows, PAGE_SIZE);
    expect(first.visible).toHaveLength(50);
    expect(first.remaining).toBe(23);
    const second = paginate(rows, PAGE_SIZE * 2);
    expect(second.visible).toHaveLength(73);
    expect(second.remaining).toBe(0);
  });
  it('the seed history is longer than one page', () => {
    expect(paginate(rowsForTab(fresh().getHistory(), 'all'), PAGE_SIZE).remaining).toBeGreaterThan(0);
  });
});

describe('approved orders', () => {
  it('after approving the ₹3000 demo order: one summary, right total, "not sent" status', () => {
    const s = fresh();
    s.recordSale('p-parleg', 10);
    const draft = s.buildPurchaseOrder(3000);
    expect(s.listApprovedPOs()).toHaveLength(0);
    expect(s.approvePO(draft).ok).toBe(true);
    const pos = s.listApprovedPOs();
    expect(pos).toHaveLength(1);
    const sum = poSummary(pos[0]);
    expect(sum.total).toBe(2801);
    expect(sum.budget).toBe(3000);
    expect(sum.lineCount).toBe(6);
    expect(sum.unknownPriceLines).toBe(0);
    expect(sum.status).toBe('approved_not_sent');
    expect(sum.statusEn).toBe(APPROVED_STATUS_EN);
    expect(sum.statusEn).toBe('Approved, not sent to distributor (prototype)');
  });

  it('counts lines without a price and sorts newest first', () => {
    const base: ApprovedPO = {
      id: 'a',
      createdAt: '2026-11-28T00:00:00Z',
      approvedAt: '2026-11-28T10:00:00Z',
      budget: 500,
      total: 100,
      remainingBudget: 400,
      bySupplier: [{ supplierId: 'unknown', lines: [{ productId: 'x', qty: 2 }, { productId: 'y', qty: 1, unitCost: 100, lineTotal: 100 }], subtotal: 100 }],
      deferred: [],
      steps: [],
      hasUnknownPrices: true,
      status: 'approved_not_sent',
    };
    expect(poSummary(base).unknownPriceLines).toBe(1);
    const newer = { ...base, id: 'b', approvedAt: '2026-11-29T10:00:00Z' };
    expect(sortPOs([base, newer]).map((p) => p.id)).toEqual(['b', 'a']);
  });
});
