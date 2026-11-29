/**
 * Read-only audit trail: stock movements (with corrections under their originals)
 * and approved orders. Never writes to the store. Rules live in historyView.ts.
 */
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { ApprovedPO, Lang, LedgerEntry, LedgerType } from '../../contracts/types';
import { store, useStoreVersion } from '../../store';
import { formatClock, formatDateTime, formatDay, LABELS, UNIT_LABELS, UNIT_SINGULAR, type Labels } from './labels';
import {
  groupByDay,
  netEffect,
  netEffectText,
  PAGE_SIZE,
  paginate,
  poSummary,
  rowsForTab,
  rupees,
  signed,
  sortPOs,
  TABS,
  type CorrectionRow,
  type DayLabel,
  type EntryRow,
  type Tab,
} from './historyView';

export default function History() {
  useStoreVersion();
  const lang = store.getSettings().lang;
  const t = LABELS[lang];
  const [tab, setTab] = useState<Tab>('all');
  const [shown, setShown] = useState(PAGE_SIZE);

  const selectTab = (next: Tab) => {
    setTab(next);
    setShown(PAGE_SIZE);
  };

  return (
    <section className="p-4">
      <h1 className="text-2xl font-bold">{t.title}</h1>

      <div role="tablist" aria-label={t.title} className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        {TABS.map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={tab === k}
            onClick={(e) => {
              selectTab(k);
              e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' });
            }}
            className={`min-h-11 shrink-0 whitespace-nowrap rounded-full border px-4 text-sm font-semibold ${
              tab === k ? 'border-stone-900 bg-stone-900 text-white' : 'border-stone-300 bg-white text-stone-700'
            }`}
          >
            {t.tabs[k]}
          </button>
        ))}
      </div>

      <div role="tabpanel" className="mt-4">
        {tab === 'orders' ? <Orders lang={lang} t={t} /> : <Movements tab={tab} lang={lang} t={t} shown={shown} onMore={() => setShown((n) => n + PAGE_SIZE)} />}
      </div>
    </section>
  );
}

// ---------- movements ----------

const TYPE_CHIP: Record<LedgerType, string> = {
  sale: 'bg-amber-100 text-amber-800',
  arrival: 'bg-green-100 text-green-700',
  damage: 'bg-red-100 text-red-700',
  correction: 'bg-sky-100 text-sky-800',
};

const QTY_TONE: Record<LedgerType, string> = {
  sale: 'text-stone-900',
  arrival: 'text-green-700',
  damage: 'text-red-700',
  correction: 'text-sky-800',
};

function Movements({ tab, lang, t, shown, onMore }: { tab: Tab; lang: Lang; t: Labels; shown: number; onMore: () => void }) {
  const rows = rowsForTab(store.getHistory(), tab);
  if (rows.length === 0) return <Empty text={t.empty} />;
  const { visible, remaining } = paginate(rows, shown);
  const groups = groupByDay(visible, new Date());

  return (
    <>
      {groups.map((g) => (
        <section key={g.day} className="mb-4" aria-label={dayText(g.label, lang, t)}>
          <h2 className="sticky top-0 z-10 bg-white/95 py-1 text-sm font-semibold text-stone-500">{dayText(g.label, lang, t)}</h2>
          <ul className="divide-y divide-stone-100 overflow-hidden rounded-xl border border-stone-200">
            {g.rows.map((r) => (r.kind === 'entry' ? <EntryItem key={r.entry.id} row={r} lang={lang} t={t} /> : <CorrectionItem key={r.entry.id} row={r} lang={lang} t={t} />))}
          </ul>
        </section>
      ))}
      {remaining > 0 && (
        <button type="button" onClick={onMore} className="min-h-12 w-full rounded-xl border border-stone-300 bg-stone-50 font-semibold text-stone-800">
          {t.more(remaining)}
        </button>
      )}
    </>
  );
}

function dayText(label: DayLabel, lang: Lang, t: Labels) {
  return label.kind === 'today' ? t.today : label.kind === 'yesterday' ? t.yesterday : formatDay(label.date, lang);
}

function unitOf(productId: string, lang: Lang) {
  const p = store.getProduct(productId);
  return p ? UNIT_LABELS[lang][p.unit] : '';
}

