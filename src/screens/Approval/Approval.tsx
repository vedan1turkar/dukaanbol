/**
 * Owner reviews, edits and approves the budget agent's purchase order.
 *
 * Router-state contract (VoiceHome / Procurement):
 *   navigate('/approval', { state: { draft } })   // draft: PurchaseOrderDraft
 * Without a valid draft the screen asks for a budget and builds one itself.
 *
 * Approving only saves an ApprovedPO record. Nothing is sent to any distributor.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import type { ApprovedPO, POLine, PurchaseOrderDraft } from '../../contracts/types';
import { store, useStoreVersion } from '../../store';
import {
  approveBlocker,
  draftFromRouterState,
  hasEdits,
  hasUnknownPrice,
  isOverBudget,
  MAX_QTY,
  parseQty,
  recomputeDraft,
  rupees,
  validateBudget,
  type QtyEdits,
} from './approvalView';
import { APPROVED_STATUS_EN, LABELS, UNIT_LABELS, UNIT_SINGULAR, type LabelKey, type Labels } from './labels';

export default function Approval() {
  useStoreVersion();
  const settings = store.getSettings();
  const t = LABELS[settings.lang];
  const location = useLocation();
  const navigate = useNavigate();

  const original = useMemo(() => draftFromRouterState(location.state), [location.state]);
  const [edits, setEdits] = useState<QtyEdits>({});
  const [error, setError] = useState<string>();
  const [confirmReject, setConfirmReject] = useState(false);

  // New draft → drop edits from the previous one.
  useEffect(() => {
    setEdits({});
    setError(undefined);
  }, [original]);

  // Read from the store every render, so a reload after approval stays locked.
  const approved: ApprovedPO | undefined = original
    ? store.listApprovedPOs().find((p) => p.id === original.id)
    : undefined;

  const showDraft = (draft: PurchaseOrderDraft | null) =>
    navigate('/approval', { replace: true, state: draft ? { draft } : null });

  if (!original) {
    return (
      <section className="p-4">
        <h1 className="text-2xl font-bold">{t.title}</h1>
        <BudgetForm t={t} initial={settings.dailyBudget} onBuild={(b) => showDraft(store.buildPurchaseOrder(b))} />
      </section>
    );
  }

  const draft = approved ?? recomputeDraft(original, edits);
  const over = isOverBudget(draft);
  const blocker = approveBlocker(draft);
  const locked = approved !== undefined;

  const setQty = (productId: string, qty: number) => {
    setError(undefined);
    setEdits((e) => ({ ...e, [productId]: Math.max(0, Math.min(MAX_QTY, qty)) }));
  };

  const approve = () => {
    const r = store.approvePO(draft);
    if (!r.ok) {
      setError(r.reason);
      return;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <section className="p-4">
      <h1 className="text-2xl font-bold">{t.title}</h1>

      {locked && (
        <div role="status" className="mt-4 rounded-xl border border-green-300 bg-green-50 p-4">
          <p className="text-lg font-bold text-green-800">✓ {t.approvedTitle}</p>
          <p className="mt-1 font-medium text-green-800">{APPROVED_STATUS_EN}</p>
          {settings.lang !== 'hinglish' && <p className="text-sm text-green-700">{t.approvedLocal}</p>}
          <Link to="/history" className="mt-3 inline-flex min-h-11 items-center rounded-lg bg-green-700 px-4 font-semibold text-white">
            {t.seeHistory} →
          </Link>
        </div>
      )}

      <AgentSteps key={original.id} steps={original.steps} t={t} instant={locked}>
        <Summary draft={draft} over={over} t={t} />

        {draft.hasUnknownPrices && (
          <p className="mt-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">⚠️ {t.unknownWarning}</p>
        )}

        {draft.bySupplier.map((group) => (
          <section key={group.supplierId} className="mt-4 overflow-hidden rounded-xl border border-stone-200">
            <h2 className="bg-stone-50 px-3 py-2 font-semibold">
              {store.listSuppliers().find((s) => s.id === group.supplierId)?.name ?? t.unknownSupplier}
            </h2>
            <ul className="divide-y divide-stone-100">
              {group.lines.map((line) => (
                <LineRow key={line.productId} line={line} t={t} lang={settings.lang} locked={locked} onQty={(q) => setQty(line.productId, q)} />
              ))}
            </ul>
            <p className="flex justify-between border-t border-stone-200 px-3 py-2 text-sm">
              <span className="text-stone-500">{t.subtotal}</span>
              <span className="font-semibold tabular-nums">{rupees(group.subtotal)}</span>
            </p>
          </section>
        ))}

        {draft.deferred.length > 0 && (
          <section className="mt-6">
            <h2 className="font-semibold">{t.deferredTitle}</h2>
            <p className="text-xs text-stone-500">{t.deferredHint}</p>
            <ul className="mt-2 space-y-2">
              {draft.deferred.map((d) => {
                const p = store.getProduct(d.productId);
                return (
                  <li key={d.productId} className="rounded-lg border border-dashed border-stone-300 p-3">
                    <p className="flex justify-between gap-2">
                      <span className="font-medium">{p?.name ?? d.productId}</span>
                      <span className="shrink-0 tabular-nums text-stone-600">
                        {d.suggestedQty} {p ? UNIT_LABELS[settings.lang][p.unit] : ''}
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-stone-500">{d.reason}</p>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {!locked && (
          <div className="mt-6 space-y-3">
            {error && (
              <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-700">
                {error}
              </p>
            )}
            {blocker && (
              <p className="text-center text-sm font-medium text-red-700">
                {blocker === 'overBudgetShort' ? t.overBudget(rupees(over)) : t[blocker as LabelKey]}
              </p>
            )}
            <button
              type="button"
              onClick={approve}
              disabled={blocker !== undefined}
              className="min-h-14 w-full rounded-xl bg-brand text-lg font-semibold text-white disabled:cursor-not-allowed disabled:bg-stone-300"
            >
              {t.approve} · {rupees(draft.total)}
            </button>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setEdits({})}
                disabled={!hasEdits(original, edits)}
                className="min-h-11 flex-1 rounded-lg border border-stone-300 text-sm disabled:opacity-40"
              >
                {t.resetEdits}
              </button>
              <button
                type="button"
                onClick={() => setConfirmReject(true)}
                className="min-h-11 flex-1 rounded-lg border border-red-300 text-sm font-medium text-red-700"
              >
                {t.reject}
              </button>
            </div>
          </div>
        )}
      </AgentSteps>

      {confirmReject && (
        <ConfirmDialog
          title={t.rejectTitle}
          body={t.rejectBody}
          confirmLabel={t.rejectConfirm}
          cancelLabel={t.cancel}
          onCancel={() => setConfirmReject(false)}
          onConfirm={() => {
            setConfirmReject(false);
            showDraft(null); // discard; nothing is saved
          }}
        />
      )}
    </section>
  );
}

// ---------- budget input (no draft) ----------

function BudgetForm({ t, initial, onBuild }: { t: Labels; initial?: number; onBuild: (budget: number) => void }) {
  const [raw, setRaw] = useState(initial ? String(initial) : '');
  const [err, setErr] = useState<LabelKey>();
  return (
    <form
      noValidate
      className="mt-4 space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const v = validateBudget(raw);
        if (!v.ok) setErr(v.error);
        else onBuild(v.value);
      }}
    >
      <p className="text-sm text-stone-600">{t.noDraftHint}</p>
      <label className="block">
        <span className="text-sm font-medium">{t.budgetLabel}</span>
        <input
          inputMode="numeric"
          value={raw}
          onChange={(e) => {
            setRaw(e.target.value);
            setErr(undefined);
          }}
          className="mt-1 block min-h-14 w-full rounded-lg border border-stone-300 px-3 text-2xl font-semibold tabular-nums focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30"
          aria-invalid={err !== undefined}
        />
        {err && <span className="mt-1 block text-sm text-red-600">{t[err]}</span>}
      </label>
      <button type="submit" className="min-h-14 w-full rounded-xl bg-brand text-lg font-semibold text-white">
        {t.build}
      </button>
    </form>
  );
}

// ---------- agent steps ----------

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Reveals steps ~400 ms apart, then renders the order (children). */
function AgentSteps({ steps, t, instant, children }: { steps: { label: string; detail?: string }[]; t: Labels; instant: boolean; children: React.ReactNode }) {
  const [shown, setShown] = useState(() => (instant || prefersReducedMotion() ? steps.length : 0));
  const done = shown >= steps.length;

  useEffect(() => {
    if (done) return;
    const id = setTimeout(() => setShown((n) => n + 1), 400);
    return () => clearTimeout(id);
  }, [shown, done]);

  return (
    <>
      <section className="mt-4 rounded-xl border border-stone-200 p-3" aria-live="polite">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">{t.agentTitle}</h2>
          {!done && (
            <button type="button" onClick={() => setShown(steps.length)} className="min-h-11 px-2 text-sm text-brand underline underline-offset-4">
              {t.skip}
            </button>
          )}
        </div>
        <ol className="mt-1 space-y-2">
          {steps.slice(0, shown).map((s, i) => (
            <li key={i} className="flex gap-2 motion-safe:animate-[fadeIn_250ms_ease-out]">
              <span aria-hidden className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-green-600 text-xs text-white">✓</span>
              <span>
                <span className="block text-sm font-medium">{s.label}</span>
                {s.detail && <span className="block text-xs text-stone-500">{s.detail}</span>}
              </span>
            </li>
          ))}
          {!done && (
            <li className="flex gap-2 text-stone-400" aria-hidden>
              <span className="mt-0.5 h-5 w-5 shrink-0 animate-pulse rounded-full bg-stone-200" />
              <span className="text-sm">…</span>
            </li>
          )}
        </ol>
      </section>
      {done && children}
      <style>{'@keyframes fadeIn{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}'}</style>
    </>
  );
}

