/**
 * Local labels for the Alerts screen (src/i18n is owned by the voice side).
 * Local language first; words shopkeepers already say in English stay English.
 */
import type { Lang, Unit } from '../../contracts/types';

const mr = {
  title: 'Alerts',
  sumLow: 'कमी stock',
  sumExpiry: 'Expiry जवळ',
  sumSlow: 'कमी विक्री',
  allClear: 'सध्या कोणताही alert नाही',
  allClearHint: 'Stock, expiry आणि विक्री — सगळं ठीक आहे ✓',
  lowTitle: 'कमी stock',
  lowEmpty: 'सगळं ठीक आहे ✓ कोणताही product minimum पेक्षा कमी नाही',
  makeOrder: 'Order तयार करा',
  minimum: (n: number) => `Minimum ${n}`,
  short: (n: number) => (n > 0 ? `${n} कमी` : 'Minimum वर'),
  expiryTitle: 'Expiry जवळ',
  expiryEmpty: 'सगळं ठीक आहे ✓ लवकर expire होणारा माल नाही',
  daysLeft: (d: number) => (d < 0 ? `${-d} दिवसांपूर्वी expire` : d === 0 ? 'आज expiry' : d === 1 ? 'उद्या expiry' : `${d} दिवस बाकी`),
  sellFirst: 'आधी विका',
  checkReturn: 'Supplier ला return बद्दल विचारा',
  batches: (n: number) => `${n} batches`,
  slowTitle: 'कमी विक्री',
  slowRule: (n: number) => `${n} दिवसांत एकही विक्री नाही`,
  slowEmpty: 'सगळं ठीक आहे ✓ सगळे products विकले जात आहेत',
  neverSold: 'कधीच विकले नाही',
  lastSold: (d: number) => `शेवटची विक्री ${d} दिवसांपूर्वी`,
  inStock: (q: string) => `Stock ${q}`,
};

type Labels = typeof mr;

const hi: Labels = {
  title: 'Alerts',
  sumLow: 'कम stock',
  sumExpiry: 'Expiry पास',
  sumSlow: 'कम बिक्री',
  allClear: 'अभी कोई alert नहीं है',
  allClearHint: 'Stock, expiry और बिक्री — सब ठीक है ✓',
  lowTitle: 'कम stock',
  lowEmpty: 'सब ठीक है ✓ कोई product minimum से कम नहीं',
  makeOrder: 'Order तैयार करें',
  minimum: (n) => `Minimum ${n}`,
  short: (n) => (n > 0 ? `${n} कम` : 'Minimum पर'),
  expiryTitle: 'Expiry पास',
  expiryEmpty: 'सब ठीक है ✓ जल्दी expire होने वाला माल नहीं',
  daysLeft: (d) => (d < 0 ? `${-d} दिन पहले expire` : d === 0 ? 'आज expiry' : d === 1 ? 'कल expiry' : `${d} दिन बाकी`),
  sellFirst: 'पहले बेचें',
  checkReturn: 'Supplier से return के बारे में पूछें',
  batches: (n) => `${n} batches`,
  slowTitle: 'कम बिक्री',
  slowRule: (n) => `${n} दिन में एक भी बिक्री नहीं`,
  slowEmpty: 'सब ठीक है ✓ सारे products बिक रहे हैं',
  neverSold: 'कभी नहीं बिका',
  lastSold: (d) => `आखिरी बिक्री ${d} दिन पहले`,
  inStock: (q) => `Stock ${q}`,
};

const hinglish: Labels = {
  title: 'Alerts',
  sumLow: 'Low stock',
  sumExpiry: 'Expiry soon',
  sumSlow: 'Slow selling',
  allClear: 'Abhi koi alert nahi hai',
  allClearHint: 'Stock, expiry aur bikri — sab theek hai ✓',
  lowTitle: 'Low stock',
  lowEmpty: 'Sab theek hai ✓ koi product minimum se kam nahi',
  makeOrder: 'Order taiyar karein',
  minimum: (n) => `Minimum ${n}`,
  short: (n) => (n > 0 ? `${n} kam` : 'Minimum par'),
  expiryTitle: 'Expiry soon',
  expiryEmpty: 'Sab theek hai ✓ jaldi expire hone wala maal nahi',
  daysLeft: (d) => (d < 0 ? `${-d} din pehle expire` : d === 0 ? 'Aaj expiry' : d === 1 ? 'Kal expiry' : `${d} din baaki`),
  sellFirst: 'Pehle bechein',
  checkReturn: 'Supplier se return ke baare mein poochein',
  batches: (n) => `${n} batches`,
  slowTitle: 'Slow selling',
  slowRule: (n) => `${n} din mein ek bhi bikri nahi`,
  slowEmpty: 'Sab theek hai ✓ saare products bik rahe hain',
  neverSold: 'Kabhi nahi bika',
  lastSold: (d) => `Aakhri bikri ${d} din pehle`,
  inStock: (q) => `Stock ${q}`,
};

export const LABELS: Record<Lang, Labels> = { mr, hi, hinglish };
export type { Labels };

export const UNIT_LABELS: Record<Lang, Record<Unit, string>> = {
  mr: { packet: 'packets', kg: 'kg', litre: 'litre', piece: 'नग', box: 'box' },
  hi: { packet: 'packets', kg: 'kg', litre: 'litre', piece: 'पीस', box: 'box' },
  hinglish: { packet: 'packets', kg: 'kg', litre: 'litre', piece: 'piece', box: 'box' },
};
