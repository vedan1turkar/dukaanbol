/**
 * One product: stock, batches, 14-day sales, supplier, movement history,
 * manual Sale / Arrival / Damage entry, and inline Edit / Undo.
 * Rules live in productDetailView.ts; this file renders and calls the store.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { Lang, LedgerEntry, Product } from '../../contracts/types';
import { store, useStoreVersion } from '../../store';
import { formatDate, formatTime, formatWeekday, LABELS, TYPE_LABEL, UNIT_LABELS, type Labels } from './labels';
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
  localDate,
  productStatus,
  salesSeries,
  sortBatches,
  undoConfirmText,
  undoTargetId,
  validateExpiry,
  validateQty,
  type Action,
  type MovementRow,
} from './productDetailView';

const TOAST_MS = 8000;

type Sheet = { kind: 'entry'; action: Action } | { kind: 'edit'; entry: LedgerEntry; current: number } | { kind: 'undo'; entry: LedgerEntry };
type Toast = { text: string; entryId?: string; error?: boolean };

export default function ProductDetail() {
  useStoreVersion();
  const { id = '' } = useParams();
  const settings = store.getSettings();
  const lang = settings.lang;
  const t = LABELS[lang];
  const product = store.getProduct(id);

  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const timer = useRef<number>();
  const showToast = (next: Toast) => {
    window.clearTimeout(timer.current);
    setToast(next);
    timer.current = window.setTimeout(() => setToast(null), TOAST_MS);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);

  if (!product) {
    return (
      <section className="p-4">
        <div className="mt-8 rounded-xl border border-stone-200 bg-stone-50 p-6 text-center">
          <p className="text-3xl" aria-hidden>🔍</p>
          <h1 className="mt-2 text-lg font-semibold">{t.notFound}</h1>
          <p className="mt-1 text-sm text-stone-600">{t.notFoundHint}</p>
          <Link to="/inventory" className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-brand px-4 font-semibold text-white">
            {t.backToInventory}
          </Link>
        </div>
      </section>
    );
  }

  const unit = UNIT_LABELS[lang][product.unit];
  const now = new Date();
  const stock = store.getStock(product.id);
  const status = productStatus(product, stock, store.getExpiring(settings.expiryWarningDays));
  const batches = sortBatches(store.getBatches(product.id).filter((b) => b.qty > 0));
  const history = store.getHistory({ productId: product.id });
  const allHistory = store.getHistory();
  const undoId = undoTargetId(allHistory);
  const totals = correctionTotals(history);
  const rows = groupMovements(history);
  const series = salesSeries(history, now);
  const supplier = product.supplierId ? store.listSuppliers().find((s) => s.id === product.supplierId) : undefined;
  const leadTime = product.leadTimeDays ?? supplier?.leadTimeDays;

  const afterWrite = (r: ReturnType<typeof store.recordSale>, text: string) => {
    const reason = failureReason(r);
    if (reason !== undefined) return reason;
    setSheet(null);
    showToast({ text, entryId: r.ok ? r.value.id : undefined });
    return undefined;
  };

  const doUndo = () => {
    const r = store.undoLast();
    setSheet(null);
    showToast(r.ok ? { text: t.undoneToast } : { text: r.reason, error: true });
  };

  return (
    <section className="p-4">
      <Link to="/inventory" className="-ml-2 inline-flex min-h-11 items-center px-2 text-sm font-medium text-brand">
        {t.back}
      </Link>

      {/* Header */}
      <header className="mt-1">
        <h1 className="text-2xl font-bold">{product.name}</h1>
        <p className="mt-0.5 text-sm text-stone-500">
          {[product.category, unit].filter(Boolean).join(' · ')}
        </p>
        {product.aliases.length > 0 && <p className="mt-1 text-xs text-stone-400">{product.aliases.join(', ')}</p>}
      </header>

      {/* Stock card */}
      <div className="mt-4 rounded-xl border border-stone-200 p-4">
        <p className="text-sm text-stone-500">{t.stockNow}</p>
        <div className="mt-1 flex items-end justify-between gap-3">
          <p className={`text-5xl font-bold tabular-nums ${status.low ? 'text-red-600' : ''}`}>
            {stock} <span className="text-lg font-medium text-stone-500">{unit}</span>
          </p>
          <div className="flex flex-col items-end gap-1">
            {status.low && <Chip tone="red">{t.low}</Chip>}
            {status.expiringDays !== undefined && <Chip tone={dayTone(status.expiringDays) === 'red' ? 'red' : 'amber'}>{t.expiring(status.expiringDays)}</Chip>}
            {status.ok && <Chip tone="ok">{t.ok}</Chip>}
          </div>
        </div>
        <p className="mt-1 text-sm text-stone-500">{t.minimum(product.minStock)}</p>

        <div className="mt-4 grid grid-cols-3 gap-2">
          <ActionButton onClick={() => setSheet({ kind: 'entry', action: 'sale' })} icon="🛍️" label={t.sale} className="bg-brand text-white" />
          <ActionButton onClick={() => setSheet({ kind: 'entry', action: 'arrival' })} icon="📦" label={t.arrival} className="border border-green-300 bg-green-50 text-green-800" />
          <ActionButton onClick={() => setSheet({ kind: 'entry', action: 'damage' })} icon="⚠️" label={t.damage} className="border border-stone-300 bg-stone-50 text-stone-800" />
        </div>
      </div>

      {/* Batches */}
      <Block title={t.batchesTitle}>
        {batches.length === 0 ? (
          <Empty text={t.noBatches} />
        ) : (
          <ul className="divide-y divide-stone-100 overflow-hidden rounded-xl border border-stone-200">
            {batches.map((b) => {
              const d = b.expiryDate ? daysUntil(b.expiryDate, now) : undefined;
              const tone = d === undefined ? undefined : dayTone(d);
              return (
                <li key={b.id} className={`flex items-center justify-between gap-3 px-3 py-2 ${tone === 'red' ? 'bg-red-50' : tone === 'amber' ? 'bg-amber-50/60' : ''}`}>
                  <div className="min-w-0">
                    <p className="font-semibold tabular-nums">
                      {b.qty} <span className="font-normal text-stone-500">{unit}</span>
                    </p>
                    <p className="text-xs text-stone-500">{t.received(formatDate(b.receivedAt.slice(0, 10), lang))}</p>
                  </div>
                  {b.expiryDate && d !== undefined ? (
                    <div className="shrink-0 text-right">
                      <p className="text-sm">{formatDate(b.expiryDate, lang)}</p>
                      <Chip tone={tone === 'ok' ? 'stone' : tone!}>{t.daysLeft(d)}</Chip>
                    </div>
                  ) : (
                    <span className="shrink-0 text-xs text-stone-500">{t.expiryUnknown}</span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Block>

      {/* Sales, 14 days */}
      <Block title={t.salesTitle}>
        <SalesBars series={series} lang={lang} empty={t.noSales} unit={unit} />
      </Block>

      {/* Supplier */}
      <Block title={t.supplierTitle}>
        {supplier ? (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-stone-200 px-3 py-2">
            <div className="min-w-0">
              <p className="truncate font-semibold">{supplier.name}</p>
              {leadTime !== undefined && <p className="text-xs text-stone-500">{t.leadTime(leadTime)}</p>}
            </div>
            {supplier.phone && (
              <a href={`tel:${supplier.phone.replace(/\s+/g, '')}`} className="inline-flex min-h-11 shrink-0 items-center rounded-lg border border-stone-300 px-3 text-sm font-medium">
                📞 {t.call}
              </a>
            )}
          </div>
        ) : (
          <Empty text={t.noSupplier} />
        )}
      </Block>

      {/* Movements */}
      <Block title={t.movementsTitle}>
        {rows.length === 0 ? (
          <Empty text={t.noMovements} />
        ) : (
          <ul className="divide-y divide-stone-100 overflow-hidden rounded-xl border border-stone-200">
            {rows.map((row) => (
              <MovementItem
                key={row.entry.id}
                row={row}
                t={t}
                lang={lang}
                unit={unit}
                editable={canEdit(row.entry, totals)}
                undoable={row.entry.id === undoId}
                onEdit={() => setSheet({ kind: 'edit', entry: row.entry, current: Math.abs(row.effective) })}
                onUndo={() => setSheet({ kind: 'undo', entry: row.entry })}
              />
            ))}
          </ul>
        )}
      </Block>

      {/* Sheets */}
      {sheet?.kind === 'entry' && (
        <EntrySheet
          key={sheet.action}
          action={sheet.action}
          product={product}
          lang={lang}
          t={t}
          unit={unit}
          onCancel={() => setSheet(null)}
          onConfirm={(v, text) => {
            const opts = { source: 'manual' as const };
            if (v.action === 'sale') return afterWrite(store.recordSale(product.id, v.qty, opts), text);
            if (v.action === 'damage') return afterWrite(store.recordDamage(product.id, v.qty), text);
            return afterWrite(store.recordArrival(product.id, v.qty, { ...opts, expiryDate: v.expiry, supplierId: v.supplierId }), text);
          }}
        />
      )}
      {sheet?.kind === 'edit' && (
        <EditSheet
          entry={sheet.entry}
          current={sheet.current}
          product={product}
          lang={lang}
          t={t}
          unit={unit}
          onCancel={() => setSheet(null)}
          onConfirm={(newQty) => {
            const r = store.correct(sheet.entry.id, newQty);
            if (!r.ok) return r.reason;
            setSheet(null);
            // No Undo here: undoLast() skips corrections, so it would reverse the whole original entry.
            showToast({ text: t.saved });
            return undefined;
          }}
        />
      )}
      {sheet?.kind === 'undo' && (
        <ConfirmDialog
          title={t.undo}
          body={undoConfirmText(lang, { what: `${t[TYPE_LABEL[sheet.entry.type]]} ${Math.abs(effectiveOf(sheet.entry, totals))} ${unit}` })}
          confirmLabel={t.undo}
          cancelLabel={t.cancel}
          onConfirm={doUndo}
          onCancel={() => setSheet(null)}
        />
      )}

      {toast && (
        <UndoToast
          toast={toast}
          t={t}
          // Undo only while the toast's entry is still the newest undoable one.
          canUndo={toast.entryId !== undefined && toast.entryId === undoId}
          onUndo={doUndo}
          onClose={() => setToast(null)}
        />
      )}
    </section>
  );
}

const effectiveOf = (e: LedgerEntry, totals: Map<string, number>) => e.qtyDelta + (totals.get(e.id) ?? 0);

// ---------- pieces ----------

const CHIP = {
  red: 'bg-red-100 text-red-700',
  amber: 'bg-amber-100 text-amber-800',
  ok: 'bg-green-100 text-green-700',
  stone: 'bg-stone-100 text-stone-700',
} as const;

function Chip({ tone, children }: { tone: keyof typeof CHIP; children: ReactNode }) {
  return <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${CHIP[tone]}`}>{children}</span>;
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-6">
      <h2 className="mb-2 text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="rounded-xl border border-stone-200 bg-stone-50 p-3 text-sm text-stone-600">{text}</p>;
}

function ActionButton({ onClick, icon, label, className }: { onClick: () => void; icon: string; label: string; className: string }) {
  return (
    <button type="button" onClick={onClick} className={`flex min-h-16 flex-col items-center justify-center rounded-xl px-1 py-2 text-sm font-semibold ${className}`}>
      <span className="text-xl" aria-hidden>{icon}</span>
      {label}
    </button>
  );
}

function SalesBars({ series, lang, empty, unit }: { series: { date: string; qty: number }[]; lang: Lang; empty: string; unit: string }) {
  const max = Math.max(...series.map((d) => d.qty));
  if (max === 0) return <Empty text={empty} />;
  const today = series[series.length - 1].date;
  return (
    <div className="rounded-xl border border-stone-200 px-2 pb-2 pt-3">
      <ul className="flex h-28 items-end gap-0.5" aria-label={series.map((d) => `${d.date}: ${d.qty}`).join(', ')}>
        {series.map((d) => (
          <li key={d.date} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end" title={`${formatDate(d.date, lang)}: ${d.qty} ${unit}`}>
            <span className="text-[10px] leading-none tabular-nums text-stone-600">{d.qty > 0 ? d.qty : ''}</span>
            <div
              className={`mt-0.5 w-full rounded-t ${d.date === today ? 'bg-brand' : 'bg-stone-300'}`}
              style={{ height: `${d.qty > 0 ? Math.max(4, (d.qty / max) * 80) : 0}px` }}
            />
            <span className={`mt-1 text-[10px] leading-none ${d.date === today ? 'font-bold text-stone-900' : 'text-stone-400'}`}>{formatWeekday(d.date, lang)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function signed(n: number) {
  return n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0';
}

function MovementItem(props: {
  row: MovementRow;
  t: Labels;
  lang: Lang;
  unit: string;
  editable: boolean;
  undoable: boolean;
  onEdit: () => void;
  onUndo: () => void;
}) {
  const { row, t, lang, unit } = props;
  const e = row.entry;
  const corrected = row.corrections.length > 0;
  const undone = corrected && row.effective === 0;
  const tone = e.type === 'sale' ? 'text-stone-900' : e.type === 'arrival' ? 'text-green-700' : e.type === 'damage' ? 'text-red-700' : 'text-stone-600';
  return (
    <li className="px-3 py-2">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold">
            {t[TYPE_LABEL[e.type]]}
            {undone && <span className="ml-2 rounded bg-stone-100 px-1.5 py-0.5 text-xs font-medium text-stone-600">{t.undone}</span>}
          </p>
          <p className="text-xs text-stone-500">
            {formatTime(e.at, lang)} · {e.source === 'voice' ? t.voice : t.manual}
          </p>
          {e.transcript && <p className="mt-0.5 text-xs italic text-stone-600">“{e.transcript}”</p>}
          {e.note && e.type !== 'correction' && <p className="mt-0.5 text-xs text-stone-600">{e.note}</p>}
        </div>
        <div className="shrink-0 text-right">
          <p className={`text-lg font-bold tabular-nums ${tone} ${corrected ? 'text-stone-400 line-through' : ''}`}>{signed(e.qtyDelta)}</p>
          {corrected && !undone && <p className={`text-lg font-bold tabular-nums ${tone}`}>{signed(row.effective)}</p>}
          <p className="text-xs text-stone-500">{unit}</p>
        </div>
      </div>

      {row.corrections.length > 0 && (
        <ul className="mt-1 space-y-1 border-l-2 border-stone-200 pl-3">
          {row.corrections.map((c) => (
            <li key={c.id} className="flex justify-between gap-2 text-xs text-stone-600">
              <span>
                ↳ {t.correction} · {formatTime(c.at, lang)}
                {c.note && <> · {c.note === 'undo' ? t.undo : c.note}</>}
              </span>
              <span className="tabular-nums">{signed(c.qtyDelta)}</span>
            </li>
          ))}
        </ul>
      )}

      {(props.editable || props.undoable) && !isSeedEntry(e) && (
        <div className="mt-2 flex gap-2">
          {props.editable && (
            <button type="button" onClick={props.onEdit} className="min-h-11 rounded-lg border border-stone-300 px-3 text-sm font-medium">
              ✏️ {t.editQty}
            </button>
          )}
          {props.undoable && (
            <button type="button" onClick={props.onUndo} className="min-h-11 rounded-lg border border-red-300 px-3 text-sm font-medium text-red-700">
              ↩︎ {t.undo}
            </button>
          )}
        </div>
      )}
    </li>
  );
}

// ---------- sheets ----------

/** Bottom sheet with Escape-to-cancel and focus on the first field. */
function SheetFrame({ title, onCancel, children }: { title: string; onCancel: () => void; children: ReactNode }) {
  const onCancelRef = useRef(onCancel);
  onCancelRef.current = onCancel;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCancelRef.current();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40" onClick={onCancel}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-white p-5 pb-8 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-lg font-semibold">{title}</h2>
        {children}
      </div>
    </div>
  );
}

type EntryValue = { action: Action; qty: number; expiry?: string; supplierId?: string };

function EntrySheet(props: {
  action: Action;
  product: Product;
  lang: Lang;
  t: Labels;
  unit: string;
  onCancel: () => void;
  /** Returns the store's reason on failure, undefined on success. */
  onConfirm: (v: EntryValue, toastText: string) => string | undefined;
}) {
  const { action, product, lang, t, unit } = props;
  const [qty, setQty] = useState('');
  const [expiry, setExpiry] = useState('');
  const [supplierId, setSupplierId] = useState(product.supplierId ?? '');
  const [errors, setErrors] = useState<{ qty?: string; expiry?: string }>({});
  const [pending, setPending] = useState<{ value: EntryValue; text: string } | null>(null);
  const [failure, setFailure] = useState<string>();
  const qtyRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const today = localDate(new Date());

  useEffect(() => (pending ? confirmRef : qtyRef).current?.focus(), [pending]);

  const review = () => {
    const q = validateQty(qty);
    const x = action === 'arrival' ? validateExpiry(expiry, today) : ({ ok: true, value: undefined } as const);
    setErrors({ qty: q.ok ? undefined : t[q.error], expiry: x.ok ? undefined : t[x.error] });
    if (!q.ok || !x.ok) return;
    const value: EntryValue = { action, qty: q.value, expiry: x.value, supplierId: action === 'arrival' ? supplierId || undefined : undefined };
    setFailure(undefined);
    setPending({ value, text: confirmText(lang, { action, qty: q.value, name: product.name, unit, expiryLabel: x.value ? formatDate(x.value, lang) : undefined }) });
  };

  const title = `${t[action]} · ${product.name}`;

  if (pending) {
    return (
      <SheetFrame title={title} onCancel={props.onCancel}>
        <p className="mt-3 text-xl font-semibold leading-snug">{pending.text}</p>
        {failure && (
          <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            {failure}
          </p>
        )}
        <div className="mt-5 grid gap-2">
          <button
            ref={confirmRef}
            type="button"
            onClick={() => setFailure(props.onConfirm(pending.value, `${t.saved} ✓ ${t[action]}: ${pending.value.qty} ${product.name} ${unit}`))}
            className="min-h-12 rounded-xl bg-brand text-base font-semibold text-white"
          >
            ✓ {t.confirm}
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setPending(null)} className="min-h-11 rounded-lg border border-stone-300 font-medium">
              ✏️ {t.edit}
            </button>
            <button type="button" onClick={props.onCancel} className="min-h-11 rounded-lg border border-stone-300 font-medium text-stone-600">
              {t.cancel}
            </button>
          </div>
        </div>
      </SheetFrame>
    );
  }

  return (
    <SheetFrame title={title} onCancel={props.onCancel}>
      <form
        className="mt-3 space-y-4"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          review();
        }}
      >
        <Field label={`${t.qty} (${unit})`} error={errors.qty} htmlFor="pd-qty">
          <input
            id="pd-qty"
            ref={qtyRef}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="off"
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            aria-invalid={!!errors.qty}
            className="min-h-12 w-full rounded-lg border border-stone-300 px-3 text-2xl tabular-nums"
          />
        </Field>
        {action === 'arrival' && (
          <>
            <Field label={t.expiryOptional} error={errors.expiry} htmlFor="pd-expiry">
              <input
                id="pd-expiry"
                type="date"
                min={today}
                value={expiry}
                onChange={(e) => setExpiry(e.target.value)}
                aria-invalid={!!errors.expiry}
                className="min-h-12 w-full rounded-lg border border-stone-300 bg-white px-3 text-base"
              />
            </Field>
            <Field label={t.supplier} htmlFor="pd-supplier">
              <select
                id="pd-supplier"
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                className="min-h-12 w-full rounded-lg border border-stone-300 bg-white px-3 text-base"
              >
                <option value="">—</option>
                {store.listSuppliers().map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </Field>
          </>
        )}
        <div className="grid grid-cols-2 gap-2 pt-1">
          <button type="button" onClick={props.onCancel} className="min-h-12 rounded-xl border border-stone-300 font-medium text-stone-600">
            {t.cancel}
          </button>
          <button type="submit" className="min-h-12 rounded-xl bg-brand font-semibold text-white">
            {t.save}
          </button>
        </div>
      </form>
    </SheetFrame>
  );
}

function EditSheet(props: {
  entry: LedgerEntry;
  current: number;
  product: Product;
  lang: Lang;
  t: Labels;
  unit: string;
  onCancel: () => void;
  onConfirm: (newQty: number) => string | undefined;
}) {
  const { t, unit, lang, product } = props;
  const [qty, setQty] = useState(String(props.current));
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState<number | null>(null);
  const [failure, setFailure] = useState<string>();
  const ref = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (pending === null) ref.current?.select();
    else confirmRef.current?.focus();
  }, [pending]);

  const title = `${t.editQty} · ${t[TYPE_LABEL[props.entry.type]]}`;

  if (pending !== null) {
    return (
      <SheetFrame title={title} onCancel={props.onCancel}>
        <p className="mt-3 text-xl font-semibold leading-snug">{editConfirmText(lang, { name: product.name, from: props.current, to: pending, unit })}</p>
        {failure && (
          <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            {failure}
          </p>
        )}
        <div className="mt-5 grid gap-2">
          <button ref={confirmRef} type="button" onClick={() => setFailure(props.onConfirm(pending))} className="min-h-12 rounded-xl bg-brand text-base font-semibold text-white">
            ✓ {t.confirm}
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setPending(null)} className="min-h-11 rounded-lg border border-stone-300 font-medium">
              ✏️ {t.edit}
            </button>
            <button type="button" onClick={props.onCancel} className="min-h-11 rounded-lg border border-stone-300 font-medium text-stone-600">
              {t.cancel}
            </button>
          </div>
        </div>
      </SheetFrame>
    );
  }

  return (
    <SheetFrame title={title} onCancel={props.onCancel}>
      <form
        className="mt-3 space-y-4"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          const q = validateQty(qty, 0);
          setError(q.ok ? undefined : t[q.error]);
          if (q.ok) {
            setFailure(undefined);
            setPending(q.value);
          }
        }}
      >
        <Field label={`${t.newQty} (${unit})`} error={error} htmlFor="pd-edit-qty">
          <input
            id="pd-edit-qty"
            ref={ref}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="off"
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            aria-invalid={!!error}
            className="min-h-12 w-full rounded-lg border border-stone-300 px-3 text-2xl tabular-nums"
          />
        </Field>
        <div className="grid grid-cols-2 gap-2 pt-1">
          <button type="button" onClick={props.onCancel} className="min-h-12 rounded-xl border border-stone-300 font-medium text-stone-600">
            {t.cancel}
          </button>
          <button type="submit" className="min-h-12 rounded-xl bg-brand font-semibold text-white">
            {t.save}
          </button>
        </div>
      </form>
    </SheetFrame>
  );
}

function Field({ label, error, htmlFor, children }: { label: string; error?: string; htmlFor: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1 block text-sm font-medium text-stone-700">
        {label}
      </label>
      {children}
      {error && (
        <p role="alert" className="mt-1 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

function UndoToast({ toast, t, canUndo, onUndo, onClose }: { toast: Toast; t: Labels; canUndo: boolean; onUndo: () => void; onClose: () => void }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 z-40 flex justify-center px-4">
      <div
        role="status"
        className={`pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-xl px-4 py-2 shadow-lg ${toast.error ? 'bg-red-700 text-white' : 'bg-stone-900 text-white'}`}
      >
        <p className="min-w-0 flex-1 text-sm">{toast.text}</p>
        {toast.entryId && (
          <button type="button" onClick={onUndo} disabled={!canUndo} className="min-h-11 shrink-0 rounded-lg px-3 text-sm font-bold text-amber-300 disabled:text-stone-500">
            ↩︎ {t.undo}
          </button>
        )}
        <button type="button" onClick={onClose} aria-label={t.cancel} className="min-h-11 min-w-11 shrink-0 text-lg text-stone-400">
          ×
        </button>
      </div>
    </div>
  );
}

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
        aria-labelledby="pd-confirm-title"
        aria-describedby="pd-confirm-body"
        className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="pd-confirm-title" className="text-lg font-semibold">{props.title}</h2>
        <p id="pd-confirm-body" className="mt-2 text-sm text-stone-600">{props.body}</p>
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
