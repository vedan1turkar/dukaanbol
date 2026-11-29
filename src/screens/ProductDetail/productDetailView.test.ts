import { describe, expect, it } from 'vitest';
import type { Batch, LedgerEntry } from '../../contracts/types';
import { createLocalStore } from '../../store/localStore';
import {
  canEdit,
  confirmText,
  correctionTotals,
  dayTone,
  daysUntil,
  editConfirmText,
  failureReason,
  groupMovements,
  isSeedEntry,
  productStatus,
  salesSeries,
  sortBatches,
  undoTargetId,
  validateExpiry,
  validateQty,
} from './productDetailView';

const NOW = new Date('2026-11-29T10:00:00Z');
let tick = 0;
const clock = () => new Date(NOW.getTime() + tick++);
const fresh = () => createLocalStore({ storage: null, now: clock });
const last = <T,>(a: T[]) => a[a.length - 1];

describe('sales series', () => {
  it('today shows 10 after a sale of 10 Parle-G, and 0 after undo', () => {
    const s = fresh();
    const before = salesSeries(s.getHistory({ productId: 'p-parleg' }), NOW);
    expect(before).toHaveLength(14);
    expect(last(before).qty).toBe(0);

    expect(s.recordSale('p-parleg', 10, { source: 'manual' }).ok).toBe(true);
    expect(last(salesSeries(s.getHistory({ productId: 'p-parleg' }), NOW)).qty).toBe(10);

    expect(s.undoLast().ok).toBe(true);
    expect(last(salesSeries(s.getHistory({ productId: 'p-parleg' }), NOW)).qty).toBe(0);
  });

  it('a corrected sale shows its corrected quantity', () => {
    const s = fresh();
    const r = s.recordSale('p-maggi', 5);
    if (!r.ok) throw new Error();
    s.correct(r.value.id, 3);
    expect(last(salesSeries(s.getHistory({ productId: 'p-maggi' }), NOW)).qty).toBe(3);
  });

  it('seed history fills the previous days', () => {
    const series = salesSeries(fresh().getHistory({ productId: 'p-maggi' }), NOW);
    expect(series.slice(0, 13).every((d) => d.qty > 0)).toBe(true);
  });
});

describe('movements: corrections grouped under originals', () => {
  it('a correction appears under its original, not as its own top-level row', () => {
    const s = fresh();
    const sale = s.recordSale('p-parleg', 10);
    if (!sale.ok) throw new Error();
    const fix = s.correct(sale.value.id, 12);
    if (!fix.ok) throw new Error();
    const rows = groupMovements(s.getHistory({ productId: 'p-parleg' }));
    expect(rows.some((r) => r.entry.id === fix.value.id)).toBe(false);
    const row = rows.find((r) => r.entry.id === sale.value.id)!;
    expect(row.corrections.map((c) => c.id)).toEqual([fix.value.id]);
    expect(row.effective).toBe(-12);
    expect(rows[0].entry.id).toBe(sale.value.id); // newest original first
  });

  it('several corrections are listed oldest first; undo makes effective 0', () => {
    const s = fresh();
    const sale = s.recordSale('p-maggi', 4);
    if (!sale.ok) throw new Error();
    s.correct(sale.value.id, 6);
    s.undoLast();
    const row = groupMovements(s.getHistory({ productId: 'p-maggi' })).find((r) => r.entry.id === sale.value.id)!;
    expect(row.corrections.map((c) => c.note)).toEqual(['qty → 6', 'undo']);
    expect(row.effective).toBe(0);
  });

  it('a correction whose original is missing stays visible as its own row', () => {
    const orphan: LedgerEntry = { id: 'c', type: 'correction', productId: 'x', qtyDelta: 2, at: NOW.toISOString(), source: 'manual', correctsEntryId: 'gone' };
    expect(groupMovements([orphan])).toEqual([{ entry: orphan, corrections: [], effective: 2 }]);
  });
});

describe('which rows get Edit / Undo', () => {
  it('seed rows are recognised and never editable or undoable', () => {
    const s = fresh();
    const all = s.getHistory();
    expect(all.every(isSeedEntry)).toBe(true);
    const totals = correctionTotals(all);
    expect(all.some((e) => canEdit(e, totals))).toBe(false);
    expect(undoTargetId(all)).toBeUndefined();
  });

  it('new entries are editable; undo target matches what store.undoLast() reverses', () => {
    const s = fresh();
    const a = s.recordSale('p-maggi', 2);
    const b = s.recordArrival('p-sugar', 5);
    if (!a.ok || !b.ok) throw new Error();
    expect(isSeedEntry(a.value)).toBe(false);
    const all = s.getHistory();
    expect(canEdit(a.value, correctionTotals(all))).toBe(true);
    expect(undoTargetId(all)).toBe(b.value.id);

    const u = s.undoLast();
    expect(u.ok && u.value.correctsEntryId).toBe(b.value.id);
    expect(undoTargetId(s.getHistory())).toBe(a.value.id);
    s.undoLast();
    expect(undoTargetId(s.getHistory())).toBeUndefined(); // only seed left
    expect(s.undoLast().ok).toBe(false);
  });

  it('an undone entry is no longer editable', () => {
    const s = fresh();
    const a = s.recordSale('p-maggi', 2);
    if (!a.ok) throw new Error();
    s.undoLast();
    expect(canEdit(a.value, correctionTotals(s.getHistory()))).toBe(false);
  });
});

