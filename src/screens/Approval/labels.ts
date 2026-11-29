/**
 * Local labels for the Approval screen (src/i18n is owned by the voice side).
 * Local language first; words shopkeepers already say in English stay English.
 */
import type { Lang, Unit } from '../../contracts/types';

const mr = {
  title: 'Order approve करा',
  budgetLabel: 'आजचे purchasing budget (₹)',
  build: 'Order तयार करा',
  noDraftHint: 'Budget सांगा, DukaanBol कमी होत असलेल्या stock साठी order तयार करेल.',
  agentTitle: 'DukaanBol ने काय केले',
  skip: 'सगळे दाखवा',
  budget: 'Budget',
  total: 'एकूण',
  remaining: 'बाकी',
  subtotal: 'Subtotal',
  unknownSupplier: 'Supplier माहीत नाही',
  priceUnknown: 'किंमत माहीत नाही',
  unknownWarning: 'काही products ची किंमत माहीत नाही. एकूण रकमेत ती धरलेली नाही.',
  deferredTitle: 'पुढच्या वेळी',
  deferredHint: 'Budget मध्ये बसले नाहीत',
  overBudget: (n: string) => `Budget पेक्षा ${n} जास्त`,
  overBudgetShort: 'Budget पेक्षा जास्त — quantity कमी करा',
  emptyOrder: 'Order मध्ये एकही product नाही',
  decrease: 'कमी करा',
  increase: 'वाढवा',
  qty: 'Quantity',
  resetEdits: 'बदल रद्द करा',
  approve: 'Approve करा',
  reject: 'Reject करा',
  rejectTitle: 'हा order reject करायचा?',
  rejectBody: 'हा order save होणार नाही. तुम्ही नवीन budget देऊन पुन्हा order तयार करू शकता.',
  rejectConfirm: 'हो, reject करा',
  cancel: 'रद्द करा',
  approvedTitle: 'Order approve झाला',
  approvedLocal: 'Distributor ला पाठवलेला नाही (prototype)',
  seeHistory: 'History मध्ये पहा',
  errBudgetRequired: 'Budget लिहा',
  errBudgetWhole: '0 पेक्षा जास्त पूर्ण रुपये लिहा',
};

type Labels = typeof mr;

const hi: Labels = {
  title: 'Order approve करें',
  budgetLabel: 'आज का purchasing budget (₹)',
  build: 'Order तैयार करें',
  noDraftHint: 'Budget बताइए, DukaanBol कम होते stock के लिए order तैयार करेगा.',
  agentTitle: 'DukaanBol ने क्या किया',
  skip: 'सब दिखाएँ',
  budget: 'Budget',
  total: 'कुल',
  remaining: 'बाकी',
  subtotal: 'Subtotal',
  unknownSupplier: 'Supplier पता नहीं',
  priceUnknown: 'कीमत पता नहीं',
  unknownWarning: 'कुछ products की कीमत पता नहीं है. कुल रकम में वह नहीं जोड़ी गई.',
  deferredTitle: 'अगली बार',
  deferredHint: 'Budget में नहीं आए',
  overBudget: (n) => `Budget से ${n} ज़्यादा`,
  overBudgetShort: 'Budget से ज़्यादा — quantity कम करें',
  emptyOrder: 'Order में कोई product नहीं है',
  decrease: 'कम करें',
  increase: 'बढ़ाएँ',
  qty: 'Quantity',
  resetEdits: 'बदलाव रद्द करें',
  approve: 'Approve करें',
  reject: 'Reject करें',
  rejectTitle: 'यह order reject करना है?',
  rejectBody: 'यह order save नहीं होगा. आप नया budget देकर फिर से order बना सकते हैं.',
  rejectConfirm: 'हाँ, reject करें',
  cancel: 'रद्द करें',
  approvedTitle: 'Order approve हो गया',
  approvedLocal: 'Distributor को नहीं भेजा गया (prototype)',
  seeHistory: 'History में देखें',
  errBudgetRequired: 'Budget लिखें',
  errBudgetWhole: '0 से ज़्यादा पूरे रुपये लिखें',
};

const hinglish: Labels = {
  title: 'Order approve karein',
  budgetLabel: 'Aaj ka purchasing budget (₹)',
  build: 'Order taiyar karein',
  noDraftHint: 'Budget batayein, DukaanBol kam hote stock ke liye order banayega.',
  agentTitle: 'DukaanBol ne kya kiya',
  skip: 'Sab dikhayein',
  budget: 'Budget',
  total: 'Total',
  remaining: 'Baaki',
  subtotal: 'Subtotal',
  unknownSupplier: 'Supplier pata nahi',
  priceUnknown: 'Price pata nahi',
  unknownWarning: 'Kuch products ka price pata nahi hai. Total mein nahi joda gaya.',
  deferredTitle: 'Agli baar',
  deferredHint: 'Budget mein nahi aaye',
  overBudget: (n) => `Budget se ${n} zyada`,
  overBudgetShort: 'Budget se zyada — quantity kam karein',
  emptyOrder: 'Order mein koi product nahi hai',
  decrease: 'Kam karein',
  increase: 'Badhayein',
  qty: 'Quantity',
  resetEdits: 'Changes cancel karein',
  approve: 'Approve karein',
  reject: 'Reject karein',
  rejectTitle: 'Yeh order reject karna hai?',
  rejectBody: 'Yeh order save nahi hoga. Naya budget dekar phir se order bana sakte hain.',
  rejectConfirm: 'Haan, reject karein',
  cancel: 'Cancel',
  approvedTitle: 'Order approve ho gaya',
  approvedLocal: 'Distributor ko nahi bheja gaya (prototype)',
  seeHistory: 'History mein dekhein',
  errBudgetRequired: 'Budget likhein',
  errBudgetWhole: '0 se zyada poore rupaye likhein',
};

export const LABELS: Record<Lang, Labels> = { mr, hi, hinglish };
export type { Labels };

/** Keys whose value is a plain string (used for validation / blocker codes). */
export type LabelKey = {
  [K in keyof Labels]: Labels[K] extends string ? K : never;
}[keyof Labels];

/** Always shown in English next to the local text, so the status is unambiguous. */
export const APPROVED_STATUS_EN = 'Approved, not sent to distributor (prototype)';

/** Singular, for prices: "₹13 / packet". */
export const UNIT_SINGULAR: Record<Lang, Record<Unit, string>> = {
  mr: { packet: 'packet', kg: 'kg', litre: 'litre', piece: 'नग', box: 'box' },
  hi: { packet: 'packet', kg: 'kg', litre: 'litre', piece: 'पीस', box: 'box' },
  hinglish: { packet: 'packet', kg: 'kg', litre: 'litre', piece: 'piece', box: 'box' },
};

export const UNIT_LABELS: Record<Lang, Record<Unit, string>> = {
  mr: { packet: 'packets', kg: 'kg', litre: 'litre', piece: 'नग', box: 'box' },
  hi: { packet: 'packets', kg: 'kg', litre: 'litre', piece: 'पीस', box: 'box' },
  hinglish: { packet: 'packets', kg: 'kg', litre: 'litre', piece: 'piece', box: 'box' },
};
