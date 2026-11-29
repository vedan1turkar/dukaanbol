/**
 * Local labels for the Procurement screen (src/i18n is owned by the voice side).
 * Local language first; words shopkeepers already say in English stay English.
 */
import type { Lang, Unit } from '../../contracts/types';

const mr = {
  title: 'Order',
  subtitle: (n: number) => `${n} products पुन्हा मागवायला हवेत`,
  emptyTitle: 'आज काही order करायची गरज नाही ✓',
  emptyHint: 'सगळ्या products चा stock पुरेसा आहे.',
  stock: (q: string) => `Stock ${q}`,
  suggested: 'मागवा',
  priceUnknown: 'किंमत माहीत नाही',
  noSupplier: 'Supplier ठरवलेला नाही',
  high: 'तातडीचे',
  medium: 'लवकर',
  low: 'नंतर चालेल',
  limitedData: 'कमी data',
  limitedDataHint: 'विक्रीचा इतिहास कमी आहे, म्हणून minimum stock वरून अंदाज.',
  totalLabel: 'अंदाजे एकूण',
  totalExcludes: (n: number) => `${n} items ची किंमत माहीत नाही — ते एकूणात धरलेले नाहीत.`,
  budget: 'आजचे budget (₹)',
  budgetPlaceholder: 'उदा. 3000',
  enough: 'Budget पुरेसा आहे ✓',
  notEnough: 'Budget कमी आहे, काही items पुढे ढकलले जातील',
  prepare: 'Order तयार करा',
  noteNotApproved: 'पुढच्या screen वर तपासून approve करा. आत्ता काहीही पाठवले जात नाही.',
  errBudgetRequired: 'Budget लिहा',
  errBudgetWhole: '0 पेक्षा जास्त पूर्ण रक्कम लिहा',
};

type Labels = typeof mr;

const hi: Labels = {
  title: 'Order',
  subtitle: (n) => `${n} products फिर से मँगाने हैं`,
  emptyTitle: 'आज कुछ order करने की ज़रूरत नहीं ✓',
  emptyHint: 'सारे products का stock काफ़ी है.',
  stock: (q) => `Stock ${q}`,
  suggested: 'मँगाएँ',
  priceUnknown: 'कीमत पता नहीं',
  noSupplier: 'Supplier तय नहीं है',
  high: 'तुरंत',
  medium: 'जल्दी',
  low: 'बाद में चलेगा',
  limitedData: 'कम data',
  limitedDataHint: 'बिक्री का इतिहास कम है, इसलिए minimum stock से अंदाज़ा.',
  totalLabel: 'अंदाज़न कुल',
  totalExcludes: (n) => `${n} items की कीमत पता नहीं — वे कुल में नहीं जोड़े गए.`,
  budget: 'आज का budget (₹)',
  budgetPlaceholder: 'जैसे 3000',
  enough: 'Budget काफ़ी है ✓',
  notEnough: 'Budget कम है, कुछ items आगे टाले जाएँगे',
  prepare: 'Order तैयार करें',
  noteNotApproved: 'अगली screen पर जाँच कर approve करें. अभी कुछ भी भेजा नहीं जाता.',
  errBudgetRequired: 'Budget लिखें',
  errBudgetWhole: '0 से ज़्यादा पूरी रकम लिखें',
};

const hinglish: Labels = {
  title: 'Order',
  subtitle: (n) => `${n} products dobara mangwane hain`,
  emptyTitle: 'Aaj kuch order karne ki zaroorat nahi ✓',
  emptyHint: 'Saare products ka stock kaafi hai.',
  stock: (q) => `Stock ${q}`,
  suggested: 'Mangwayein',
  priceUnknown: 'Price pata nahi',
  noSupplier: 'Supplier tay nahi hai',
  high: 'Urgent',
  medium: 'Jaldi',
  low: 'Baad mein',
  limitedData: 'Kam data',
  limitedDataHint: 'Bikri ki history kam hai, isliye minimum stock se andaza.',
  totalLabel: 'Andazan total',
  totalExcludes: (n) => `${n} items ka price pata nahi — total mein nahi jode gaye.`,
  budget: 'Aaj ka budget (₹)',
  budgetPlaceholder: 'jaise 3000',
  enough: 'Budget kaafi hai ✓',
  notEnough: 'Budget kam hai, kuch items aage tale jayenge',
  prepare: 'Order taiyar karein',
  noteNotApproved: 'Agli screen par check karke approve karein. Abhi kuch bhi bheja nahi jaata.',
  errBudgetRequired: 'Budget likhein',
  errBudgetWhole: '0 se zyada poori rakam likhein',
};

export const LABELS: Record<Lang, Labels> = { mr, hi, hinglish };
export type { Labels };

export type LabelKey = {
  [K in keyof Labels]: Labels[K] extends string ? K : never;
}[keyof Labels];

export const UNIT_LABELS: Record<Lang, Record<Unit, string>> = {
  mr: { packet: 'packets', kg: 'kg', litre: 'litre', piece: 'नग', box: 'box' },
  hi: { packet: 'packets', kg: 'kg', litre: 'litre', piece: 'पीस', box: 'box' },
  hinglish: { packet: 'packets', kg: 'kg', litre: 'litre', piece: 'piece', box: 'box' },
};
