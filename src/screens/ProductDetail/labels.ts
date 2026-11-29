/**
 * Local labels for the Product Detail screen (src/i18n is owned by the voice side).
 * Local language first; words shopkeepers already say in English stay English.
 */
import type { Lang, LedgerType, Unit } from '../../contracts/types';

const mr = {
  back: '‹ Stock',
  notFound: 'Product सापडला नाही',
  notFoundHint: 'हा product inventory मध्ये नाही.',
  backToInventory: 'Stock list वर जा',
  stockNow: 'आत्ताचा stock',
  minimum: (n: number) => `Minimum ${n}`,
  low: 'कमी stock',
  expiring: (d: number) => (d < 0 ? 'Expire झाले' : d === 0 ? 'आज expiry' : `Expiry ${d} दिवस`),
  ok: 'ठीक',
  sale: 'विक्री',
  arrival: 'नवीन stock',
  damage: 'खराब माल',
  correction: 'दुरुस्ती',
  batchesTitle: 'Batches',
  noBatches: 'Batch ची माहिती नाही',
  expiryUnknown: 'Expiry माहीत नाही',
  daysLeft: (d: number) => (d < 0 ? `${-d} दिवसांपूर्वी expire` : d === 0 ? 'आज expiry' : `${d} दिवस बाकी`),
  received: (d: string) => `आला ${d}`,
  remaining: 'बाकी',
  salesTitle: 'मागच्या 14 दिवसांची विक्री',
  noSales: 'मागच्या 14 दिवसांत विक्री नाही',
  supplierTitle: 'Supplier',
  noSupplier: 'Supplier ठरवलेला नाही',
  leadTime: (d: number) => `Delivery ${d} दिवसांत`,
  call: 'Call',
  movementsTitle: 'Stock हालचाल',
  noMovements: 'अजून कोणतीही हालचाल नाही',
  voice: '🎤 voice',
  manual: '✍️ manual',
  undone: 'Undo केले',
  corrected: (to: number) => `बदलून ${to}`,
  editQty: 'Qty बदला',
  undo: 'Undo',
  // form
  qty: 'Quantity',
  expiryOptional: 'Expiry date (ऐच्छिक)',
  supplier: 'Supplier',
  save: 'Save करा',
  confirm: 'हो, save करा',
  edit: 'बदला',
  cancel: 'रद्द करा',
  saved: 'Save झाले',
  undoneToast: 'Undo झाले',
  newQty: 'नवीन quantity',
  errRequired: 'Quantity लिहा',
  errWhole: '1 किंवा जास्त पूर्ण संख्या लिहा',
  errWhole0: '0 किंवा जास्त पूर्ण संख्या लिहा',
  errDate: 'योग्य तारीख निवडा',
  errPastDate: 'Expiry date मागची असू शकत नाही',
};

type Labels = typeof mr;

const hi: Labels = {
  back: '‹ Stock',
  notFound: 'Product नहीं मिला',
  notFoundHint: 'यह product inventory में नहीं है.',
  backToInventory: 'Stock list पर जाएँ',
  stockNow: 'अभी का stock',
  minimum: (n) => `Minimum ${n}`,
  low: 'कम stock',
  expiring: (d) => (d < 0 ? 'Expire हो गया' : d === 0 ? 'आज expiry' : `Expiry ${d} दिन`),
  ok: 'ठीक',
  sale: 'बिक्री',
  arrival: 'नया stock',
  damage: 'खराब माल',
  correction: 'सुधार',
  batchesTitle: 'Batches',
  noBatches: 'Batch की जानकारी नहीं',
  expiryUnknown: 'Expiry पता नहीं',
  daysLeft: (d) => (d < 0 ? `${-d} दिन पहले expire` : d === 0 ? 'आज expiry' : `${d} दिन बाकी`),
  received: (d) => `आया ${d}`,
  remaining: 'बाकी',
  salesTitle: 'पिछले 14 दिन की बिक्री',
  noSales: 'पिछले 14 दिन में बिक्री नहीं',
  supplierTitle: 'Supplier',
  noSupplier: 'Supplier तय नहीं है',
  leadTime: (d) => `Delivery ${d} दिन में`,
  call: 'Call',
  movementsTitle: 'Stock की हलचल',
  noMovements: 'अभी कोई हलचल नहीं',
  voice: '🎤 voice',
  manual: '✍️ manual',
  undone: 'Undo किया',
  corrected: (to) => `बदलकर ${to}`,
  editQty: 'Qty बदलें',
  undo: 'Undo',
  qty: 'Quantity',
  expiryOptional: 'Expiry date (वैकल्पिक)',
  supplier: 'Supplier',
  save: 'Save करें',
  confirm: 'हाँ, save करें',
  edit: 'बदलें',
  cancel: 'रद्द करें',
  saved: 'Save हो गया',
  undoneToast: 'Undo हो गया',
  newQty: 'नई quantity',
  errRequired: 'Quantity लिखें',
  errWhole: '1 या ज़्यादा पूरी संख्या लिखें',
  errWhole0: '0 या ज़्यादा पूरी संख्या लिखें',
  errDate: 'सही तारीख चुनें',
  errPastDate: 'Expiry date पिछली नहीं हो सकती',
};