describe('batches', () => {
  const b = (id: string, expiryDate: string | undefined, receivedAt: string): Batch => ({ id, productId: 'p', qty: 1, expiryDate, receivedAt });
  it('soonest expiry first, no-expiry last, ties by received date', () => {
    const out = sortBatches([
      b('none', undefined, '2026-11-01'),
      b('late', '2027-01-01', '2026-11-01'),
      b('soon2', '2026-12-01', '2026-11-20'),
      b('soon1', '2026-12-01', '2026-11-10'),
    ]);
    expect(out.map((x) => x.id)).toEqual(['soon1', 'soon2', 'late', 'none']);
  });

  it('day colour: ≤2 red, 3–7 amber, later ok', () => {
    expect([-1, 0, 2, 3, 7, 8].map(dayTone)).toEqual(['red', 'red', 'red', 'amber', 'amber', 'ok']);
  });

  it('days until expiry match the store alert days (seed Parle-G = 5)', () => {
    const s = fresh();
    const soonest = sortBatches(s.getBatches('p-parleg'))[0];
    expect(daysUntil(soonest.expiryDate!, NOW)).toBe(5);
    expect(s.getExpiring(7).find((x) => x.product.id === 'p-parleg')?.daysLeft).toBe(5);
  });

  it('status chip matches Inventory meaning', () => {
    const s = fresh();
    const exp = s.getExpiring(7);
    expect(productStatus(s.getProduct('p-maggi')!, s.getStock('p-maggi'), exp)).toMatchObject({ low: true, ok: false });
    expect(productStatus(s.getProduct('p-parleg')!, s.getStock('p-parleg'), exp)).toEqual({ low: false, expiringDays: 5, ok: false });
    expect(productStatus(s.getProduct('p-sugar')!, s.getStock('p-sugar'), exp).ok).toBe(true);
  });
});

describe('validation', () => {
  it.each(['0', '-3', '2.5', 'abc', '10000'])('rejects qty %s', (raw) => {
    expect(validateQty(raw).ok).toBe(false);
  });
  it('accepts whole quantities ≥ 1; edit allows 0', () => {
    expect(validateQty(' 10 ')).toEqual({ ok: true, value: 10 });
    expect(validateQty('')).toEqual({ ok: false, error: 'errRequired' });
    expect(validateQty('0', 0)).toEqual({ ok: true, value: 0 });
  });
  it('expiry: empty is fine (saved without one), past rejected, today ok', () => {
    expect(validateExpiry('', '2026-11-29')).toEqual({ ok: true, value: undefined });
    expect(validateExpiry('2026-11-28', '2026-11-29')).toEqual({ ok: false, error: 'errPastDate' });
    expect(validateExpiry('2026-11-29', '2026-11-29')).toEqual({ ok: true, value: '2026-11-29' });
    expect(validateExpiry('soon', '2026-11-29')).toEqual({ ok: false, error: 'errDate' });
  });
});

describe('store results and confirm text', () => {
  it('a sale above stock is refused and the reason passes through unchanged', () => {
    const s = fresh();
    const r = s.recordSale('p-maggi', 50, { source: 'manual' });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(failureReason(r)).toBe(r.reason);
    expect(r.reason).toContain('18');
    expect(s.getStock('p-maggi')).toBe(18);
  });

  it('confirm summaries per action and language', () => {
    const base = { qty: 10, name: 'Parle-G', unit: 'packets' };
    expect(confirmText('mr', { ...base, action: 'sale' })).toBe('10 Parle-G packets विकले, बरोबर?');
    expect(confirmText('hi', { ...base, action: 'sale' })).toBe('10 Parle-G packets बिके, सही?');
    expect(confirmText('hinglish', { ...base, action: 'damage' })).toBe('10 Parle-G packets kharab hue, sahi?');
    expect(confirmText('mr', { ...base, qty: 24, name: 'Maggi', action: 'arrival' })).toBe('24 Maggi packets stock मध्ये add करू?');
    expect(confirmText('mr', { ...base, action: 'arrival', expiryLabel: '1 Dec' })).toContain('(Expiry 1 Dec)');
    expect(editConfirmText('mr', { name: 'Parle-G', from: 10, to: 12, unit: 'packets' })).toBe('Parle-G: quantity 10 वरून 12 packets करू?');
  });
});
