// What search engines and link previews read for the done-for-you services' pages (owner, 2026-12-24), beside shared/storeSeo.ts and under its rules:
// build time only, a title of about 60 characters, a description of about 155, nothing promised that the page does not do.
// Since 2026-12-30 (sales thread's search texts, coordinator's order) the services at one price say it, because buyers search by price: a fixed price may stand in the title;
// a launch price stands only in the description, with its limit and what follows it, so it stays true after the first paid orders. storeServices.test.ts holds every figure to the price list.
import type { SeoEntry } from "./storeSeo";

const e = (title: SeoEntry["title"], description: SeoEntry["description"]): SeoEntry => ({ title, description });
export const SERVICE_PAGE_SEO: Readonly<Record<string, SeoEntry>> = {
  "/services": e(
    { ar: "موقع وفيديو إعلاني ومنيو وعرض بوربوينت بسعر مكتوب | DASHIO", en: "Websites, video ads, menus and PowerPoint, priced | DASHIO", ur: "ویب سائٹ، ویڈیو اشتہار، مینو اور پریزنٹیشن، لکھی قیمت پر | DASHIO" },
    { ar: "موقع من صفحة واحدة لمحلك، و4 فيديوهات في الشهر بـ319 ريالاً، وملف تعريفي لشركتك بـ344، وسيرة ذاتية بـ49، ومستندات إلى Excel. السعر والمدة مكتوبان قبل الطلب.", en: "A one-page website for your shop, a CV for 49 SAR, 4 videos a month for 319, a company profile for 344, and documents to Excel. Price and time are written first.", ur: "دکان کی ایک صفحے کی ویب سائٹ، مہینے کی 4 ویڈیوز 319 ریال، سی وی 49، کمپنی پروفائل 344، دستاویزات سے Excel اور ڈیش بورڈ۔ قیمت اور مدت آرڈر سے پہلے لکھی ہے۔" },
  ),
  "/services/planning": e(
    { ar: "جدول زمني Primavera P6 ومراجعته قبل التقديم | DASHIO", en: "Primavera P6 schedule, built or checked | DASHIO", ur: "Primavera P6 شیڈول بنوائیں یا جانچیں | DASHIO" },
    { ar: "جدول أساسي على ترخيص P6 لديك، أو فحص جودة قبل التقديم للاستشاري، أو تحليل تأخير وقيمة مكتسبة، بعرض سعر نكتبه لك.", en: "A baseline schedule on your own P6 licence, a quality check before you submit it, or a delay and earned value analysis, on a written quote.", ur: "آپ کے P6 لائسنس پر بنیادی شیڈول، جمع کرانے سے پہلے معیار کی جانچ، یا تاخیر اور حاصل شدہ قدر کا تجزیہ، تحریری قیمت کی پیشکش پر۔" },
  ),
  "/services/dashboards": e(
    { ar: "تصميم لوحة Power BI أو Excel من ملفك | DASHIO", en: "Power BI or Excel dashboard from your file | DASHIO", ur: "آپ کی فائل سے Power BI یا Excel ڈیش بورڈ | DASHIO" },
    { ar: "لوحة Excel تتحدث من ملفك أو قالب تقرير لمشروعك، بسعر ومدة مكتوبين، ولوحة Power BI بعرض سعر. شاهد مثالاً قبل أن تطلب.", en: "An Excel dashboard that refreshes from your file, or a project report template, at a written price and time. Power BI dashboards on quote. See a sample first.", ur: "Excel ڈیش بورڈ جو آپ کی فائل سے تازہ ہوتا ہے، یا پروجیکٹ رپورٹ کا سانچہ، لکھی قیمت اور مدت پر۔ Power BI ڈیش بورڈ قیمت کی پیشکش پر۔ پہلے مثال دیکھیں۔" },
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
    { ar: "محتوى سوشيال ميديا لمحلك: 4 فيديوهات بـ319 | DASHIO", en: "Social media content for your shop: 4 videos for 319 SAR | DASHIO", ur: "دکان کے لیے سوشل میڈیا مواد: 4 ویڈیوز 319 ریال | DASHIO" },
    { ar: "4 فيديوهات بـ319، أو 8 فيديوهات و8 تصاميم بـ799. ترسل صورك من جوالك وأسعارك ونجهّز لك الشهر. تدفع لكل شهر وحده، بلا تجديد تلقائي.", en: "4 videos for 319, or 8 videos and 8 designs for 799. Send your phone photos and prices and we prepare the month. Paid month by month, no renewal.", ur: "4 ویڈیوز 319 میں، یا 8 ویڈیوز اور 8 ڈیزائن 799 میں۔ موبائل کی تصاویر اور قیمتیں بھیجیں، ہم مہینہ تیار کرتے ہیں۔ ہر مہینے کی الگ ادائیگی، خودکار تجدید نہیں۔" },
  ),
  "/services/shop-website": e(
    { ar: "تصميم موقع لمطعم أو عيادة أو محل، صفحة واحدة | DASHIO", en: "One-page website for a restaurant, clinic or shop | DASHIO", ur: "ریسٹورنٹ، کلینک یا دکان کی ایک صفحے کی ویب سائٹ | DASHIO" },
    { ar: "صفحة بالعربية والإنجليزية فيها أسعارك ودوامك وموقعك، والطلب يصلك رسالة جاهزة. 399 ريالاً لأول 10 طلبات مدفوعة، ثم 599. جرّب نموذجين.", en: "Your prices, hours and location on one page in Arabic and English, with orders as a ready message. 399 SAR for the first 10 paid orders, then 599.", ur: "ایک صفحے پر قیمتیں، اوقات اور مقام، عربی اور انگریزی میں۔ پہلے 10 ادا شدہ آرڈرز کے لیے 399 ریال، پھر 599۔" },
  ),
  "/services/month-plan": e(
    { ar: "خطة محتوى تيك توك لمحلك لشهر كامل | DASHIO", en: "A month's TikTok content plan for your shop | DASHIO", ur: "آپ کی دکان کے لیے TikTok کا ماہانہ مواد پلان | DASHIO" },
    { ar: "12 منشوراً مكتوبة لمحلك: ماذا تصوّر بجوالك، وماذا تكتب، ومتى تنشر. 49 ريالاً شامل الضريبة. شاهد خطة مغسلة وخطة مقهى كاملتين.", en: "12 posts written for your shop: what to film on your phone, what to write and when to post. 49 SAR with VAT. See two complete plans.", ur: "آپ کی دکان کے لیے لکھی 12 پوسٹس: موبائل سے کیا فلمائیں، کیا لکھیں اور کب پوسٹ کریں۔ 49 ریال ٹیکس سمیت۔ دو مکمل پلان دیکھیں۔" },
  ),
  "/services/marketing-employee": e(
    { ar: "مغناطيس، موظف تسويق لمتجرك ومنشورات كل أسبوع | DASHIO", en: "Magnet, AI marketing worker for your shop, weekly posts | DASHIO", ur: "مقناطیس، دکان کے لیے AI مارکیٹنگ ملازم، ہر ہفتے پوسٹس | DASHIO" },
    { ar: "12 منشوراً بنصوصها وخطة نشر كل شهر بـ299 ريالاً، ومع متابعة منافسيك ورسالة عرض أسبوعية 449، ومع موقع 899. شاهد أسبوعاً كاملاً لمقهى.", en: "12 posts with captions and a posting plan each month for 299 SAR, 449 with competitors followed and a weekly offer message, 899 with a website.", ur: "ہر مہینے متن کے ساتھ 12 پوسٹس اور پلان 299 ریال میں، حریفوں پر نظر اور ہفتہ وار پیغام کے ساتھ 449، ویب سائٹ کے ساتھ 899۔ پورا ہفتہ دیکھیں۔" },
  ),
  "/services/sinnara": e(
    { ar: "صنّارة: طلبات مستقل المناسبة لك، مع نص العرض | DASHIO", en: "Sinnara: the Mostaql requests that fit you, with the offer | DASHIO", ur: "صنّارہ: Mostaql کے مناسب کام، پیشکش کے ساتھ | DASHIO" },
    { ar: "كل يوم على بريدك: الطلبات المناسبة لتخصصك من مستقل، ومع كل طلب السعر الذي تطلبه ونص العرض. تنسخه وترسله أنت. 99 ريالاً للشهر ومعه أسبوع. شاهد يوماً كاملاً.", en: "Every day by e-mail: the Mostaql requests that fit your speciality, each with the price to ask and the offer's text. You send it yourself. 99 SAR a month plus a week.", ur: "ہر روز ای میل پر: آپ کے شعبے کے مطابق Mostaql کے کام، قیمت اور پیشکش کے متن کے ساتھ۔ بھیجتے آپ خود ہیں۔ مہینہ اور ایک ہفتہ 99 ریال میں۔" },
  ),
  "/services/invitations": e(
    { ar: "دعوات وبروشورات وإعلانات قصيرة | DASHIO", en: "Arabic invitations, brochures and short ads | DASHIO", ur: "دعوتیں، بروشر اور مختصر اشتہار | DASHIO" },
    { ar: "دعوة زواج أو تخرّج أو افتتاح، أو بروشور من صفحة، أو إعلان: تصميم متحرك حتى 18 ثانية وصورة مطابقة. 39 ريالاً شامل الضريبة. شاهد النماذج.", en: "A wedding, graduation or opening invitation, a one-page brochure or an ad: a moving design of up to 18 seconds and a picture. 39 SAR with VAT.", ur: "شادی، گریجویشن یا افتتاح کی دعوت، ایک صفحے کا بروشر یا اشتہار: 18 سیکنڈ تک کا متحرک ڈیزائن اور تصویر۔ 39 ریال ٹیکس سمیت۔" },
  ),
  "/services/motion-video": e(
    { ar: "تصميم فيديو موشن جرافيك يشرح خدمتك | DASHIO", en: "Motion graphics video that explains your service | DASHIO", ur: "آپ کی سروس سمجھانے والی موشن ویڈیو | DASHIO" },
    { ar: "فيديو حتى دقيقة، رسوم وكلام يتحركان بألوانك، بموسيقى وبلا تعليق صوتي. 99 ريالاً لأول 10 طلبات مدفوعة، ثم 199. شاهد نموذجين.", en: "Up to a minute of moving drawings and words in your colours, with music and no voice-over. 99 SAR for the first 10 paid orders, then 199.", ur: "ایک منٹ تک حرکت کرتی ڈرائنگ اور الفاظ، آپ کے رنگوں میں، موسیقی کے ساتھ۔ پہلے 10 ادا شدہ آرڈرز کے لیے 99 ریال، پھر 199۔" },
  ),
  "/services/made-for-you": e(
    { ar: "تصميم عرض بوربوينت أو فيديو حسب طلبك | DASHIO", en: "PowerPoint slides or a video, made to order | DASHIO", ur: "فرمائش پر پریزنٹیشن یا ویڈیو | DASHIO" },
    { ar: "عرض من 5 إلى 7 شرائح تعدّله بنفسك: 49 ريالاً لأول 10 طلبات مدفوعة ثم 79. فيديو حتى دقيقة: 99 ثم 199.", en: "5 to 7 slides you can edit: 49 SAR for the first 10 paid orders, then 79. A video of up to a minute: 99, then 199.", ur: "5 سے 7 قابلِ ترمیم سلائیڈز: پہلے 10 ادا شدہ آرڈرز کے لیے 49 ریال، پھر 79۔ ایک منٹ تک کی ویڈیو: 99، پھر 199۔" },
  ),
  "/services/menu": e(
    { ar: "تصميم منيو مطعم أو كافيه بـ99 ريالاً، جاهز للطباعة | DASHIO", en: "Restaurant or café menu design for 99 SAR | DASHIO", ur: "ریستوران یا کیفے کا مینو ڈیزائن 99 ریال میں | DASHIO" },
    { ar: "منيو من وجهين حتى 30 صنفاً، بصورك وأسعارك وشعارك، للطباعة ولواتساب، مع جولتي تعديل. خلال يومي عمل من وصول دفعك وموادك. شاهد النموذج.", en: "A two-sided menu of up to 30 dishes, with your photos, prices and logo, to print and to send on WhatsApp. Two revision rounds. See the sample first.", ur: "30 کھانوں تک کا دو طرفہ مینو، آپ کی تصاویر، قیمتوں اور لوگو کے ساتھ، پرنٹ اور واٹس ایپ کے لیے، دو بار ترمیم کے ساتھ۔ پہلے نمونہ دیکھیں۔" },
  ),
  "/services/digital-team": e(
    { ar: "موظفك الرقمي: ردود وفواتير ومنيو لمحلك | DASHIO", en: "Your digital staff: replies, invoices and menu | DASHIO", ur: "آپ کا ڈیجیٹل عملہ: جواب، انوائسز اور مینو | DASHIO" },
    { ar: "ردّاد يكتب ردود زبائنك وترسلها أنت، وجدول يرتب فواتيرك في Excel، وذوّاق يصمم المنيو. اختر واحداً أو الثلاثة، بسعر مكتوب وبلا اشتراك.", en: "One writes your customers' replies for you to send, one sorts invoices into Excel, one designs your menu. Take one or all three, at a written price, no subscription.", ur: "ایک گاہکوں کے جواب لکھتا ہے جو آپ بھیجیں، ایک انوائسز کو Excel میں ترتیب دیتا ہے، ایک مینو ڈیزائن کرتا ہے۔ ایک لیں یا تینوں، لکھی قیمت پر۔" },
  ),
  "/services/ai-agent": e(
    { ar: "وكيل ذكاء اصطناعي يكتب ردودك على الزبائن بأسعارك | DASHIO", en: "AI agent that writes your shop's replies and prices | DASHIO", ur: "AI ایجنٹ جو آپ کی قیمتوں سے گاہکوں کے جواب لکھے | DASHIO" },
    { ar: "تلصق رسالة الزبون، فيكتب الرد والسعر من قائمتك، وترسله أنت. لحسابك على Gemini أو Claude، ونتأكد معك من عمله. 199 ريالاً لأول 10 طلبات مدفوعة، ثم 349.", en: "Paste a customer's message; it writes the reply and price, and you send it. For your Gemini or Claude account. 199 SAR for the first 10 paid orders, then 349.", ur: "گاہک کا پیغام پیسٹ کریں، یہ جواب اور قیمت لکھے، بھیجیں آپ۔ آپ کے Gemini یا Claude اکاؤنٹ کے لیے، آپ کے ساتھ جانچ کر۔ پہلے 10 ادا شدہ آرڈرز 199 ریال، پھر 349۔" },
  ),
  "/services/presentations": e(
    { ar: "عرض بوربوينت من ملف إكسل وملاحظاتك، 344 ريالاً | DASHIO", en: "PowerPoint deck from your Excel and notes, 344 SAR | DASHIO", ur: "Excel اور نوٹس سے PowerPoint پریزنٹیشن، 344 ریال | DASHIO" },
    { ar: "عرض لشركاء أو مستثمر أو إدارة، حتى 15 شريحة تعدّلها بنفسك، بأرقام نراجعها معك وكلام مكتوب تحت كل شريحة. شاهد المثال كاملاً.", en: "A deck for partners, an investor or management: up to 15 slides you can edit, with figures we check with you and words under each slide.", ur: "شراکت داروں، سرمایہ کار یا انتظامیہ کے لیے 15 تک قابلِ ترمیم سلائیڈز، آپ کے ساتھ جانچے اعداد اور ہر سلائیڈ کے نیچے کہنے کی بات۔" },
  ),
  "/services/ai-reading": e(
    { ar: "تهيئة موقعك ليقرأه الذكاء الاصطناعي صحيحاً (GEO) | DASHIO", en: "Make your website clear to AI assistants (GEO) | DASHIO", ur: "ویب سائٹ کو AI کے لیے واضح بنائیں (GEO) | DASHIO" },
    { ar: "نصلح السعر والدوام المتعارضين في موقعك، حتى 10 صفحات، ونريك قبل وبعد. لا نعد بظهور ولا ترتيب. 199 ريالاً لأول 10 طلبات مدفوعة، ثم 349.", en: "We fix prices and hours that disagree on your site, up to 10 pages. No promise of rank or mention. 199 SAR for the first 10 paid orders, then 349.", ur: "آپ کی سائٹ کے 10 صفحات تک متضاد قیمتیں اور اوقات ٹھیک کرتے ہیں۔ ظاہر ہونے کا وعدہ نہیں۔ پہلے 10 ادا شدہ آرڈرز 199 ریال، پھر 349۔" },
  ),
  "/services/cv": e(
    { ar: "كتابة سيرة ذاتية ATS بـ49 ريالاً، بالعربية أو الإنجليزية | DASHIO", en: "ATS CV writing for 49 SAR, Arabic or English | DASHIO", ur: "ATS سی وی 49 ریال میں، عربی یا انگریزی | DASHIO" },
    { ar: "نسخة بعمود واحد لمواقع التوظيف ونسخة مصممة، بملفات Word وPDF خلال 24 ساعة من وصول دفعك وإجاباتك كاملة. نكتب خبرتك أنت، ولا نضيف ما لم تذكره.", en: "A one-column copy for job sites and a designed one, in Word and PDF, within 24 hours of your payment and full answers. Your own experience, nothing added.", ur: "نوکری کی سائٹس کے لیے ایک کالم والی کاپی اور ایک ڈیزائن شدہ، Word اور PDF میں، ادائیگی اور مکمل جوابات ملنے کے 24 گھنٹوں میں۔ صرف آپ کا اپنا تجربہ۔" },
  ),
  "/services/video-ad": e(
    { ar: "فيديو إعلاني لمنتجك من صور جوالك | DASHIO", en: "A video ad for your product from phone photos | DASHIO", ur: "موبائل کی تصاویر سے پروڈکٹ کا ویڈیو اشتہار | DASHIO" },
    { ar: "فيديو من 13 إلى 15 ثانية بسعرك وعرضك وموسيقى، جاهز لإنستغرام وتيك توك وواتساب. 79 ريالاً لأول 10 طلبات مدفوعة، ثم 99. شاهد ثلاث عينات.", en: "A 13 to 15 second video with your price, your offer and music, ready for Instagram, TikTok and WhatsApp. 79 SAR for the first 10 paid orders, then 99.", ur: "13 سے 15 سیکنڈ کی ویڈیو، آپ کی قیمت، آفر اور موسیقی کے ساتھ، انسٹاگرام، TikTok اور واٹس ایپ کے لیے تیار۔ پہلے 10 ادا شدہ آرڈرز کے لیے 79 ریال، پھر 99۔" },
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
    { ar: "تصوير منتجات بلا استوديو: ثلاث صور من جوالك | DASHIO", en: "Product pictures without a studio, from your phone | DASHIO", ur: "بغیر اسٹوڈیو پروڈکٹ کی تین تصاویر، موبائل سے | DASHIO" },
    { ar: "صورة بخلفية بيضاء للمتجر، وصورة لإنستغرام، وصورة عليها السعر، ومنتجك يبقى كما هو. 39 ريالاً لأول 50 طلباً مدفوعاً، ثم 79.", en: "One picture on white for your store, one for Instagram and one with the price, with your product unchanged. 39 SAR for the first 50 paid orders, then 79.", ur: "اسٹور کے لیے سفید پس منظر والی تصویر، ایک انسٹاگرام کے لیے اور ایک قیمت کے ساتھ، پروڈکٹ ویسی ہی۔ پہلے 50 ادا شدہ آرڈرز کے لیے 39 ریال، پھر 79۔" },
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
    { ar: "تصميم بروفايل شركة PowerPoint بـ344 ريالاً | DASHIO", en: "Company profile in PowerPoint for 344 SAR | DASHIO", ur: "کمپنی پروفائل PowerPoint میں، 344 ریال | DASHIO" },
    { ar: "ملف تعريفي لشركتك من معلوماتك أنت: نراجع أرقامك مع بعضها ونسألك عمّا لا يتفق، ثم تستلم ملف PowerPoint تعدّله بنفسك ونسخة PDF. شاهد عينتين.", en: "A profile from your own information: we check your figures against each other, ask about any that disagree, and give you an editable PowerPoint and a PDF.", ur: "آپ کی اپنی معلومات سے کمپنی پروفائل: ہم اعداد آپس میں ملاتے، فرق پر پوچھتے، اور قابلِ ترمیم PowerPoint اور PDF دیتے ہیں۔ دو نمونے دیکھیں۔" },
  ),
};
