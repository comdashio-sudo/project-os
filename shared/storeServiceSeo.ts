// What search engines and link previews read for the done-for-you services' pages (owner, 2026-12-24), beside shared/storeSeo.ts and under its rules:
// build time only, a title of about 60 characters, a description of about 155, nothing promised that the page does not do. No price here: it may change.
import type { SeoEntry } from "./storeSeo";

const e = (title: SeoEntry["title"], description: SeoEntry["description"]): SeoEntry => ({ title, description });
export const SERVICE_PAGE_SEO: Readonly<Record<string, SeoEntry>> = {
  "/services": e(
    { ar: "خدمات أتمتة وبيانات ولوحات بسعر ثابت | DASHIO", en: "Automation, data and dashboard services | DASHIO", ur: "آٹومیشن، ڈیٹا اور ڈیش بورڈ کی خدمات | DASHIO" },
    { ar: "ترسل ملفك ونسلّمك العمل جاهزاً: أتمتة، ومستندات إلى Excel، ولوحات Power BI، واختبار مواقع، وجداول P6. سعر ومدة مكتوبان لكل خدمة.", en: "Send your file and get the work finished: automation, documents to Excel, Power BI dashboards, website tests and P6 schedules, each with a written price and time.", ur: "فائل بھیجیں اور تیار کام لیں: آٹومیشن، دستاویزات سے Excel، Power BI ڈیش بورڈ، ویب سائٹ کی جانچ اور P6 شیڈول۔ ہر سروس کی قیمت اور مدت لکھی ہے۔" },
  ),
  "/services/planning": e(
    { ar: "جدول زمني Primavera P6 ومراجعته قبل التقديم | DASHIO", en: "Primavera P6 schedule, built or checked | DASHIO", ur: "Primavera P6 شیڈول بنوائیں یا جانچیں | DASHIO" },
    { ar: "جدول أساسي على ترخيص P6 لديك، أو فحص جودة قبل التقديم للاستشاري، أو تحليل تأخير وقيمة مكتسبة، بسعر ومدة مكتوبين.", en: "A baseline schedule on your own P6 licence, a quality check before you submit it, or a delay and earned value analysis, at a written price and time.", ur: "آپ کے P6 لائسنس پر بنیادی شیڈول، جمع کرانے سے پہلے معیار کی جانچ، یا تاخیر اور حاصل شدہ قدر کا تجزیہ، لکھی ہوئی قیمت اور مدت کے ساتھ۔" },
  ),
  "/services/dashboards": e(
    { ar: "تصميم لوحة Power BI أو Excel من ملفك | DASHIO", en: "Power BI or Excel dashboard from your file | DASHIO", ur: "آپ کی فائل سے Power BI یا Excel ڈیش بورڈ | DASHIO" },
    { ar: "لوحة Power BI أو Excel أو Google Sheets تتحدث من ملفك، أو قالب تقرير أسبوعي وشهري لمشروعك. شاهد مثالاً والسعر والمدة قبل أن تطلب.", en: "A Power BI, Excel or Google Sheets dashboard that refreshes from your file, or a weekly and monthly project report template. See a sample, the price and the time.", ur: "Power BI، Excel یا Google Sheets ڈیش بورڈ جو آپ کی فائل سے تازہ ہوتا ہے، یا ہفتہ وار اور ماہانہ رپورٹ کا سانچہ۔ آرڈر سے پہلے مثال، قیمت اور مدت دیکھیں۔" },
  ),
  "/services/automation": e(
    { ar: "أتمتة العمل وتطبيقات AppSheet ونماذج رقمية | DASHIO", en: "Workflow automation, AppSheet apps, digital forms | DASHIO", ur: "کام کی آٹومیشن، AppSheet ایپ اور ڈیجیٹل فارم | DASHIO" },
    { ar: "نحوّل استماراتك الورقية وعملك المتكرر إلى نموذج يرقّم ويذكّر ويكتب التقرير، على حساب Google الخاص بك، بسعر ومدة مكتوبين.", en: "Your paper forms and repeated work become a form that numbers, reminds and writes the report, in your own Google account, at a written price and time.", ur: "آپ کے کاغذی فارم اور دہرایا جانے والا کام ایسا فارم بنتا ہے جو نمبر دے، یاد دلائے اور رپورٹ لکھے، آپ کے اپنے Google اکاؤنٹ میں۔" },
  ),
  "/services/data": e(
    { ar: "تحويل المستندات إلى Excel وتنظيف البيانات | DASHIO", en: "Documents to Excel and data clean-up service | DASHIO", ur: "دستاویزات سے Excel اور ڈیٹا کی صفائی | DASHIO" },
    { ar: "فواتير وتقارير مبعثرة تصير جدولاً واحداً نظيفاً، ونعلّم ما لم نتأكد منه بدل أن نخمّنه. ونترجم المستندات الفنية بين العربية والإنجليزية.", en: "Scattered invoices and reports become one clean table, and what we could not read is marked, not guessed. Technical documents translated, Arabic and English.", ur: "بکھرے انوائس اور رپورٹس ایک صاف جدول بنتے ہیں، اور جو پڑھا نہ جا سکے وہ نشان زد ہوتا ہے، اندازہ نہیں۔ تکنیکی ترجمہ بھی، عربی اور انگریزی۔" },
  ),
  "/services/cost": e(
    { ar: "مراجعة مستخلص مقاول وتدفق نقدي للمشروع | DASHIO", en: "Contractor claim review and project cash flow | DASHIO", ur: "ٹھیکیدار کے بل کا جائزہ اور نقد بہاؤ | DASHIO" },
    { ar: "فروقات المستخلص بنداً بنداً على العقد والمقيس، ونموذج تدفق نقدي يقول متى يضيق النقد، وسجل مخاطر لكل خطر فيه صاحب.", en: "The claim's differences line by line against the contract and the measured quantities, a cash flow that says when money gets tight, and a risk register.", ur: "معاہدے اور پیمائش کے مقابلے میں بل کے فرق مد بہ مد، نقد بہاؤ کا ماڈل جو بتائے رقم کب تنگ ہوگی، اور خطرات کا رجسٹر۔" },
  ),
  "/services/real-estate": e(
    { ar: "دراسة جدوى مبدئية لمشروع سكني | DASHIO", en: "Preliminary feasibility study, housing project | DASHIO", ur: "رہائشی پروجیکٹ کی ابتدائی فزیبلٹی اسٹڈی | DASHIO" },
    { ar: "أرقام مشروعك شهراً بشهر: أقصى ثمن للأرض، وأعلى تمويل تحتاجه، ومتى يعود مالك، وماذا يحدث إن نزل السعر أو تأخر البيع.", en: "Your project month by month: the most to pay for the land, the most funding you need, when your money is back, and what a lower price or late sales do.", ur: "آپ کا پروجیکٹ ماہ بہ ماہ: زمین کی زیادہ سے زیادہ قیمت، درکار سرمایہ، رقم کی واپسی کا مہینہ، اور قیمت گرنے یا فروخت میں تاخیر کا اثر۔" },
  ),
  "/services/ai": e(
    { ar: "خدمات الذكاء الاصطناعي للأعمال: أتمتة ومستندات | DASHIO", en: "AI services for business: automation, documents | DASHIO", ur: "کاروبار کے لیے AI خدمات: آٹومیشن، دستاویزات | DASHIO" },
    { ar: "موظف رقمي لمهمة متكررة، وتحويل مستنداتك إلى جداول، وتطبيقات ومواقع واختبارها بعرض سعر. كل خدمة بحالتها الحقيقية قبل أن تطلب.", en: "A digital employee for a repeated job, documents turned into tables, and apps, websites and their testing on quote. Each service shows its true state first.", ur: "دہرائے جانے والے کام کے لیے ڈیجیٹل ملازم، دستاویزات سے جدول، اور ایپس، ویب سائٹس اور ان کی جانچ قیمت لکھوا کر۔ ہر سروس کی اصل حالت پہلے۔" },
  ),
  "/services/documents-to-excel": e(
    { ar: "تحويل فواتير وسندات ممسوحة إلى Excel | DASHIO", en: "Scanned invoices and notes to Excel | DASHIO", ur: "اسکین شدہ انوائس اور رسیدیں Excel میں | DASHIO" },
    { ar: "شاهد سندات ممسوحة صارت جدول Excel مطابقاً لمصدره، وجرّب المثال بنفسك، وافتح الملف الذي يستلمه المشتري. وما لا يُقرأ نسألك عنه ولا نخمّنه.", en: "See scanned delivery notes become an Excel table matched to its source, try the example yourself and open the buyer's file. What cannot be read, we ask about.", ur: "دیکھیں کہ اسکین شدہ رسیدیں ماخذ سے ملا ہوا Excel جدول کیسے بنیں، مثال خود آزمائیں اور خریدار کی فائل کھولیں۔ جو پڑھا نہ جائے، ہم پوچھتے ہیں۔" },
  ),
  "/services/sales-dashboard": e(
    { ar: "لوحة مبيعات وبيانات في Excel أو Power BI | DASHIO", en: "Sales and data dashboards, Excel or Power BI | DASHIO", ur: "فروخت اور ڈیٹا ڈیش بورڈ، Excel یا Power BI | DASHIO" },
    { ar: "جرّب لوحة مبيعات حقيقية: اختر الفرع والشهر وشاهد الأرقام والرسوم تتغيّر، وافتح ملف Excel نفسه. ثم اطلب لوحة لبياناتك بسعر مكتوب.", en: "Try a real sales dashboard: choose the branch and month, watch the figures and charts change, and open the Excel file itself. Then order one for your data.", ur: "اصل سیلز ڈیش بورڈ آزمائیں: شاخ اور مہینہ چنیں، اعداد اور چارٹ بدلتے دیکھیں، اور وہی Excel فائل کھولیں۔ پھر اپنے ڈیٹا کے لیے لکھی قیمت پر منگوائیں۔" },
  ),
  "/services/invoice-reminders": e(
    { ar: "أتمتة مهمة متكررة في Google Sheets | DASHIO", en: "Automate a repeated job in Google Sheets | DASHIO", ur: "Google Sheets میں دہرائے جانے والے کام کی آٹومیشن | DASHIO" },
    { ar: "شاهد سكربتاً يذكّر العملاء بالفواتير المتأخرة كل صباح: اختر يوماً واقرأ ما أُرسل وما تركه لصاحبه، ثم اطلب أتمتة مهمتك بسعر مكتوب قبل البدء.", en: "See a script remind customers of late invoices every morning: pick a day, read what was sent and what it left to the owner, then order yours at a written price.", ur: "دیکھیں کہ اسکرپٹ ہر صبح لیٹ انوائس کی یاد دہانی کیسے کرتا ہے: دن چنیں، دیکھیں کیا بھیجا اور کیا مالک پر چھوڑا، پھر لکھی قیمت پر اپنا کام منگوائیں۔" },
  ),
  "/services/website-test": e(
    { ar: "اختبار موقع أو تطبيق قبل أن يغادر المشتري | DASHIO", en: "Website and app testing, as a buyer sees it | DASHIO", ur: "ویب سائٹ اور ایپ کی جانچ، خریدار کی نظر سے | DASHIO" },
    { ar: "شاهد خمسة عيوب وجدناها في متجرنا، قبل الإصلاح وبعده، وافتح نموذجاً من التقرير: صورة كل عيب، وخطوات إعادته، وما يكلفك، وإصلاحه المقترح.", en: "See five faults we found in our own store, before and after the fix, and open a sample report: each fault's picture, the steps to repeat it and the fix.", ur: "ہمارے اپنے اسٹور کی پانچ خرابیاں مرمت سے پہلے اور بعد دیکھیں، اور رپورٹ کا نمونہ کھولیں: ہر خرابی کی تصویر، دہرانے کے مراحل اور حل۔" },
  ),
  "/services/app-repair": e(
    { ar: "إصلاح تطبيق بُني بالذكاء الاصطناعي ونشره | DASHIO", en: "AI-built app repaired and published | DASHIO", ur: "AI سے بنی ایپ کی مرمت اور اشاعت | DASHIO" },
    { ar: "تطبيقك توقف بعد النشر أو مع أول موظف؟ شاهد أربع شكاوى قبل الإصلاح وبعده. نصلحه، وننشره على استضافتك، وننقل بياناتك ونطابقها.", en: "Your app stopped once published, or with the first employee? See four complaints before and after. We fix it, publish it on your hosting and move your data.", ur: "ایپ شائع ہوتے ہی یا پہلے ملازم کے ساتھ رک گئی؟ چار شکایات مرمت سے پہلے اور بعد دیکھیں۔ ہم ٹھیک کرتے، آپ کی ہوسٹنگ پر شائع کرتے اور ڈیٹا منتقل کرتے ہیں۔" },
  ),
  "/services/cv": e(
    { ar: "كتابة سيرة ذاتية بالعربية والإنجليزية | DASHIO", en: "CV writing in Arabic and English | DASHIO", ur: "عربی اور انگریزی میں سی وی لکھوائیں | DASHIO" },
    { ar: "نسألك عن عملك ونكتب خبرتك بأرقامك أنت، بلا خبرة لم تذكرها. شاهد سيرة موظف وسيرة معلمة قبل وبعد، واستلم ملف Word تعدّله ونسخة PDF.", en: "We ask about your work and write your experience with your own figures, and add nothing you did not say. See two CVs before and after. Word and PDF files.", ur: "ہم آپ کے کام کے بارے میں پوچھ کر تجربہ آپ کے اپنے اعداد سے لکھتے ہیں، اپنی طرف سے کچھ نہیں جوڑتے۔ دو سی وی پہلے اور بعد دیکھیں۔ Word اور PDF فائل۔" },
  ),
  "/services/company-and-investor-decks": e(
    { ar: "ملف تعريفي لشركة وعرض مستثمرين PowerPoint | DASHIO", en: "Company profile and investor deck, PowerPoint | DASHIO", ur: "کمپنی پروفائل اور سرمایہ کاروں کی پریزنٹیشن | DASHIO" },
    { ar: "نراجع أرقامك مع بعضها قبل التصميم ونسألك عمّا لا يتفق، ثم تستلم ملف PowerPoint تعدّله ونسخة PDF للجوال. شاهد عينتين وافتح ملف العينة.", en: "We check your figures against each other before the design and ask about any that disagree. You get an editable PowerPoint and a PDF. See two samples.", ur: "ڈیزائن سے پہلے ہم آپ کے اعداد آپس میں ملاتے اور فرق پر پوچھتے ہیں، پھر قابلِ ترمیم PowerPoint اور PDF دیتے ہیں۔ دو نمونے دیکھیں۔" },
  ),
};