const hinglish: Labels = {
  back: '‹ Stock',
  notFound: 'Product nahi mila',
  notFoundHint: 'Yeh product inventory mein nahi hai.',
  backToInventory: 'Stock list par jayein',
  stockNow: 'Abhi ka stock',
  minimum: (n) => `Minimum ${n}`,
  low: 'Low stock',
  expiring: (d) => (d < 0 ? 'Expired' : d === 0 ? 'Aaj expiry' : `Expiry ${d} din`),
  ok: 'OK',
  sale: 'Bikri',
  arrival: 'Naya stock',
  damage: 'Kharab maal',
  correction: 'Correction',
  batchesTitle: 'Batches',
  noBatches: 'Batch ki jaankari nahi',
  expiryUnknown: 'Expiry pata nahi',
  daysLeft: (d) => (d < 0 ? `${-d} din pehle expire` : d === 0 ? 'Aaj expiry' : `${d} din baaki`),
  received: (d) => `Aaya ${d}`,
  remaining: 'Baaki',
  salesTitle: 'Pichle 14 din ki bikri',
  noSales: 'Pichle 14 din mein bikri nahi',
  supplierTitle: 'Supplier',
  noSupplier: 'Supplier tay nahi hai',
  leadTime: (d) => `Delivery ${d} din mein`,
  call: 'Call',
  movementsTitle: 'Stock movement',
  noMovements: 'Abhi koi movement nahi',
  voice: '🎤 voice',
  manual: '✍️ manual',
  undone: 'Undo kiya',
  corrected: (to) => `Badal kar ${to}`,
  editQty: 'Qty badlein',
  undo: 'Undo',
  qty: 'Quantity',
  expiryOptional: 'Expiry date (optional)',
  supplier: 'Supplier',
  save: 'Save karein',
  confirm: 'Haan, save karein',
  edit: 'Badlein',
  cancel: 'Cancel',
  saved: 'Save ho gaya',
  undoneToast: 'Undo ho gaya',
  newQty: 'Nayi quantity',
  errRequired: 'Quantity likhein',
  errWhole: '1 ya zyada poori sankhya likhein',
  errWhole0: '0 ya zyada poori sankhya likhein',
  errDate: 'Sahi date chunein',
  errPastDate: 'Expiry date purani nahi ho sakti',
};

export const LABELS: Record<Lang, Labels> = { mr, hi, hinglish };
export type { Labels };

export type LabelKey = {
  [K in keyof Labels]: Labels[K] extends string ? K : never;
}[keyof Labels];

export const TYPE_LABEL: Record<LedgerType, LabelKey> = {
  sale: 'sale',
  arrival: 'arrival',
  damage: 'damage',
  correction: 'correction',
};

export const UNIT_LABELS: Record<Lang, Record<Unit, string>> = {
  mr: { packet: 'packets', kg: 'kg', litre: 'litre', piece: 'नग', box: 'box' },
  hi: { packet: 'packets', kg: 'kg', litre: 'litre', piece: 'पीस', box: 'box' },
  hinglish: { packet: 'packets', kg: 'kg', litre: 'litre', piece: 'piece', box: 'box' },
};

const LOCALE = { mr: 'mr-IN-u-nu-latn', hi: 'hi-IN-u-nu-latn', hinglish: 'en-IN' } as const;

/** "1 Dec" from YYYY-MM-DD, parsed as a calendar date (no timezone shift). */
export function formatDate(iso: string, lang: Lang): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return new Date(y, m - 1, d).toLocaleDateString(LOCALE[lang], { day: 'numeric', month: 'short' });
}

/** "29 Nov, 3:30 pm" from an ISO timestamp. */
export function formatTime(iso: string, lang: Lang): string {
  return new Date(iso).toLocaleString(LOCALE[lang], { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

/** Single-letter-ish weekday for the sales bars. */
export function formatWeekday(isoDate: string, lang: Lang): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(LOCALE[lang], { weekday: 'narrow' });
}
