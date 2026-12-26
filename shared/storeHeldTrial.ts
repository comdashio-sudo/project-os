// Owner, 2026-12-23 20:37 («موافق», via the coordinator: a one-week trial of the collections agent) and 2026-12-25 («لا تقبل أموالاً قبل اجتياز الجودة واعتماد المتجر
// واختبار الدفع والتسليم»): a tool that passed its accuracy check opens to the buyer's own file for its trial week before anything can be bought. The sale itself is held
// by one list, SALE_HELD in shared/storeCatalog.ts (server/storeSaleGate.ts refuses it by every route); this file holds only the words of the pages of such a tool.
import { ownFileOpen, SALE_HELD, WEEK_TRIAL_TOOLS } from "./storeCatalog";

/** Open to the buyer's own file for a trial week, and held from sale. */
export const heldTrial = (toolId: string) => ownFileOpen(toolId) && SALE_HELD.includes(toolId) && WEEK_TRIAL_TOOLS.includes(toolId);

type Say = Readonly<Record<"ar" | "en" | "ur", string>>;
export const HELD_TRIAL_WORDS = {
  title: { ar: "الاشتراك لم يُفتح بعد", en: "Subscriptions are not open yet", ur: "سبسکرپشن ابھی نہیں کھلی" },
  line: { ar: "جرّبه أسبوعاً على ملفك الآن بلا بطاقة، واترك بريدك لنخبرك حين يُفتح الاشتراك.", en: "Try it on your own file for a week now, with no card, and leave your e-mail so we can tell you when subscriptions open.", ur: "ابھی بغیر کارڈ اپنی فائل پر ایک ہفتہ آزمائیں، اور اپنی ای میل چھوڑیں تاکہ سبسکرپشن کھلنے پر ہم آپ کو بتائیں۔" },
  ended: { ar: "انتهى أسبوع التجربة، ولم يُخصم منك شيء. الاشتراك لم يُفتح بعد، وسجلك باقٍ على جهازك.", en: "Your trial week has ended and nothing was charged. Subscriptions are not open yet, and your record is still on your device.", ur: "آپ کا ٹرائل ہفتہ ختم ہو گیا اور کچھ نہیں کٹا۔ سبسکرپشن ابھی نہیں کھلی، اور آپ کا ریکارڈ آپ کے آلے پر موجود ہے۔" },
  used: { ar: "استعملت كل قراءات التجربة، ولم يُخصم منك شيء. الاشتراك لم يُفتح بعد، وسجلك باقٍ على جهازك.", en: "You have used every reading of the trial and nothing was charged. Subscriptions are not open yet, and your record is still on your device.", ur: "آپ نے ٹرائل کی تمام ریڈنگز استعمال کر لیں اور کچھ نہیں کٹا۔ سبسکرپشن ابھی نہیں کھلی، اور آپ کا ریکارڈ آپ کے آلے پر موجود ہے۔" },
  rules: { ar: "تجربة واحدة لكل شخص: أسبوع كامل يبدأ حين تؤكد أول ملف. ملفك يبقى على جهازك ولا يصل إلينا. القائمة اليومية والرسائل مفتوحة، وتصدير Excel يُفتح مع الاشتراك. لا بطاقة ولا خصم تلقائي.", en: "One trial per person: a full week that starts when you confirm your first file. Your file stays on your device and never reaches us. The daily list and the messages are open; the Excel export opens with a subscription. No card and no automatic charge.", ur: "ہر شخص کے لیے ایک ٹرائل: پورا ہفتہ، جو پہلی فائل کی تصدیق پر شروع ہوتا ہے۔ آپ کی فائل آپ کے آلے پر رہتی ہے اور ہم تک نہیں پہنچتی۔ روزانہ کی فہرست اور پیغامات کھلے ہیں؛ Excel ایکسپورٹ سبسکرپشن کے ساتھ کھلتا ہے۔ نہ کارڈ، نہ خودکار کٹوتی۔" },
  ready: { ar: "جاهز. يبدأ الأسبوع حين تؤكد أول ملف داخل الأداة.", en: "Ready. The week starts when you confirm your first file inside the tool.", ur: "تیار۔ ہفتہ اس وقت شروع ہوتا ہے جب آپ ٹول میں پہلی فائل کی تصدیق کریں۔" },
  tell: { ar: "أخبرني حين يُفتح الاشتراك", en: "Tell me when subscriptions open", ur: "سبسکرپشن کھلنے پر مجھے بتائیں" },
  week: { ar: "تجربة أسبوع على ملفك", en: "One-week trial on your own file", ur: "اپنی فائل پر ایک ہفتے کا ٹرائل" },
  account: { ar: "أسبوع التجربة بتسجيل الدخول ورقم جوالك، مرة لكل شخص. المثال الجاهز بلا حساب.", en: "The trial week takes a sign-in and your mobile number, once per person. The ready example needs no account.", ur: "آزمائشی ہفتے کے لیے سائن ان اور موبائل نمبر چاہیے، ہر شخص کے لیے ایک بار۔ تیار مثال بغیر اکاؤنٹ کے۔" },
  device: { ar: "ملفك يبقى على جهازك", en: "Your file stays on your device", ur: "آپ کی فائل آپ کے آلے پر رہتی ہے" },
  faq: {
    export: { ar: "حين يُفتح الاشتراك. في أسبوع التجربة تعمل القائمة اليومية والرسائل كاملة، ويمكنك تنزيل نسخة من سجلك.", en: "When subscriptions open. During the trial week the daily list and the messages work in full, and you can download a copy of your record.", ur: "جب سبسکرپشن کھلے گی۔ ٹرائل ہفتے میں روزانہ کی فہرست اور پیغامات پوری طرح کام کرتے ہیں، اور آپ اپنے ریکارڈ کی کاپی ڈاؤن لوڈ کر سکتے ہیں۔" },
    pay: { ar: "لا تدفع شيئاً اليوم. الاشتراك لم يُفتح بعد، فاترك بريدك ونخبرك حين يُفتح.", en: "There is nothing to pay today. Subscriptions are not open yet; leave your e-mail and we will tell you when they are.", ur: "آج کچھ ادا نہیں کرنا۔ سبسکرپشن ابھی نہیں کھلی؛ اپنی ای میل چھوڑیں، کھلنے پر ہم بتائیں گے۔" },
  },
} satisfies Record<string, Say | Record<string, Say>>;
