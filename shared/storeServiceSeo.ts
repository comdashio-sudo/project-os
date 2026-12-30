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
    { ar: "لوحة Power BI أو Excel تتحدث من ملفك، أو قالب تقرير أسبوعي وشهري لمشروعك. شاهد مثالاً والسعر والمدة قبل أن تطلب.", en: "A Power BI or Excel dashboard that refreshes from your file, or a weekly and monthly project report template. See a sample, the price and the time.", ur: "Power BI یا Excel ڈیش بورڈ جو آپ کی فائل سے تازہ ہوتا ہے، یا ہفتہ وار اور ماہانہ رپورٹ کا سانچہ۔ آرڈر سے پہلے مثال، قیمت اور مدت دیکھیں۔" },
  ),
  "/services/automation": e(
    { ar: "أتمتة العمل المتكرر: مطابقة وتقارير ونماذج | DASHIO", en: "Automate repeated work: matching, reports, forms | DASHIO", ur: "دہرائے جانے والے کام کی آٹومیشن: ملاپ، رپورٹ، فارم | DASHIO" },
    { ar: "مطابقة الكاشير والبنك وتطبيق التوصيل كل شهر، وفواتير مورديك في Excel، ونماذج رقمية بدل الورق. شاهد أمثلة على ملفات مختلقة، واطلب بسعر ومدة مكتوبين.", en: "Till, bank and delivery app matched every month, suppliers' invoices in Excel, and digital forms in place of paper. See made-up examples, at a written price.", ur: "کاؤنٹر، بینک اور ڈیلیوری ایپ کا ہر ماہ ملاپ، سپلائرز کی انوائس Excel میں، اور کاغذ کی جگہ ڈیجیٹل فارم۔ فرضی مثالیں دیکھیں، قیمت اور مدت لکھی ہوئی۔" },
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
    { ar: "أتمتة مهمة متكررة: فواتير مورديك في Excel | DASHIO", en: "Automate a repeated job: invoices into Excel | DASHIO", ur: "دہرائے جانے والے کام کی آٹومیشن: انوائس Excel میں | DASHIO" },
    { ar: "شاهد 41 فاتورة PDF مختلقة من أربعة موردين صارت ملف Excel واحداً يقول ما يحتاج نظرك، وجرّب تذكيراً بالفواتير المتأخرة، ثم اطلب أتمتة مهمتك بسعر مكتوب.", en: "See 41 made-up PDF invoices become one Excel file that says what needs your eye, try the late-invoice reminder, then order yours at a written price.", ur: "دیکھیں کہ 41 فرضی PDF انوائس ایک Excel فائل کیسے بنیں، لیٹ انوائس کی یاد دہانی آزمائیں، پھر لکھی قیمت پر اپنا کام منگوائیں۔" },
  ),
  "/services/website-test": e(
    { ar: "اختبار موقع أو تطبيق قبل أن يغادر المشتري | DASHIO", en: "Website and app testing, as a buyer sees it | DASHIO", ur: "ویب سائٹ اور ایپ کی جانچ، خریدار کی نظر سے | DASHIO" },
    { ar: "شاهد خمسة عيوب وجدناها في متجرنا، قبل الإصلاح وبعده، وافتح نموذجاً من التقرير: صورة كل عيب، وخطوات إعادته، وما يكلفك، وإصلاحه المقترح.", en: "See five faults we found in our own store, before and after the fix, and open a sample report: each fault's picture, the steps to repeat it and the fix.", ur: "ہمارے اپنے اسٹور کی پانچ خرابیاں مرمت سے پہلے اور بعد دیکھیں، اور رپورٹ کا نمونہ کھولیں: ہر خرابی کی تصویر، دہرانے کے مراحل اور حل۔" },
  ),
  "/services/branch-closing": e(
    { ar: "تقرير إغلاق يومي واحد لكل فروعك | DASHIO", en: "One daily closing report for every branch | DASHIO", ur: "تمام شاخوں کی ایک یومیہ کلوزنگ رپورٹ | DASHIO" },
    { ar: "اضغط أي رقم وشاهد السطر الذي جاء منه، وشاهد كيف يوقف البرنامج ملفاً يناقض نفسه. ملفات فروعك كل مساء تصير تقرير Excel واحداً على كمبيوترك.", en: "Press any figure and see the line it came from, and how a file that contradicts itself is held back. Your branches' evening files become one Excel report.", ur: "کوئی بھی عدد دبائیں اور اس کی سطر دیکھیں، اور دیکھیں خود سے ٹکرانے والی فائل کیسے رکتی ہے۔ شاخوں کی شام کی فائلیں ایک Excel رپورٹ بنتی ہیں۔" },
  ),
  "/services/app-repair": e(
    { ar: "إصلاح تطبيق بُني بالذكاء الاصطناعي ونشره | DASHIO", en: "AI-built app repaired and published | DASHIO", ur: "AI سے بنی ایپ کی مرمت اور اشاعت | DASHIO" },
    { ar: "تطبيقك توقف بعد النشر أو مع أول موظف؟ شاهد أربع شكاوى قبل الإصلاح وبعده. نصلحه، وننشره على استضافتك، وننقل بياناتك ونطابقها.", en: "Your app stopped once published, or with the first employee? See four complaints before and after. We fix it, publish it on your hosting and move your data.", ur: "ایپ شائع ہوتے ہی یا پہلے ملازم کے ساتھ رک گئی؟ چار شکایات مرمت سے پہلے اور بعد دیکھیں۔ ہم ٹھیک کرتے، آپ کی ہوسٹنگ پر شائع کرتے اور ڈیٹا منتقل کرتے ہیں۔" },
  ),
  // the pages of the services at one price, ready before they open (flatOpen.ts); a closed one is not drawn, so its words are not read
  "/services/month-content": e(
    { ar: "محتوى شهر كامل لمحلك: فيديوهات وتصاميم | DASHIO", en: "A month of videos and designs for your shop | DASHIO", ur: "دکان کے لیے مہینے بھر کی ویڈیوز اور ڈیزائن | DASHIO" },
    { ar: "ترسل صور منتجاتك من جوالك وأسعارها، وتستلم كل أسبوع فيديوهات وتصاميم جاهزة للنشر بشكل واحد لمحلك. تدفع لكل شهر وحده، بلا تجديد تلقائي.", en: "Send phone photos of your products and their prices, and get videos and designs ready to post every week, in one look. Paid month by month, no renewal.", ur: "پروڈکٹس کی موبائل تصاویر اور قیمتیں بھیجیں، اور ہر ہفتے ایک ہی انداز میں پوسٹ کے لیے تیار ویڈیوز اور ڈیزائن لیں۔ ہر مہینے کی الگ ادائیگی، خودکار تجدید نہیں۔" },
  ),
  "/services/made-for-you": e(
    { ar: "فيديو أو عرض تقديمي أو تصميم منيو | DASHIO", en: "A video, presentation or menu design to order | DASHIO", ur: "فرمائش پر ویڈیو، پریزنٹیشن یا مینو ڈیزائن | DASHIO" },
    { ar: "لمدرسة أو عمل أو محل أو مناسبة: تكتب ما تريد ومتى تحتاجه، وتستلم فيديو حتى دقيقة، أو عرضاً من 5 إلى 7 شرائح، أو منيو جاهزاً للطباعة.", en: "For a school, work, a shop or an occasion: tell us what you need and when, and get a video up to a minute, 5 to 7 slides, or a menu ready to print.", ur: "اسکول، یونیورسٹی، کام، دکان یا تقریب کے لیے: بتائیں کس کے لیے، کیا کہنا ہے اور کب، اور ایک منٹ تک کی ویڈیو، 5 سے 7 سلائیڈز یا پرنٹ کے لیے تیار مینو لیں۔" },
  ),
  "/services/cv": e(
    { ar: "كتابة سيرة ذاتية بالعربية والإنجليزية | DASHIO", en: "CV writing in Arabic and English | DASHIO", ur: "عربی اور انگریزی میں سی وی لکھوائیں | DASHIO" },
    { ar: "نسألك عن عملك ونكتب خبرتك بأرقامك أنت، بلا خبرة لم تذكرها. تستلم نسخة ATS بعمود واحد لمواقع التوظيف وسيرة مصممة، بملفات Word وPDF.", en: "We ask about your work and write your experience with your own figures, and add nothing you did not say. A one-column ATS copy for job sites and a designed CV.", ur: "ہم آپ کے کام کے بارے میں پوچھ کر تجربہ آپ کے اپنے اعداد سے لکھتے ہیں، اپنی طرف سے کچھ نہیں جوڑتے۔ دو سی وی پہلے اور بعد دیکھیں۔ Word اور PDF فائل۔" },
  ),
  "/services/video-ad": e(
    { ar: "فيديو إعلاني قصير لمنتجك من صور الجوال | DASHIO", en: "Short video ad from your phone photos | DASHIO", ur: "موبائل کی تصاویر سے مختصر ویڈیو اشتہار | DASHIO" },
    { ar: "ترسل صور منتجك وسعره، وتستلم فيديو من 13 إلى 15 ثانية جاهزاً لـTikTok وInstagram وحالة واتساب، ومعه نص المنشور. شاهد ثلاث عينات، قبل وبعد.", en: "Send your product's photos and price and receive a 13 to 15 second video ready for TikTok, Instagram and WhatsApp, with its caption. See three samples.", ur: "پروڈکٹ کی تصاویر اور قیمت بھیجیں، اور TikTok، Instagram اور واٹس ایپ کے لیے 13 سے 15 سیکنڈ کی تیار ویڈیو لیں، پوسٹ کے متن کے ساتھ۔ تین نمونے دیکھیں۔" },
  ),
  "/services/invoices-to-table": e(
    { ar: "تحويل فواتير إلى Excel حتى 30 سطراً | DASHIO", en: "Invoices to Excel, up to 30 rows | DASHIO", ur: "انوائس سے Excel، 30 سطروں تک | DASHIO" },
    { ar: "ترسل حتى 5 صفحات فواتير مطبوعة، صوراً أو مسحاً أو PDF، وتستلم جدول Excel كل صنف فيه بسطر ومجموعه مطابق للورقة. وما لا يُقرأ نسألك عنه.", en: "Send up to 5 pages of printed invoices, as photos, scans or PDF, and get an Excel table with a row for every item and totals matched to the paper.", ur: "چھپی ہوئی انوائس کے 5 صفحات تک بھیجیں، تصاویر، اسکین یا PDF، اور ایسا Excel جدول لیں جس میں ہر چیز کی سطر ہو اور مجموعہ کاغذ سے ملے۔" },
  ),
  "/services/sales-analysis": e(
    { ar: "تحليل مبيعات من ملف Excel في صفحة واحدة | DASHIO", en: "Sales analysis of your Excel file, on one page | DASHIO", ur: "آپ کی Excel فائل سے فروخت کا تجزیہ، ایک صفحے پر | DASHIO" },
    { ar: "ترسل ملف مبيعاتك، وتستلم صفحة تقول ما الأكثر مبيعاً وأين تخسر وماذا تفعل الآن، ومعها جدول الأرقام. شاهد مثالاً لمتجر مختلق قبل وبعد.", en: "Send your sales file and get one page that says what sells most, where you lose and what to do now, with the table of figures. See a made-up shop's example.", ur: "فروخت کی فائل بھیجیں اور ایک صفحہ لیں: کیا زیادہ بکتا ہے، کہاں نقصان ہے اور اب کیا کریں، اعداد کے جدول کے ساتھ۔ فرضی اسٹور کی مثال دیکھیں۔" },
  ),
  "/services/contractor-bill": e(
    { ar: "تدقيق فاتورة أو مستخلص مقاول قبل الدفع | DASHIO", en: "Check a contractor's bill before you pay | DASHIO", ur: "ادائیگی سے پہلے ٹھیکیدار کے بل کی جانچ | DASHIO" },
    { ar: "ترسل فاتورة المقاول وجدول أسعار العقد وما يثبت الإنجاز، وتستلم قائمة بكل بند فيه زيادة وقيمتها وماذا تطلب منه. حتى 30 بنداً.", en: "Send the contractor's bill, the contract's rates and the proof of progress, and get every overcharged item, its value in riyals and what to ask for. Up to 30 items.", ur: "ٹھیکیدار کا بل، معاہدے کے نرخ اور پیش رفت کا ثبوت بھیجیں، اور ہر زائد مد، ریال میں رقم اور کیا مانگنا ہے جانیں۔ 30 مدوں تک۔" },
  ),
  "/services/product-pictures": e(
    { ar: "صور منتجات للمتجر وInstagram من صورة جوالك | DASHIO", en: "Product pictures from your phone photo | DASHIO", ur: "موبائل کی تصویر سے پروڈکٹ کی تصاویر | DASHIO" },
    { ar: "ترسل صورة منتجك وسعره، وتستلم صورة بخلفية بيضاء لمتجرك وصورة لمنشور Instagram وصورة عليها السعر، والمنتج كما هو. شاهد ثلاث عينات قبل وبعد.", en: "Send your product's photo and price. You receive one on white, one for Instagram and one with the price, with the product unchanged. See three samples.", ur: "پروڈکٹ کی تصویر اور قیمت بھیجیں، اور سفید پس منظر، Instagram اور قیمت والی تصاویر لیں، پروڈکٹ ویسی ہی رہتی ہے۔ تین نمونے پہلے اور بعد دیکھیں۔" },
  ),
  "/services/shop-assistant": e(
    { ar: "مساعد لمتجرك يجيب زبائنك بأجوبتك المعتمدة | DASHIO", en: "A shop assistant that answers with your own answers | DASHIO", ur: "اسٹور اسسٹنٹ جو آپ کے جوابات دے | DASHIO" },
    { ar: "يجيب زبائن متجرك عن التوصيل والإرجاع والدفع من أجوبتك وحدها، ويحيل الباقي إلى فريقك. افتح النموذج واسأله قبل أن تطلب.", en: "It answers your shop's customers on delivery, returns and payment from your own answers only, and passes the rest to your team. Try the sample first.", ur: "گاہکوں کو ڈیلیوری، واپسی اور ادائیگی پر صرف آپ کے جوابات دیتا ہے، باقی آپ کی ٹیم کو بھیجتا ہے۔ آرڈر سے پہلے نمونہ آزمائیں۔" },
  ),
  "/services/booking-app": e(
    { ar: "تطبيق حجز مواعيد أو موقع صغير لعملك | DASHIO", en: "A booking app or small website for your business | DASHIO", ur: "آپ کے کاروبار کے لیے بکنگ ایپ یا ویب سائٹ | DASHIO" },
    { ar: "يحجز زبونك الوقت المتاح بنفسه وترى يومك في شاشة واحدة، حتى 3 شاشات على حساب باسمك خلال 10 أيام عمل. احجز في النموذج قبل أن تطلب.", en: "Your customer books a free time and you see your day on one screen. Up to 3 screens, on your own account, in 10 working days. Try booking in the sample.", ur: "گاہک خالی وقت خود بک کرے اور آپ اپنا دن ایک اسکرین پر دیکھیں۔ 3 اسکرینوں تک، آپ کے اکاؤنٹ پر، 10 کاروباری دنوں میں۔ نمونے میں بکنگ کر کے دیکھیں۔" },
  ),
  "/services/company-profile": e(
    { ar: "تصميم ملف تعريفي لشركة PowerPoint وPDF | DASHIO", en: "Company profile design, PowerPoint and PDF | DASHIO", ur: "کمپنی پروفائل کا ڈیزائن، PowerPoint اور PDF | DASHIO" },
    { ar: "نراجع أرقامك مع بعضها قبل التصميم ونسألك عمّا لا يتفق، ثم تستلم ملف PowerPoint تعدّله ونسخة PDF لعملائك. شاهد عينتين وافتح ملف العينة.", en: "We check your figures against each other before the design and ask about any that disagree. You get an editable PowerPoint and a PDF. See two samples.", ur: "ڈیزائن سے پہلے ہم آپ کے اعداد آپس میں ملاتے اور فرق پر پوچھتے ہیں، پھر قابلِ ترمیم PowerPoint اور PDF دیتے ہیں۔ دو نمونے دیکھیں۔" },
  ),
};
