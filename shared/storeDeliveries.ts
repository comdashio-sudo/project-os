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
  REPORT_TEMPLATE: { file: "report-template", size: REPORT, xlsx: true, line: w(
    "تقرير أسبوعي من صفحة لمشروع مختلق: تملأ ورقة البيانات في Excel فيكتب التقرير نفسه، بالإنجاز والمعالم وما ينتظر رداً. جرّبنا معادلاته في LibreOffice، لا في Excel نفسه.",
    "A one-page weekly report for a made-up project: fill the data sheet in Excel and the report writes itself, with progress, milestones and what waits for an answer. We tested its formulas in LibreOffice, not in Excel itself.",
    "ایک فرضی پروجیکٹ کی ایک صفحے کی ہفتہ وار رپورٹ: Excel میں ڈیٹا شیٹ بھریں تو رپورٹ خود لکھی جاتی ہے، پیش رفت، سنگ میل اور جواب کے منتظر کاموں کے ساتھ۔ ہم نے فارمولے LibreOffice میں آزمائے، خود Excel میں نہیں۔") },
  PROJECT_CASHFLOW: { file: "project-cashflow", size: REPORT, xlsx: true, line: w(
    "مشروع مختلق رابح على الورق، ونقده ينزل تحت الصفر أربعة أشهر: كم ينقصه ومتى. غيّر 11 افتراضاً في ملف Excel فتتغير الأشهر كلها. جرّبناه في LibreOffice، لا في Excel نفسه.",
    "A made-up project that earns on paper, yet its cash is below zero for four months: how much is missing, and when. Change 11 assumptions in the Excel file and every month follows. We tested it in LibreOffice, not in Excel itself.",
    "ایک فرضی پروجیکٹ جو کاغذ پر منافع میں ہے مگر چار ماہ نقد صفر سے نیچے رہتا ہے: کتنی کمی اور کب۔ Excel فائل میں 11 مفروضات بدلیں تو ہر مہینہ بدل جاتا ہے۔ ہم نے اسے LibreOffice میں آزمایا، خود Excel میں نہیں۔") },
  EARNED_VALUE: { file: "earned-value", size: REPORT, xlsx: true, line: w(
    "تقرير على مشروع مختلق: أنجز 77% من المخطط حتى اليوم، وأين صُرف أكثر من قيمة العمل، وكم سيكلف ومتى ينتهي إن استمر هكذا. جرّبنا ملف Excel في LibreOffice، لا في Excel نفسه.",
    "A report on a made-up project: 77% of the plan done to date, where more was spent than the work is worth, and what it will cost and when it ends if this goes on. We tested the Excel file in LibreOffice, not in Excel itself.",
    "ایک فرضی پروجیکٹ کی رپورٹ: آج تک منصوبے کا 77% مکمل، کہاں کام کی قیمت سے زیادہ خرچ ہوا، اور یوں ہی چلا تو کتنی لاگت آئے گی اور کب ختم ہوگا۔ ہم نے Excel فائل LibreOffice میں آزمائی، خود Excel میں نہیں۔") },
  DIGITAL_FORMS: { file: "digital-forms", size: REPORT, xlsx: true, line: w(
    "ثلاث استمارات ورقية لموقع مختلق صارت نماذج على الجوال، ومعها الجدول الذي تصل إليه الإجابات. شكل الجوال رسم منا، ولم ننشئ هذه العينة على Google Forms.",
    "Three paper forms of a made-up site turned into forms on the phone, with the table the answers reach. The phone is our drawing; we did not build this sample in Google Forms.",
    "ایک فرضی سائٹ کے تین کاغذی فارم موبائل کے فارم بن گئے، ساتھ وہ جدول جہاں جوابات پہنچتے ہیں۔ موبائل ہماری ڈرائنگ ہے؛ یہ نمونہ ہم نے Google Forms میں نہیں بنایا۔") },
  TECHNICAL_TRANSLATION: { file: "technical-translation", size: REPORT, line: w(
    "مواصفة مختلقة كتبناها لهذه العينة، بنداً بنداً بالعربية والإنجليزية، مع قائمة المصطلحات والأسئلة التي نرسلها إليك. ترجمة غير معتمدة بختم.",
    "A made-up specification written for this sample, clause by clause in Arabic and English, with the term list and the questions we send you. Not a certified translation.",
    "اس نمونے کے لیے لکھی گئی ایک فرضی تصریح، شق بہ شق عربی اور انگریزی میں، اصطلاحات کی فہرست اور آپ کو بھیجے گئے سوالات کے ساتھ۔ یہ تصدیق شدہ ترجمہ نہیں۔") },
  APPSHEET_APP: { file: "site-app", size: REPORT, xlsx: true, line: w(
    "تطبيق طلبات فحص لمشروع مختلق: المشرف يطلب بصورة وتوقيع، والمهندس يعتمد أو يرفض، والمكتب يرى السجل والتقرير. الشاشات رسم منا، ولم نبنِ هذه العينة داخل AppSheet.",
    "An inspection request app for a made-up project: the foreman asks with a photo and a signature, the engineer approves or rejects, and the office sees the register and the report. The screens are our drawing; we did not build this sample inside AppSheet.",
    "ایک فرضی پروجیکٹ کی معائنے کی درخواستوں کی ایپ: فورمین تصویر اور دستخط کے ساتھ درخواست دیتا ہے، انجینئر منظور یا مسترد کرتا ہے، اور دفتر رجسٹر اور رپورٹ دیکھتا ہے۔ اسکرینیں ہماری ڈرائنگ ہیں؛ یہ نمونہ AppSheet کے اندر نہیں بنایا گیا۔") },
  P6_MEDIUM: { file: "schedule-loaded", size: REPORT, line: w(
    "مجمع مختلق من 8 مبانٍ و377 نشاطاً: تسلسل الفرق، والعمالة كل شهر، ومنحنى S للتكلفة. حسبناه بسكربت خارج P6، وملف XER يأتي مع طلبك أنت.",
    "A made-up compound of 8 buildings and 377 activities: how the crews move, the workers each month, and the S-curve of the cost. Worked out by a script outside P6; the XER file comes with your own order.",
    "8 عمارتوں اور 377 سرگرمیوں کا ایک فرضی کمپاؤنڈ: ٹیموں کی ترتیب، ہر ماہ کارکنوں کی تعداد، اور لاگت کا S کرو۔ یہ P6 سے باہر اسکرپٹ سے بنا؛ XER فائل آپ کے اپنے آرڈر کے ساتھ آتی ہے۔") },
  TENDER_PROGRAMME: { file: "tender-programme", size: REPORT, line: w(
    "الجزء الفني لمناقصة مختلقة: برنامج زمني مبدئي، ومنهجية مكتوبة على مدده نفسها، وهيكل الفريق. حسبنا المدد بسكربت خارج P6.",
    "The technical part of a made-up tender: a preliminary programme, a method written on its own durations, and the team. The durations were worked out by a script outside P6.",
    "ایک فرضی ٹینڈر کا تکنیکی حصہ: ابتدائی پروگرام، اسی کی مدتوں پر لکھا گیا طریقہ کار، اور ٹیم کا ڈھانچہ۔ مدتیں P6 سے باہر اسکرپٹ سے نکالی گئیں۔") },
  CLAIM_REVIEW: { file: "claim-review", size: REPORT, xlsx: true, line: w(
    "مستخلص مختلق من 12 بنداً: 4 منها فيها فرق، وقيمة كل فرق وسببه وما تطلبه من المقاول. جرّبنا ملف Excel في LibreOffice، لا في Excel نفسه.",
    "A made-up payment claim of 12 items: 4 of them differ, with each difference's value and reason and what to ask the contractor for. We tested the Excel file in LibreOffice, not in Excel itself.",
    "12 مدوں کا ایک فرضی بل: ان میں سے 4 میں فرق ہے، ہر فرق کی رقم، وجہ اور ٹھیکیدار سے کیا مانگنا ہے۔ ہم نے Excel فائل LibreOffice میں آزمائی، خود Excel میں نہیں۔") },
  FEASIBILITY_STUDY: { file: "feasibility-study", size: REPORT, xlsx: true, line: w(
    "دراسة من 6 صفحات لمشروع مختلق من 24 فيلا: العائد وسعر التعادل وأقصى ثمن للأرض، وماذا لو نزل السعر وارتفع البناء. غيّر الافتراضات في ملف Excel. جرّبناه في LibreOffice، لا في Excel نفسه.",
    "A 6-page study of a made-up project of 24 villas: the return, the break-even price, the highest land price, and what happens if prices fall and building costs rise. Change the assumptions in the Excel file. We tested it in LibreOffice, not in Excel itself.",
    "24 ولاز کے ایک فرضی پروجیکٹ کا 6 صفحات کا مطالعہ: منافع، برابری کی قیمت، زمین کی زیادہ سے زیادہ قیمت، اور اگر قیمت گرے اور تعمیر مہنگی ہو تو کیا ہوگا۔ Excel فائل میں مفروضات بدلیں۔ ہم نے اسے LibreOffice میں آزمایا، خود Excel میں نہیں۔") },
};
export const deliveryFile = (delivery: Delivery, language: "ar" | "en" | "ur", kind: "webp" | "pdf" | "xlsx") => `/store/samples/delivery/${delivery.file}-${language === "ar" ? "ar" : "en"}.${kind}`;