function ProductName({ id }: { id: string }) {
  const p = store.getProduct(id);
  if (!p) return <span className="font-semibold text-stone-500">{id}</span>;
  return (
    <Link to={`/product/${id}`} className="font-semibold text-brand underline-offset-2 active:underline">
      {p.name}
    </Link>
  );
}

function Chip({ type, t }: { type: LedgerType; t: Labels }) {
  return <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${TYPE_CHIP[type]}`}>{t.types[type]}</span>;
}

function Meta({ e, lang, t, withDate }: { e: LedgerEntry; lang: Lang; t: Labels; withDate?: boolean }) {
  return (
    <p className="text-xs text-stone-500">
      {withDate ? formatDateTime(e.at, lang) : formatClock(e.at, lang)} · {e.source === 'voice' ? t.voice : t.manual}
    </p>
  );
}

function Extra({ e }: { e: LedgerEntry }) {
  return (
    <>
      {e.transcript && <p className="mt-0.5 break-words text-xs italic text-stone-600">“{e.transcript}”</p>}
      {e.note && <p className="mt-0.5 break-words text-xs text-stone-600">{e.note}</p>}
    </>
  );
}

function EntryItem({ row, lang, t }: { row: EntryRow; lang: Lang; t: Labels }) {
  const e = row.entry;
  const unit = unitOf(e.productId, lang);
  const net = netEffect(row);
  return (
    <li className="px-3 py-2">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <ProductName id={e.productId} />
            <Chip type={e.type} t={t} />
            {net?.undone && <span className="rounded bg-stone-100 px-1.5 py-0.5 text-xs font-medium text-stone-600">{t.undone}</span>}
          </div>
          <Meta e={e} lang={lang} t={t} />
          <Extra e={e} />
        </div>
        <div className="shrink-0 text-right">
          <p className={`text-lg font-bold tabular-nums ${QTY_TONE[e.type]} ${net ? 'text-stone-400 line-through' : ''}`}>{signed(e.qtyDelta)}</p>
          <p className="text-xs text-stone-500">{unit}</p>
        </div>
      </div>

      {row.corrections.length > 0 && (
        <ul className="mt-2 space-y-1 border-l-2 border-sky-200 pl-3">
          {row.corrections.map((c) => (
            <li key={c.id} className="text-xs text-stone-700">
              <div className="flex justify-between gap-2">
                <span>
                  ↳ <span className="font-semibold text-sky-800">{t.types.correction}</span> · {formatDateTime(c.at, lang)} · {c.source === 'voice' ? t.voice : t.manual}
                </span>
                <span className="shrink-0 font-semibold tabular-nums text-sky-800">{signed(c.qtyDelta)}</span>
              </div>
              {c.transcript && <p className="break-words italic text-stone-600">“{c.transcript}”</p>}
              {c.note && <p className="break-words text-stone-600">{c.note === 'undo' ? t.undoNote : c.note}</p>}
            </li>
          ))}
          {net && (
            <li className="text-sm font-semibold tabular-nums text-stone-900">
              = {netEffectText(net)} {unit}
            </li>
          )}
        </ul>
      )}
    </li>
  );
}

function CorrectionItem({ row, lang, t }: { row: CorrectionRow; lang: Lang; t: Labels }) {
  const e = row.entry;
  const o = row.original;
  return (
    <li className="px-3 py-2">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <ProductName id={e.productId} />
            <Chip type="correction" t={t} />
          </div>
          <Meta e={e} lang={lang} t={t} />
          {o ? (
            <p className="mt-0.5 text-sm text-stone-800">
              {t.corrects(t.types[o.type], Math.abs(o.qtyDelta))} <span className="text-xs text-stone-500">· {t.originalOn(formatDateTime(o.at, lang))}</span>
            </p>
          ) : (
            <p className="mt-0.5 text-xs text-amber-800">{t.originalMissing}</p>
          )}
          {e.transcript && <p className="mt-0.5 break-words text-xs italic text-stone-600">“{e.transcript}”</p>}
          {e.note && <p className="mt-0.5 break-words text-xs text-stone-600">{e.note === 'undo' ? t.undoNote : e.note}</p>}
        </div>
        <div className="shrink-0 text-right">
          <p className="text-lg font-bold tabular-nums text-sky-800">{signed(e.qtyDelta)}</p>
          <p className="text-xs text-stone-500">{unitOf(e.productId, lang)}</p>
        </div>
      </div>
    </li>
  );
}

// ---------- approved orders ----------

function Orders({ lang, t }: { lang: Lang; t: Labels }) {
  const pos = sortPOs(store.listApprovedPOs());
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  if (pos.length === 0) return <Empty text={t.emptyOrders} />;
  const toggle = (id: string) =>
    setOpen((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  return (
    <ul className="space-y-3">
      {pos.map((po) => (
        <OrderCard key={po.id} po={po} lang={lang} t={t} expanded={open.has(po.id)} onToggle={() => toggle(po.id)} />
      ))}
    </ul>
  );
}

function OrderCard({ po, lang, t, expanded, onToggle }: { po: ApprovedPO; lang: Lang; t: Labels; expanded: boolean; onToggle: () => void }) {
  const s = poSummary(po);
  const suppliers = new Map(store.listSuppliers().map((x) => [x.id, x.name]));
  const bodyId = `po-${po.id}`;
  return (
    <li className="overflow-hidden rounded-xl border border-stone-200">
      <button type="button" onClick={onToggle} aria-expanded={expanded} aria-controls={bodyId} className="block w-full px-3 py-3 text-left active:bg-stone-50">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm text-stone-500">{t.approvedOn(formatDateTime(s.approvedAt, lang))}</p>
            <p className="mt-0.5 text-xs text-stone-500">
              {t.suppliers(s.supplierCount)} · {t.items(s.lineCount)} · {t.budget} {rupees(s.budget)}
            </p>
          </div>
          <div className="shrink-0 text-right">
            <p className="text-xs text-stone-500">{t.total}</p>
            <p className="text-xl font-bold tabular-nums">{rupees(s.total)}</p>
          </div>
        </div>
        <p className="mt-2 rounded-lg bg-sky-50 px-2 py-1 text-xs text-sky-900">
          {t.statusLocal}
          {lang !== 'hinglish' && <span className="block text-sky-700">{s.statusEn}</span>}
        </p>
        {s.unknownPriceLines > 0 && <p className="mt-1 text-xs text-amber-800">{t.unknownLines(s.unknownPriceLines)}</p>}
        <p className="mt-2 text-center text-sm font-semibold text-brand">
          {expanded ? '▲' : '▼'} {expanded ? t.hideDetails : t.showDetails}
        </p>
      </button>

      {expanded && (
        <div id={bodyId} className="border-t border-stone-100 bg-stone-50/60 px-3 py-2">
          {po.bySupplier.map((g) => (
            <div key={g.supplierId} className="py-2">
              <p className="text-sm font-semibold">{g.supplierId === 'unknown' ? t.noSupplier : suppliers.get(g.supplierId) ?? g.supplierId}</p>
              <ul className="mt-1 divide-y divide-stone-200/70">
                {g.lines.map((l) => {
                  const p = store.getProduct(l.productId);
                  return (
                    <li key={l.productId} className="flex items-start justify-between gap-3 py-1.5 text-sm">
                      <div className="min-w-0">
                        <p className="truncate">{p?.name ?? l.productId}</p>
                        <p className="text-xs text-stone-500">
                          {l.qty} {p ? UNIT_LABELS[lang][p.unit] : ''} ·{' '}
                          {l.unitCost === undefined ? <span className="text-amber-800">{t.priceUnknown}</span> : `${rupees(l.unitCost)} / ${p ? UNIT_SINGULAR[lang][p.unit] : ''}`}
                        </p>
                      </div>
                      <p className="shrink-0 tabular-nums">{l.lineTotal === undefined ? '—' : rupees(l.lineTotal)}</p>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-1 flex justify-between border-t border-stone-200 pt-1 text-sm font-semibold">
                <span>{t.subtotal}</span>
                <span className="tabular-nums">{rupees(g.subtotal)}</span>
              </p>
            </div>
          ))}
          {po.deferred.length > 0 && (
            <div className="py-2">
              <p className="text-sm font-semibold text-stone-600">{t.deferred}</p>
              <ul className="mt-1 space-y-1">
                {po.deferred.map((d) => (
                  <li key={d.productId} className="text-sm text-stone-600">
                    {store.getProduct(d.productId)?.name ?? d.productId} · {d.suggestedQty} {unitOf(d.productId, lang)}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </li>
  );
}

function Empty({ text }: { text: string }): ReactNode {
  return <p className="rounded-xl border border-stone-200 bg-stone-50 p-4 text-center text-sm text-stone-600">{text}</p>;
}