// ---------- summary ----------

function Summary({ draft, over, t }: { draft: PurchaseOrderDraft; over: number; t: Labels }) {
  const cell = 'rounded-xl p-3 text-center';
  return (
    <div className="mt-4 grid grid-cols-3 gap-2">
      <div className={`${cell} bg-stone-100`}>
        <p className="text-xs text-stone-500">{t.budget}</p>
        <p className="text-lg font-bold tabular-nums">{rupees(draft.budget)}</p>
      </div>
      <div className={`${cell} ${over > 0 ? 'bg-red-100' : 'bg-brand-light'}`}>
        <p className="text-xs text-stone-500">{t.total}</p>
        <p className={`text-lg font-bold tabular-nums ${over > 0 ? 'text-red-700' : 'text-brand-dark'}`}>{rupees(draft.total)}</p>
      </div>
      <div className={`${cell} ${draft.remainingBudget < 0 ? 'bg-red-100' : 'bg-green-50'}`}>
        <p className="text-xs text-stone-500">{t.remaining}</p>
        <p className={`text-lg font-bold tabular-nums ${draft.remainingBudget < 0 ? 'text-red-700' : 'text-green-700'}`}>
          {rupees(draft.remainingBudget)}
        </p>
      </div>
    </div>
  );
}

// ---------- one order line ----------

