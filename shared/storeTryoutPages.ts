// The product pages' own words for shared/storeTryouts.ts, loaded only with a product's page (client/src/pages/ProductDetail.tsx), never with the store's list.
import type { StorePitch, Words } from "./storeMarketing";

const w = (ar: string, en: string): Words => ({ ar, en });
export type TryoutPage = { problem: Words; solution: Words; how: readonly Words[]; audience?: Words; faq?: readonly { q: Words; a: Words }[] };

export const TRYOUT_PAGES: Readonly<Record<string, TryoutPage>> = {
  FEASIBILITY_BUILDER: {
    problem: w("تفتح المشروع على تقدير في رأسك، ثم ينفد النقد في الأشهر الأولى قبل أن تصل المبيعات إلى طاقتها.", "You open on a guess in your head, then cash runs out in the first months before sales reach full pace."),
    solution: w("تختار نشاطاً قريباً من مشروعك وتعدّل تكاليف البدء والمصاريف والمبيعات والتمويل، فيُحسب الحكم وسببه: رأس المال، والتعادل، وأدنى رصيد وفي أي شهر، وشهر الاسترداد. وكل رقم وضعناه مثالاً مكتوب عليه أنه تقديري.", "Pick a business close to yours and adjust startup costs, running costs, sales and funding: the verdict and its reasons are worked out, with the capital, the break-even, the lowest cash and its month, and the payback month. Every example figure says it is an estimate."),
    how: [w("اختر نشاطاً من خمسة أمثلة", "Pick one of five example businesses"), w("راجع التكاليف والمبيعات والتمويل", "Go through costs, sales and funding"), w("اقرأ الحكم وأصعب شهر نقدي", "Read the verdict and the hardest cash month")],
    faq: [{ q: w("هل أرقام الأمثلة أرقام سوق؟", "Are the example figures market data?"), a: w("لا. هي أمثلة تقريبية للتوضيح، ومكتوب عليها ذلك. استبدلها بعروض أسعار حقيقية قبل أي قرار.", "No. They are rough illustrations and say so. Replace them with real quotes before any decision.") }],
  },
};

/** An offer's words with its page text joined in; any other offer as it is. */
export const withPageWords = (pitch: StorePitch): StorePitch => {
  const page = TRYOUT_PAGES[pitch.id];
  return page ? { ...pitch, ...page } : pitch;
};
