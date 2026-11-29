/**
 * What to reorder and why, a budget, and "Prepare order" → Approval.
 * Nothing is approved here; rules live in procurementView.ts.
 */
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { Recommendation } from '../../contracts/types';
import { store, useStoreVersion } from '../../store';
import { LABELS, UNIT_LABELS, type Labels } from './labels';
import { budgetState, initialBudgetText, knownTotal, rupees, sortByUrgency, urgencyTier, validateBudget, type UrgencyTier } from './procurementView';

export default function Procurement() {
  useStoreVersion();
  const navigate = useNavigate();
  const settings = store.getSettings();
  const lang = settings.lang;
  const t = LABELS[lang];

  const recs = sortByUrgency(store.recommend());
  const suppliers = new Map(store.listSuppliers().map((s) => [s.id, s.name]));
  const { total, unknownCount } = knownTotal(recs);

  const [budgetText, setBudgetText] = useState(() => initialBudgetText(settings.dailyBudget));
  const [touched, setTouched] = useState(false);
  const parsed = validateBudget(budgetText);
  const showError = touched && !parsed.ok;

  const prepare = () => {
    setTouched(true);
    if (!parsed.ok) {
      document.getElementById('proc-budget')?.focus();
      return;
    }
    const draft = store.buildPurchaseOrder(parsed.value); // a draft only — approval happens on the next screen
    navigate('/approval', { state: { draft } });
  };

  if (recs.length === 0) {
    return (
      <section className="p-4">
        <h1 className="text-2xl font-bold">{t.title}</h1>
        <div className="mt-8 rounded-xl border border-green-200 bg-green-50 p-6 text-center">
          <p className="text-3xl" aria-hidden>✓</p>
          <p className="mt-2 font-semibold text-green-800">{t.emptyTitle}</p>
          <p className="mt-1 text-sm text-green-700">{t.emptyHint}</p>
        </div>
      </section>
    );
  }

  const state = parsed.ok ? budgetState(parsed.value, total) : undefined;

  return (
    <section className="p-4 pb-64">
      <h1 className="text-2xl font-bold">{t.title}</h1>
      <p className="text-sm text-stone-500">{t.subtitle(recs.length)}</p>

      <ul className="mt-4 space-y-3">
        {recs.map((r) => (
          <RecCard key={r.productId} rec={r} t={t} unit={unitOf(r, lang)} name={store.getProduct(r.productId)?.name ?? r.productId} supplier={r.supplierId ? suppliers.get(r.supplierId) : undefined} />
        ))}
      </ul>

      <div className="mt-4 rounded-xl border border-stone-200 bg-stone-50 p-3">
        <div className="flex items-baseline justify-between gap-3">
          <p className="font-medium">{t.totalLabel}</p>
          <p className="text-xl font-bold tabular-nums">{rupees(total)}</p>
        </div>
        {unknownCount > 0 && <p className="mt-1 text-xs text-amber-800">{t.totalExcludes(unknownCount)}</p>}
      </div>

      {/* Budget + action, pinned above the bottom nav */}
      <div className="fixed bottom-[60px] left-1/2 z-30 w-full max-w-md -translate-x-1/2 border-t border-stone-200 bg-white px-4 pb-3 pt-2 shadow-[0_-4px_12px_rgba(0,0,0,0.06)]">
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            prepare();
          }}
        >
          <div className="flex items-end gap-3">
            <div className="min-w-0 flex-1">
              <label htmlFor="proc-budget" className="block text-xs font-medium text-stone-600">
                {t.budget}
              </label>
              <input
                id="proc-budget"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="off"
                placeholder={t.budgetPlaceholder}
                value={budgetText}
                onChange={(e) => setBudgetText(e.target.value)}
                onBlur={() => setTouched(true)}
                aria-invalid={showError}
                aria-describedby="proc-budget-help"
                className="mt-1 min-h-11 w-full rounded-lg border border-stone-300 px-3 text-lg tabular-nums"
              />
            </div>
            <button type="submit" className="min-h-11 shrink-0 rounded-xl bg-brand px-4 text-base font-semibold text-white active:bg-brand-dark">
              🛒 {t.prepare}
            </button>
          </div>
          <p id="proc-budget-help" role={showError ? 'alert' : 'status'} className={`mt-1 min-h-4 text-xs ${helpTone(showError, state)}`}>
            {showError && !parsed.ok ? t[parsed.error] : state === 'enough' ? t.enough : state === 'notEnough' ? t.notEnough : ''}
          </p>
          <p className="text-[11px] leading-tight text-stone-400">{t.noteNotApproved}</p>
        </form>
      </div>
    </section>
  );
}

function unitOf(r: Recommendation, lang: keyof typeof UNIT_LABELS) {
  const p = store.getProduct(r.productId);
  return p ? UNIT_LABELS[lang][p.unit] : '';
}

function helpTone(error: boolean, state: 'enough' | 'notEnough' | undefined) {
  if (error) return 'text-red-700';
  if (state === 'notEnough') return 'text-amber-800';
  if (state === 'enough') return 'text-green-700';
  return 'text-stone-500';
}

const CHIP: Record<UrgencyTier, string> = {
  high: 'bg-red-100 text-red-700',
  medium: 'bg-amber-100 text-amber-800',
  low: 'bg-green-100 text-green-700',
};

function RecCard({ rec, t, unit, name, supplier }: { rec: Recommendation; t: Labels; unit: string; name: string; supplier?: string }) {
  const tier = urgencyTier(rec.urgency);
  return (
    <li className="overflow-hidden rounded-xl border border-stone-200">
      <Link to={`/product/${rec.productId}`} className="block px-3 py-2 active:bg-stone-50">
        <div className="flex items-start justify-between gap-2">
          <p className="min-w-0 truncate text-base font-semibold">{name}</p>
          <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${CHIP[tier]}`}>{t[tier]}</span>
        </div>

        <div className="mt-1 flex items-end justify-between gap-3">
          <div className="min-w-0 text-sm">
            <p className="text-stone-600">{t.stock(`${rec.currentQty} ${unit}`)}</p>
            <p className="truncate text-xs text-stone-500">{supplier ?? t.noSupplier}</p>
          </div>
          <div className="shrink-0 text-right">
            <p className="text-xs text-stone-500">{t.suggested}</p>
            <p className="text-lg font-bold leading-tight tabular-nums">
              +{rec.suggestedQty} <span className="text-xs font-normal text-stone-500">{unit}</span>
            </p>
            <p className={`text-sm tabular-nums ${rec.estimatedCost === undefined ? 'text-amber-800' : 'font-medium'}`}>
              {rec.estimatedCost === undefined ? t.priceUnknown : rupees(rec.estimatedCost)}
            </p>
          </div>
        </div>

        <p className="mt-1 text-xs text-stone-700">{rec.reason}</p>
        {rec.limitedData && (
          <p className="mt-1 text-xs text-stone-600">
            <span className="mr-1 rounded bg-stone-200 px-1.5 py-0.5 font-semibold text-stone-700">{t.limitedData}</span>
            {t.limitedDataHint}
          </p>
        )}
      </Link>
    </li>
  );
}