function LineRow({ line, t, lang, locked, onQty }: { line: POLine; t: Labels; lang: keyof typeof LABELS; locked: boolean; onQty: (q: number) => void }) {
  const p = store.getProduct(line.productId);
  const unit = p ? UNIT_LABELS[lang][p.unit] : '';
  const perUnit = p ? UNIT_SINGULAR[lang][p.unit] : '';
  const unknown = hasUnknownPrice(line);
  return (
    <li className="px-3 py-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-medium">{p?.name ?? line.productId}</p>
          <p className="text-xs text-stone-500">
            {unknown ? <span className="font-medium text-amber-700">{t.priceUnknown}</span> : `${rupees(line.unitCost!)} / ${perUnit}`}
          </p>
        </div>
        <p className="shrink-0 text-right font-semibold tabular-nums">{unknown ? '—' : rupees(line.lineTotal ?? 0)}</p>
      </div>
      <div className="mt-2 flex items-center gap-2">
        {locked ? (
          <p className="text-sm text-stone-700">
            {t.qty}: <span className="font-semibold tabular-nums">{line.qty}</span> {unit}
          </p>
        ) : (
          <QtyStepper qty={line.qty} unit={unit} t={t} name={p?.name ?? ''} onQty={onQty} />
        )}
      </div>
    </li>
  );
}

function QtyStepper({ qty, unit, t, name, onQty }: { qty: number; unit: string; t: Labels; name: string; onQty: (q: number) => void }) {
  const [text, setText] = useState(String(qty));
  useEffect(() => setText(String(qty)), [qty]);
  const commit = () => {
    const n = parseQty(text);
    if (n === undefined) setText(String(qty));
    else if (n !== qty) onQty(n);
  };
  const btn = 'flex h-11 w-11 items-center justify-center rounded-lg border border-stone-300 bg-white text-xl font-semibold active:bg-stone-100';
  return (
    <>
      <button type="button" className={btn} aria-label={`${t.decrease} ${name}`} onClick={() => onQty(qty - 1)}>
        −
      </button>
      <input
        inputMode="numeric"
        aria-label={`${t.qty} ${name}`}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()}
        onFocus={(e) => e.currentTarget.select()}
        className="h-11 w-16 rounded-lg border border-stone-300 text-center text-lg font-semibold tabular-nums focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30"
      />
      <button type="button" className={btn} aria-label={`${t.increase} ${name}`} onClick={() => onQty(qty + 1)}>
        +
      </button>
      <span className="text-sm text-stone-500">{unit}</span>
    </>
  );
}

// ---------- confirm dialog ----------

function ConfirmDialog(props: { title: string; body: string; confirmLabel: string; cancelLabel: string; onConfirm: () => void; onCancel: () => void }) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const onCancel = useRef(props.onCancel);
  onCancel.current = props.onCancel;
  useEffect(() => {
    cancelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCancel.current();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center" onClick={props.onCancel}>
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="reject-title"
        aria-describedby="reject-body"
        className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="reject-title" className="text-lg font-semibold">{props.title}</h2>
        <p id="reject-body" className="mt-2 text-sm text-stone-600">{props.body}</p>
        <div className="mt-5 flex gap-3">
          <button ref={cancelRef} type="button" onClick={props.onCancel} className="min-h-11 flex-1 rounded-lg bg-stone-900 font-semibold text-white">
            {props.cancelLabel}
          </button>
          <button type="button" onClick={props.onConfirm} className="min-h-11 flex-1 rounded-lg border border-red-300 font-medium text-red-700">
            {props.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
