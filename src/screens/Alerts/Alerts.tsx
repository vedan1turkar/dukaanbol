/**
 * Read-only alerts: low stock, expiry risks, slow-moving items.
 * All rules live in alertsView.ts; this file only renders.
 */
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { store, useStoreVersion } from '../../store';
import {
  buildLowStock,
  buildSlowMoving,
  expiryBatchCount,
  formatExpiryDate,
  groupExpiry,
  SLOW_MOVING_DAYS,
  type ExpiryBatchRow,
} from './alertsView';
import { LABELS, UNIT_LABELS } from './labels';

const SECTION = { low: 'alerts-low', expiry: 'alerts-expiry', slow: 'alerts-slow' } as const;

export default function Alerts() {
  useStoreVersion();
  const settings = store.getSettings();
  const lang = settings.lang;
  const t = LABELS[lang];
  const units = UNIT_LABELS[lang];

  const low = buildLowStock(store.getLowStock());
  const expiry = groupExpiry(store.getExpiring(settings.expiryWarningDays));
  const slow = buildSlowMoving(
    store.listProducts(),
    { stockOf: store.getStock, historyOf: (id) => store.getHistory({ productId: id }) },
    new Date(),
  );
  const counts = { low: low.length, expiry: expiryBatchCount(expiry), slow: slow.length };
  const allClear = counts.low + counts.expiry + counts.slow === 0;

  return (
    <section className="p-4">
      <h1 className="text-2xl font-bold">{t.title}</h1>

      <nav className="mt-3 grid grid-cols-3 gap-2" aria-label={t.title}>
        <SummaryButton target={SECTION.low} count={counts.low} label={t.sumLow} tone="red" />
        <SummaryButton target={SECTION.expiry} count={counts.expiry} label={t.sumExpiry} tone="amber" />
        <SummaryButton target={SECTION.slow} count={counts.slow} label={t.sumSlow} tone="stone" />
      </nav>

      {allClear ? (
        <div className="mt-8 rounded-xl border border-green-200 bg-green-50 p-6 text-center">
          <p className="text-3xl" aria-hidden>✓</p>
          <p className="mt-2 font-semibold text-green-800">{t.allClear}</p>
          <p className="mt-1 text-sm text-green-700">{t.allClearHint}</p>
        </div>
      ) : (
        <>
          {/* 1. Low stock */}
          <Section id={SECTION.low} title={t.lowTitle} count={counts.low}>
            {low.length === 0 ? (
              <Empty text={t.lowEmpty} />
            ) : (
              <>
                <Link to="/procurement" className="flex min-h-12 w-full items-center justify-center rounded-xl bg-brand text-base font-semibold text-white">
                  🛒 {t.makeOrder}
                </Link>
                <ul className="mt-3 divide-y divide-stone-100 overflow-hidden rounded-xl border border-stone-200">
                  {low.map((r) => (
                    <li key={r.product.id}>
                      <ProductLink id={r.product.id}>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold">{r.product.name}</p>
                          <p className="text-xs text-stone-500">{t.minimum(r.minStock)}</p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="text-xl font-bold tabular-nums text-red-600">{r.qty}</p>
                          <p className="text-xs text-stone-500">{units[r.product.unit]}</p>
                        </div>
                        <span className="shrink-0 rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">{t.short(r.shortfall)}</span>
                      </ProductLink>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Section>

          {/* 2. Expiry risks */}
          <Section id={SECTION.expiry} title={t.expiryTitle} count={counts.expiry}>
            {expiry.length === 0 ? (
              <Empty text={t.expiryEmpty} />
            ) : (
              <ul className="space-y-3">
                {expiry.map((g) => (
                  <li key={g.product.id} className="overflow-hidden rounded-xl border border-stone-200">
                    <ProductLink id={g.product.id}>
                      <p className="min-w-0 flex-1 truncate font-semibold">{g.product.name}</p>
                      {g.batches.length > 1 && <span className="shrink-0 text-xs text-stone-500">{t.batches(g.batches.length)}</span>}
                    </ProductLink>
                    <ul className="divide-y divide-stone-100 border-t border-stone-100">
                      {g.batches.map((b) => (
                        <ExpiryRow key={b.batch.id} row={b} unit={units[g.product.unit]} date={formatExpiryDate(b.batch.expiryDate!, lang)} t={t} />
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          {/* 3. Slow-moving */}
          <Section id={SECTION.slow} title={t.slowTitle} count={counts.slow} subtitle={t.slowRule(SLOW_MOVING_DAYS)}>
            {slow.length === 0 ? (
              <Empty text={t.slowEmpty} />
            ) : (
              <ul className="divide-y divide-stone-100 overflow-hidden rounded-xl border border-stone-200">
                {slow.map((r) => (
                  <li key={r.product.id}>
                    <ProductLink id={r.product.id}>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">{r.product.name}</p>
                        <p className="text-xs text-stone-500">
                          {r.daysSinceSale === undefined ? t.neverSold : t.lastSold(r.daysSinceSale)}
                        </p>
                      </div>
                      <p className="shrink-0 text-sm text-stone-600 tabular-nums">{t.inStock(`${r.qty} ${units[r.product.unit]}`)}</p>
                    </ProductLink>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </>
      )}
    </section>
  );
}

// ---------- pieces ----------

const TONE = {
  red: 'border-red-200 bg-red-50 text-red-700',
  amber: 'border-amber-200 bg-amber-50 text-amber-800',
  stone: 'border-stone-200 bg-stone-50 text-stone-700',
  ok: 'border-green-200 bg-green-50 text-green-700',
} as const;

/**
 * Scroll so the section sits near the top. Clamped 1 px short of the page end:
 * Chrome skips a smooth scroll whose target is at/after the end (seen at 360 px),
 * which is exactly what happens for the lower sections on a short page.
 */
function scrollToSection(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const max = document.documentElement.scrollHeight - window.innerHeight - 1;
  const top = Math.max(0, Math.min(max, el.getBoundingClientRect().top + window.scrollY - 16));
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top, behavior: reduce ? 'auto' : 'smooth' });
}

function SummaryButton({ target, count, label, tone }: { target: string; count: number; label: string; tone: 'red' | 'amber' | 'stone' }) {
  return (
    <button
      type="button"
      onClick={() => scrollToSection(target)}
      disabled={count === 0}
      className={`flex min-h-16 flex-col items-center justify-center rounded-xl border px-1 py-2 ${count > 0 ? TONE[tone] : TONE.ok} disabled:cursor-default`}
    >
      <span className="text-2xl font-bold tabular-nums">{count}</span>
      <span className="text-center text-xs leading-tight">{label}</span>
    </button>
  );
}

function Section({ id, title, count, subtitle, children }: { id: string; title: string; count: number; subtitle?: string; children: ReactNode }) {
  return (
    <section id={id} className="mt-6 scroll-mt-4" aria-labelledby={`${id}-h`}>
      <div className="mb-2">
        <h2 id={`${id}-h`} className="text-lg font-semibold">
          {title} <span className="text-stone-400">({count})</span>
        </h2>
        {subtitle && <p className="text-xs text-stone-500">{subtitle}</p>}
      </div>
      {children}
    </section>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800">{text}</p>;
}

function ProductLink({ id, children }: { id: string; children: ReactNode }) {
  return (
    <Link to={`/product/${id}`} className="flex min-h-14 items-center gap-3 px-3 py-2 active:bg-stone-50">
      {children}
      <span aria-hidden className="shrink-0 text-stone-300">›</span>
    </Link>
  );
}

function ExpiryRow({ row, unit, date, t }: { row: ExpiryBatchRow; unit: string; date: string; t: (typeof LABELS)['mr'] }) {
  const red = row.tone === 'red';
  return (
    <li className={`px-3 py-2 ${red ? 'bg-red-50' : 'bg-amber-50/60'}`}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm">
          <span className="font-semibold tabular-nums">{row.batch.qty}</span> {unit} · <span className="text-stone-600">{date}</span>
        </p>
        <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${red ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-800'}`}>
          {t.daysLeft(row.daysLeft)}
        </span>
      </div>
      <p className="mt-1 text-xs text-stone-700">
        → {t.sellFirst}
        {row.returnHint && <span className="block">→ {t.checkReturn}</span>}
      </p>
    </li>
  );
}
