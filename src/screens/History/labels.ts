/**
 * Local labels for the History screen (src/i18n is owned by the voice side).
 * Local language first; words shopkeepers already say in English stay English.
 */
import type { Lang, LedgerType, Unit } from '../../contracts/types';
import type { Tab } from './historyView';

const mr = {
  title: 'History',
  tabs: { all: 'सगळे', sale: 'विक्री', arrival: 'आवक', correction: 'दुरुस्ती', orders: 'Approved orders' } as Record<Tab, string>,
  types: { sale: 'विक्री', arrival: 'आवक', damage: 'खराब माल', correction: 'दुरुस्ती' } as Record<LedgerType, string>,
  voice: '🎤 आवाजाने',
  manual: '✍️ हाताने',
  today: 'आज',
  yesterday: 'काल',
  undone: 'Undo केले',
  corrects: (type: string, qty: number) => `दुरुस्ती: ${type} ${qty}`,
  originalOn: (when: string) => `मूळ नोंद ${when}`,
  originalMissing: 'मूळ नोंद सापडली नाही',
  undoNote: 'Undo',
  empty: 'अजून काही नोंद नाही',
  emptyOrders: 'अजून कोणता order approve केलेला नाही',
  more: (n: number) => `आणखी दाखवा (${n})`,
  total: 'एकूण',
  budget: 'Budget',
  approvedOn: (when: string) => `Approve केला ${when}`,
  statusLocal: 'Approve केला, distributor ला पाठवला नाही (prototype)',
  suppliers: (n: number) => `${n} suppliers`,
  items: (n: number) => `${n} items`,
  subtotal: 'Subtotal',
  priceUnknown: 'किंमत माहीत नाही',
  unknownLines: (n: number) => `${n} items ची किंमत माहीत नाही`,
  deferred: 'पुढच्या वेळी (budget मध्ये बसले नाही)',
  noSupplier: 'Supplier ठरवलेला नाही',
  showDetails: 'तपशील दाखवा',
  hideDetails: 'तपशील लपवा',
};

type Labels = typeof mr;

const hi: Labels = {
  title: 'History',
  tabs: { all: 'सब', sale: 'बिक्री', arrival: 'आवक', correction: 'सुधार', orders: 'Approved orders' },
  types: { sale: 'बिक्री', arrival: 'आवक', damage: 'खराब माल', correction: 'सुधार' },
  voice: '🎤 आवाज़ से',
  manual: '✍️ हाथ से',
  today: 'आज',
  yesterday: 'कल',
  undone: 'Undo किया',
  corrects: (type, qty) => `सुधार: ${type} ${qty}`,
  originalOn: (when) => `मूल entry ${when}`,
  originalMissing: 'मूल entry नहीं मिली',
  undoNote: 'Undo',
  empty: 'अभी कोई entry नहीं',
  emptyOrders: 'अभी कोई order approve नहीं हुआ',
  more: (n) => `और दिखाएँ (${n})`,
  total: 'कुल',
  budget: 'Budget',
  approvedOn: (when) => `Approve हुआ ${when}`,
  statusLocal: 'Approve हुआ, distributor को नहीं भेजा (prototype)',
  suppliers: (n) => `${n} suppliers`,
  items: (n) => `${n} items`,
  subtotal: 'Subtotal',
  priceUnknown: 'कीमत पता नहीं',
  unknownLines: (n) => `${n} items की कीमत पता नहीं`,
  deferred: 'अगली बार (budget में नहीं आए)',
  noSupplier: 'Supplier तय नहीं है',
  showDetails: 'Details दिखाएँ',
  hideDetails: 'Details छुपाएँ',
};

const hinglish: Labels = {
  title: 'History',
  tabs: { all: 'Sab', sale: 'Bikri', arrival: 'Aavak', correction: 'Correction', orders: 'Approved orders' },
  types: { sale: 'Bikri', arrival: 'Aavak', damage: 'Kharab maal', correction: 'Correction' },
  voice: '🎤 Voice se',
  manual: '✍️ Haath se',
  today: 'Aaj',
  yesterday: 'Kal',
  undone: 'Undo kiya',
  corrects: (type, qty) => `Correction: ${type} ${qty}`,
  originalOn: (when) => `Original entry ${when}`,
  originalMissing: 'Original entry nahi mili',
  undoNote: 'Undo',
  empty: 'Abhi koi entry nahi',
  emptyOrders: 'Abhi koi order approve nahi hua',
  more: (n) => `Aur dikhayein (${n})`,
  total: 'Total',
  budget: 'Budget',
  approvedOn: (when) => `Approve hua ${when}`,
  statusLocal: 'Approve hua, distributor ko nahi bheja (prototype)',
  suppliers: (n) => `${n} suppliers`,
  items: (n) => `${n} items`,
  subtotal: 'Subtotal',
  priceUnknown: 'Price pata nahi',
  unknownLines: (n) => `${n} items ka price pata nahi`,
  deferred: 'Agli baar (budget mein nahi aaye)',
  noSupplier: 'Supplier tay nahi hai',
  showDetails: 'Details dikhayein',
  hideDetails: 'Details chhupayein',
};

export const LABELS: Record<Lang, Labels> = { mr, hi, hinglish };
export type { Labels };

export const UNIT_LABELS: Record<Lang, Record<Unit, string>> = {
  mr: { packet: 'packets', kg: 'kg', litre: 'litre', piece: 'नग', box: 'box' },
  hi: { packet: 'packets', kg: 'kg', litre: 'litre', piece: 'पीस', box: 'box' },
  hinglish: { packet: 'packets', kg: 'kg', litre: 'litre', piece: 'piece', box: 'box' },
};

/** Singular, for prices: "₹13 / packet". */
export const UNIT_SINGULAR: Record<Lang, Record<Unit, string>> = {
  mr: { packet: 'packet', kg: 'kg', litre: 'litre', piece: 'नग', box: 'box' },
  hi: { packet: 'packet', kg: 'kg', litre: 'litre', piece: 'पीस', box: 'box' },
  hinglish: { packet: 'packet', kg: 'kg', litre: 'litre', piece: 'piece', box: 'box' },
};

// Latin digits everywhere so dates match quantities and prices on screen.
const LOCALE = { mr: 'mr-IN-u-nu-latn', hi: 'hi-IN-u-nu-latn', hinglish: 'en-IN' } as const;

/** "3:30 pm" */
export const formatClock = (iso: string, lang: Lang) => new Date(iso).toLocaleTimeString(LOCALE[lang], { hour: 'numeric', minute: '2-digit' });

/** "28 Nov" from a local YYYY-MM-DD. */
export function formatDay(day: string, lang: Lang): string {
  const [y, m, d] = day.split('-').map(Number);
  if (!y || !m || !d) return day;
  return new Date(y, m - 1, d).toLocaleDateString(LOCALE[lang], { day: 'numeric', month: 'short', year: undefined });
}

/** "28 Nov, 3:30 pm" */
export const formatDateTime = (iso: string, lang: Lang) =>
  new Date(iso).toLocaleString(LOCALE[lang], { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
