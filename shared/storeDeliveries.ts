// A sample of what the buyer receives, shown on the service's own card (client/src/components/store/DeliverySample.tsx): one picture that opens the whole
// file. Every project, name and figure in the files is made up, and the figures are worked out by a script from one made-up schedule, never typed. Each
// line says what the file is not: not a P6 file, not a screenshot of Power BI, not run inside Google. Files: client/public/store/samples/delivery/<file>-<ar|en>.{webp,pdf,xlsx};
// Urdu readers get the English file. A service whose sample has a page of its own is in SAMPLE_PATHS (storeServices.ts) instead.
import type { ServiceWords } from "./storeServices";

export type Delivery = { file: string; /** the picture's width and height */ size: readonly [number, number]; xlsx?: true; line: ServiceWords };
const w = (ar: string, en: string, ur: string): ServiceWords => ({ ar, en, ur });
const REPORT = [1200, 800] as const, SCREEN = [1200, 675] as const;

export const DELIVERIES: Readonly<Record<string, Delivery>> = {
  SCHEDULE_CHECK: { file: "schedule-check", size: REPORT, line: w(
    "تقرير على جدول مختلق من 47 نشاطاً زرعنا فيه أخطاء: 5 بنود من 9 تحتاج تصحيحاً، ومكان كل خطأ وكيف يُصحَّح. فحصه سكربت كتبناه، وليس ملفاً من P6.",
    "A report on a made-up schedule of 47 activities with faults we planted: 5 of 9 checks need correcting, where each fault is and how to fix it. Checked by a script of ours, not from a P6 file.",
    "47 سرگرمیوں کے ایک فرضی شیڈول کی رپورٹ جس میں ہم نے خود غلطیاں ڈالیں: 9 میں سے 5 نکات درست کرنے ہیں، ہر غلطی کہاں ہے اور کیسے ٹھیک ہو۔ جانچ ہمارے اسکرپٹ نے کی، یہ P6 کی فائل نہیں۔") },
  P6_MONTHLY_UPDATE: { file: "schedule-analysis", size: REPORT, line: w(
    "3 صفحات عن مشروع مختلق متأخر 22 يوم عمل: أثر كل سبب بالأيام، وثلاث خطوات تعيد 14 يوماً منها. صفحة Power BI تُبنى على بياناتك وليست في العينة.",
    "3 pages on a made-up project that is 22 working days late: each reason's effect in days, and three steps that win back 14 of them. The Power BI page is built on your data and is not in the sample.",
    "ایک فرضی پروجیکٹ پر 3 صفحات جو 22 کام کے دن پیچھے ہے: ہر وجہ کا اثر دنوں میں، اور تین قدم جو ان میں سے 14 دن واپس لاتے ہیں۔ Power BI کا صفحہ آپ کے ڈیٹا پر بنتا ہے، نمونے میں شامل نہیں۔") },
  P6_SMALL: { file: "schedule-baseline", size: REPORT, line: w(
    "مخطط A3 لمبنى مختلق من 47 نشاطاً، وقائمة الأنشطة الحرجة، ومذكرة الافتراضات. حسبناه بسكربت خارج P6، وملف XER يأتي مع طلبك أنت.",
    "An A3 chart of a made-up building with 47 activities, its critical list and the assumptions memo. Worked out by a script outside P6; the XER file comes with your own order.",
    "47 سرگرمیوں والی ایک فرضی عمارت کا A3 چارٹ، اہم سرگرمیوں کی فہرست اور مفروضات کا میمو۔ یہ P6 سے باہر اسکرپٹ سے بنا؛ XER فائل آپ کے اپنے آرڈر کے ساتھ آتی ہے۔") },
  RISK_REGISTER: { file: "risk-register", size: REPORT, xlsx: true, line: w(
    "12 خطراً لمشروع مختلق، لكل منها درجة ومسؤول وخطة. غيّر رقماً في ملف Excel فتتغير الدرجة والخريطة. جرّبنا معادلاته في LibreOffice، لا في Excel نفسه.",
    "12 risks for a made-up project, each with a score, an owner and a plan. Change a number in the Excel file and the score and the map follow. We tested its formulas in LibreOffice, not in Excel itself.",
    "ایک فرضی پروجیکٹ کے 12 خطرات، ہر ایک کا اسکور، ذمہ دار اور منصوبہ۔ Excel فائل میں نمبر بدلیں تو اسکور اور نقشہ بدل جاتے ہیں۔ ہم نے فارمولے LibreOffice میں آزمائے، خود Excel میں نہیں۔") },
  POWER_BI: { file: "power-bi-pages", size: SCREEN, line: w(
    "تصميم ثلاث صفحات من لوحة حتى 5: الملخص، والتقدم، والمخاطر. رسمناه ببيانات مختلقة، وليس لقطة من Power BI. ملف PBIX يُبنى على بياناتك.",
    "The design of three pages of a dashboard of up to 5: summary, progress and risks. Drawn on made-up data, not a screenshot of Power BI. The PBIX file is built on your data.",
    "زیادہ سے زیادہ 5 صفحات کے ڈیش بورڈ میں سے تین کا ڈیزائن: خلاصہ، پیش رفت اور خطرات۔ فرضی ڈیٹا پر بنایا گیا، Power BI کا اسکرین شاٹ نہیں۔ PBIX فائل آپ کے ڈیٹا پر بنتی ہے۔") },
  POWER_BI_ONE_PAGE: { file: "power-bi-one-page", size: SCREEN, line: w(
    "تصميم صفحة لمقهى مختلق بثلاثة فروع: أي فرع تحت هدفه، وأين ارتفعت التكلفة. ليس لقطة من Power BI، وملف PBIX يُبنى على ملفك.",
    "A page design for a made-up café with three branches: which one is under its target and where a cost went up. Not a screenshot of Power BI; the PBIX file is built on your file.",
    "تین شاخوں والے ایک فرضی کیفے کے لیے صفحے کا ڈیزائن: کون سی شاخ ہدف سے نیچے ہے اور کہاں لاگت بڑھی۔ یہ Power BI کا اسکرین شاٹ نہیں؛ PBIX فائل آپ کی فائل پر بنتی ہے۔") },
  DATA_CLEANUP: { file: "data-cleanup", size: REPORT, xlsx: true, line: w(
    "ملف عملاء مختلق من 162 صفاً صار 110 عملاء: المكرر مدموج، وكل تصحيح مكتوب قبل وبعد، و12 عميلاً يحتاجون قرارك. طابقنا الناتج بالأصل: 550 خانة بلا خطأ في هذا الملف.",
    "A made-up customer file of 162 rows became 110 customers: repeats merged, every correction listed before and after, and 12 customers left for your decision. Compared with the original: 550 cells, none wrong in this file.",
    "162 سطروں کی ایک فرضی کسٹمر فائل 110 کسٹمرز بن گئی: دہرائے گئے نام یکجا، ہر درستی پہلے اور بعد کے ساتھ، اور 12 کسٹمرز آپ کے فیصلے کے لیے۔ اصل سے موازنہ: اس فائل کے 550 خانوں میں کوئی غلطی نہیں۔") },
  SMALL_AUTOMATION: { file: "workflow-requests", size: REPORT, xlsx: true, line: w(
    "طلبات صيانة لشركة مختلقة خلال 35 يوماً: ترقيم آلي، وتنبيه لكل مسؤول بما تأخر عنده، وتقرير كل أحد. شغّلنا السكربت أمام بدائل لخدمات Google كتبناها، ولم يعمل داخل Google بعد.",
    "Maintenance requests of a made-up company over 35 days: automatic numbers, an alert to each owner about what is late, and a report every Sunday. We ran the script on stand-ins for Google's services that we wrote; it has not run inside Google yet.",
    "ایک فرضی کمپنی کی 35 دن کی مرمت کی درخواستیں: خودکار نمبر، ہر ذمہ دار کو تاخیر کی اطلاع، اور ہر اتوار رپورٹ۔ ہم نے اسکرپٹ کو Google کی سروسز کے اپنے بنائے متبادل پر چلایا؛ یہ ابھی Google کے اندر نہیں چلا۔") },
};
export const deliveryFile = (delivery: Delivery, language: "ar" | "en" | "ur", kind: "webp" | "pdf" | "xlsx") => `/store/samples/delivery/${delivery.file}-${language === "ar" ? "ar" : "en"}.${kind}`;
