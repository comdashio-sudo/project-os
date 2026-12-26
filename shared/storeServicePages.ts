// What each done-for-you service says on its group's page (client/src/pages/Services.tsx): for whom, what the buyer receives, what we need from them, what
// is outside the service, and any condition that decides whether they can buy it. Loaded with that page only, never with the store's first page.
// The scope is the owner's approved catalogue (2026-12-22). Nothing is promised beyond it: no client names, no counts, no approval by a consultant.
import type { ServiceGroupId, ServiceWords } from "./storeServices";

export type ServicePage = {
  /** Who needs it and why, in one or two sentences. */
  purpose: ServiceWords;
  gets: readonly ServiceWords[];
  needs: readonly ServiceWords[];
  /** What is not part of the price. */
  outside: ServiceWords;
  /** A condition the buyer has to meet, said before they order. */
  condition?: ServiceWords;
};
const w = (ar: string, en: string, ur: string): ServiceWords => ({ ar, en, ur });

/** The page's first line for each group: the buyer's situation, then what they receive. */
export const GROUP_PAGES: Record<ServiceGroupId, { headline: ServiceWords; lead: ServiceWords }> = {
  planning: {
    headline: w("جدول زمني تعرف منه أين يقف مشروعك", "A schedule that tells you where your project stands", "ایسا شیڈول جو بتائے آپ کا پروجیکٹ کہاں کھڑا ہے"),
    lead: w("للمقاول والمطوّر وفريق المشروع: نبني جدولك، أو نفحصه قبل التقديم، أو نقول لك لماذا تأخر وكيف تستدرك.", "For contractors, developers and project teams: we build your schedule, check it before you submit, or tell you why it slipped and how to recover.", "ٹھیکیداروں، ڈیولپرز اور پروجیکٹ ٹیموں کے لیے: ہم آپ کا شیڈول بناتے ہیں، جمع کرانے سے پہلے جانچتے ہیں، یا بتاتے ہیں تاخیر کیوں ہوئی اور کیسے پوری ہو۔"),
  },
  dashboards: {
    headline: w("إدارتك ترى الوضع كله في صفحة", "Your management sees it all on one page", "آپ کی انتظامیہ ایک صفحے پر سب دیکھے"),
    lead: w("لمن يجمع تقريره يدوياً من ملفات Excel كل أسبوع: لوحة أو قالب يتحدّث من ملفك.", "For anyone who builds the report by hand from Excel files every week: a dashboard or a template that refreshes from your file.", "ان کے لیے جو ہر ہفتے Excel فائلوں سے ہاتھ سے رپورٹ بناتے ہیں: ایک ڈیش بورڈ یا سانچہ جو آپ کی فائل سے تازہ ہوتا ہے۔"),
  },
  automation: {
    headline: w("العمل المتكرر ينجز نفسه، وفريقك يتابع", "Repeated work does itself, and your team follows up", "دہرایا جانے والا کام خود ہو، اور آپ کی ٹیم نگرانی کرے"),
    lead: w("لمن يعيد العمل نفسه كل أسبوع أو كل شهر: مطابقة ملفات، أو تقرير، أو نموذج يرقّم ويذكّر. نبنيه مرة، ثم تشغّله أنت.", "For anyone who repeats the same work every week or month: matching files, a report, or a form that numbers and reminds. We build it once, and you run it.", "ان کے لیے جو ہر ہفتے یا ہر ماہ وہی کام دہراتے ہیں: فائلیں ملانا، رپورٹ، یا ایسا فارم جو نمبر دے اور یاد دلائے۔ ہم ایک بار بناتے ہیں، پھر آپ چلاتے ہیں۔"),
  },
  data: {
    headline: w("من ملفات مبعثرة إلى جدول واحد نظيف", "From scattered files to one clean table", "بکھری فائلوں سے ایک صاف جدول تک"),
    lead: w("لمن يعيد كتابة الفواتير والتقارير بيده: ننقلها ونوحّدها، ونعلّم ما لم نتأكد منه ولا نخمّنه.", "For anyone retyping invoices and reports: we move and standardise them, and mark what we could not be sure of instead of guessing.", "ان کے لیے جو انوائس اور رپورٹس ہاتھ سے دوبارہ لکھتے ہیں: ہم انہیں منتقل اور یکساں کرتے ہیں، اور جس کا یقین نہ ہو اسے نشان زد کرتے ہیں، اندازہ نہیں لگاتے۔"),
  },
  cost: {
    headline: w("راجع الأرقام قبل أن توقّع عليها", "Check the figures before you sign them", "دستخط سے پہلے اعداد جانچیں"),
    lead: w("لمالك المشروع والمقاول والاستشاري: فروقات المستخلص بنداً بنداً، ومتى يضيق النقد، وأي خطر يحتاج صاحباً.", "For owners, contractors and consultants: a claim's differences line by line, when cash gets tight, and which risk needs an owner.", "مالکان، ٹھیکیداروں اور کنسلٹنٹس کے لیے: بل کے فرق مد بہ مد، نقد کب تنگ ہوگا، اور کس خطرے کا ذمہ دار چاہیے۔"),
  },
  "real-estate": {
    headline: w("اعرف أقصى ثمن للأرض قبل أن تشتريها", "Know the most to pay for the land before you buy it", "خریدنے سے پہلے زمین کی زیادہ سے زیادہ قیمت جانیں"),
    lead: w("لمطوّر أو مستثمر يدرس أرضاً أو مشروعاً سكنياً: أرقام شهراً بشهر، وما يحدث إن نزل السعر أو تأخر البيع.", "For a developer or investor studying a plot or a residential project: figures month by month, and what happens if the price drops or sales are late.", "ایسے ڈیولپر یا سرمایہ کار کے لیے جو زمین یا رہائشی پروجیکٹ پر غور کر رہا ہو: ماہ بہ ماہ اعداد، اور قیمت گرنے یا فروخت میں تاخیر کا اثر۔"),
  },
  ai: {
    headline: w("الذكاء الاصطناعي يعمل لك، ونحن نراجع", "AI does the work for you, and we check it", "مصنوعی ذہانت آپ کا کام کرے، اور ہم جانچیں"),
    lead: w("لصاحب عمل يريد النتيجة لا أداة جديدة يتعلمها: اطلب المتاح اليوم بسعره، واطلب عرض سعر لما يحتاج نطاقاً خاصاً بك، ونخبرك حين يُفتح الباقي.", "For a business that wants the result, not one more tool to learn: order what is available today at its price, ask for a quote where the scope is your own, and we tell you when the rest opens.", "ایسے کاروبار کے لیے جو نتیجہ چاہتا ہے، سیکھنے کو ایک اور ٹول نہیں: جو دستیاب ہے آج اس کی قیمت پر منگوائیں، جہاں دائرہ آپ کا اپنا ہو وہاں قیمت لکھوائیں، اور باقی کھلنے پر ہم بتائیں گے۔"),
  },
};

const P6_LICENCE = w(
  "العمل على ترخيص Primavera P6 لديكم: بصلاحية دخول تمنحونها، أو نجهّز ملف استيراد Excel يستورده فريقكم. الترخيص نفسه ليس ضمن الخدمة.",
  "The work runs on your own Primavera P6 licence: with access you grant, or as an Excel import file your team loads. The licence itself is not part of the service.",
  "کام آپ کے اپنے Primavera P6 لائسنس پر ہوتا ہے: آپ کی دی ہوئی رسائی سے، یا Excel امپورٹ فائل جو آپ کی ٹیم لوڈ کرے۔ لائسنس خود سروس میں شامل نہیں۔",
);

export const SERVICE_PAGES: Record<string, ServicePage> = {
  // ── planning
  SCHEDULE_CHECK: {
    purpose: w("قبل أن ترسل الجدول إلى الاستشاري، اعرف ما قد يرفضه من أجله.", "Before the schedule goes to the consultant, know what could get it rejected.", "شیڈول کنسلٹنٹ کو بھیجنے سے پہلے جانیں کہ وہ کس وجہ سے رد ہو سکتا ہے۔"),
    gets: [w("فحص العلاقات والقيود والفجوات الزمنية والمسار الحرج", "A check of logic, constraints, lags and the critical path", "تعلقات، پابندیوں، وقفوں اور کریٹیکل پاتھ کی جانچ"), w("تقرير بكل ملاحظة وكيف تُصحَّح", "A report of every finding and how to fix it", "ہر نکتے اور اس کی درستی کی رپورٹ")],
    needs: [w("ملف الجدول بصيغة XER", "The schedule as an XER file", "شیڈول کی XER فائل"), w("مواصفات الجدولة في عقدك إن وُجدت", "Your contract's scheduling requirements, if any", "معاہدے میں شیڈول کی شرائط، اگر ہوں")],
    outside: w("تنفيذ التصحيحات داخل الجدول نفسه.", "Making the corrections inside the schedule itself.", "شیڈول کے اندر خود درستیاں کرنا۔"),
  },
  P6_MONTHLY_UPDATE: {
    purpose: w("التحديث يعطيك تاريخ انتهاء جديداً. نحن نقول لك ما الذي حرّكه.", "An update gives you a new finish date. We tell you what moved it.", "اپ ڈیٹ نئی تاریخِ اختتام دیتی ہے۔ ہم بتاتے ہیں کہ اسے کس چیز نے بدلا۔"),
    gets: [w("تقرير من 3 إلى 4 صفحات بالعربية أو الإنجليزية", "A 3 to 4 page report in Arabic or English", "عربی یا انگریزی میں 3 سے 4 صفحات کی رپورٹ"), w("أهم 5 أسباب للتأخير وأثر كل منها بالأيام، وخيارات استدراك", "The top 5 causes of delay, the days each one cost, and recovery options", "تاخیر کی 5 بڑی وجوہات، ہر ایک کا دنوں میں اثر، اور تلافی کے طریقے"), w("صفحة Power BI للمسار الحرج وجدول المخطط مقابل الفعلي", "A Power BI page for the critical path, and a planned against actual table", "کریٹیکل پاتھ کا Power BI صفحہ، اور منصوبہ بمقابلہ اصل کا جدول")],
    needs: [w("ملف XER المحدَّث وملف خط الأساس من نظامك", "The updated XER and the baseline XER from your system", "آپ کے سسٹم سے تازہ XER اور بیس لائن XER"), w("تاريخ بيانات التحديث", "The update's data date", "اپ ڈیٹ کی ڈیٹا تاریخ")],
    outside: w("إدخال التقدم داخل P6 (يتم على ترخيصكم)، وتحليل التأخير لمطالبة تمديد مدة. الحد 300 نشاط لكل تقرير.", "Entering progress in P6 (done on your licence), and delay analysis for an extension of time claim. Up to 300 activities a report.", "P6 میں پیش رفت کا اندراج (آپ کے لائسنس پر ہوتا ہے)، اور مدت میں توسیع کے دعوے کا تجزیہ۔ ہر رپورٹ میں 300 سرگرمیوں تک۔"),
  },
  P6_SMALL: {
    purpose: w("مشروع جديد أو مناقصة تحتاج جدولاً تعاقدياً مكتملاً على P6.", "A new project or a tender that needs a complete contract schedule in P6.", "نیا پروجیکٹ یا ٹینڈر جسے P6 میں مکمل معاہداتی شیڈول چاہیے۔"),
    gets: [w("جدول حتى 300 نشاط: هيكل عمل وعلاقات كاملة ومسار حرج", "A schedule of up to 300 activities: work breakdown, complete logic and critical path", "300 سرگرمیوں تک کا شیڈول: کام کی تقسیم، مکمل تعلقات اور کریٹیکل پاتھ"), w("مخطط جانت PDF بمقاس A3 وقائمة الأنشطة الحرجة", "An A3 Gantt chart in PDF and the list of critical activities", "A3 سائز میں PDF گینٹ چارٹ اور اہم سرگرمیوں کی فہرست"), w("مذكرة افتراضات من صفحة واحدة", "A one-page note of the assumptions", "مفروضات کا ایک صفحے کا نوٹ")],
    needs: [w("نطاق العمل أو جدول الكميات", "The scope of work or the bill of quantities", "کام کا دائرہ یا مقداروں کا جدول (BOQ)"), w("تاريخ البدء والمدة والمعالم التعاقدية", "The start date, the duration and the contract milestones", "آغاز کی تاریخ، مدت اور معاہدے کے سنگِ میل")],
    outside: w("تحميل الموارد والتكلفة، وما زاد عن 300 نشاط.", "Resource and cost loading, and anything over 300 activities.", "وسائل اور لاگت کا اندراج، اور 300 سے زیادہ سرگرمیاں۔"),
    condition: P6_LICENCE,
  },
  P6_MEDIUM: {
    purpose: w("جدول مشروع متوسط يطلب فيه المالك الموارد والتكلفة ومنحنى S.", "A mid-sized project where the owner asks for resources, cost and an S-curve.", "درمیانہ پروجیکٹ جس میں مالک وسائل، لاگت اور S-curve مانگتا ہے۔"),
    gets: [w("جدول حتى 1,000 نشاط بعلاقات كاملة ومسار حرج", "A schedule of up to 1,000 activities with complete logic and critical path", "1,000 سرگرمیوں تک کا شیڈول، مکمل تعلقات اور کریٹیکل پاتھ کے ساتھ"), w("تحميل الموارد والتكلفة على الأنشطة", "Resources and cost loaded on the activities", "سرگرمیوں پر وسائل اور لاگت کا اندراج"), w("منحنى S للمخطط", "The planned S-curve", "منصوبے کا S-curve")],
    needs: [w("نطاق العمل وجدول الكميات بالأسعار", "The scope of work and the priced bill of quantities", "کام کا دائرہ اور قیمتوں سمیت مقداروں کا جدول"), w("الموارد المتاحة ومعدلات الإنتاج عندك", "Your available resources and production rates", "آپ کے دستیاب وسائل اور پیداوار کی شرحیں"), w("تاريخ البدء والمدة والمعالم التعاقدية", "The start date, the duration and the contract milestones", "آغاز کی تاریخ، مدت اور معاہدے کے سنگِ میل")],
    outside: w("ما زاد عن 1,000 نشاط، والتحديثات الشهرية بعد التسليم.", "Anything over 1,000 activities, and monthly updates after delivery.", "1,000 سے زیادہ سرگرمیاں، اور حوالگی کے بعد ماہانہ اپ ڈیٹس۔"),
    condition: P6_LICENCE,
  },
  TENDER_PROGRAMME: {
    purpose: w("الجزء الفني من عطائك يحتاج برنامجاً ومنهجية قبل موعد الإغلاق.", "The technical part of your bid needs a programme and a method statement before it closes.", "آپ کی بولی کے تکنیکی حصے کو آخری تاریخ سے پہلے پروگرام اور طریقہ کار چاہیے۔"),
    gets: [w("برنامج زمني مبدئي للمشروع", "An outline programme for the project", "پروجیکٹ کا ابتدائی پروگرام"), w("منهجية التنفيذ مكتوبة", "A written method statement", "کام کے طریقہ کار کی تحریر"), w("هيكل تنظيمي للفريق", "A team organisation chart", "ٹیم کا تنظیمی خاکہ")],
    needs: [w("وثائق المناقصة ونطاق العمل", "The tender documents and scope of work", "ٹینڈر کی دستاویزات اور کام کا دائرہ"), w("موعد إغلاق العطاء", "The bid closing date", "بولی کی آخری تاریخ"), w("طريقة عملك المعتادة وفريقك المقترح", "Your usual way of working and proposed team", "آپ کا معمول کا طریقہ اور مجوزہ ٹیم")],
    outside: w("تسعير العطاء، وتقديمه إلى الجهة، والفوز بالمناقصة ليس مضموناً.", "Pricing the bid or submitting it, and winning the tender is not guaranteed.", "بولی کی قیمت لگانا یا جمع کرانا، اور ٹینڈر جیتنے کی ضمانت نہیں۔"),
  },
  EARNED_VALUE: {
    purpose: w("تعرف إن كنت متأخراً أو تصرف أكثر من المخطط، وأين ينتهي المشروع إن استمر هكذا.", "Know whether you are late or overspending, and where the project ends if it goes on like this.", "جانیں کہ آپ تاخیر میں ہیں یا زیادہ خرچ کر رہے ہیں، اور یہی حال رہا تو پروجیکٹ کہاں ختم ہوگا۔"),
    gets: [w("مؤشرا الأداء SPI وCPI ومعناهما لمشروعك", "The SPI and CPI indicators and what they mean for your project", "SPI اور CPI کے اشاریے اور آپ کے پروجیکٹ کے لیے ان کا مطلب"), w("توقع التكلفة وتاريخ الانتهاء عند الإنجاز", "A forecast of the final cost and finish date", "مکمل ہونے پر لاگت اور تاریخ کا اندازہ")],
    needs: [w("الميزانية الموزعة على الأنشطة أو البنود", "The budget split by activity or item", "سرگرمیوں یا مدات میں تقسیم شدہ بجٹ"), w("نسب الإنجاز والتكلفة الفعلية حتى تاريخ محدد", "Progress and actual cost up to a set date", "ایک مقررہ تاریخ تک پیش رفت اور اصل لاگت")],
    outside: w("جمع بيانات التكلفة من الموقع أو من نظامك المحاسبي.", "Collecting cost data from the site or your accounting system.", "سائٹ یا اکاؤنٹنگ سسٹم سے لاگت کا ڈیٹا جمع کرنا۔"),
  },
  // ── dashboards
  POWER_BI: {
    purpose: w("مدير مشروع أو مكتب إدارة مشاريع يريد متابعة كاملة بفلاتر، لا ملفاً جديداً كل أسبوع.", "A project manager or PMO who wants full follow-up with filters, not a new file every week.", "پروجیکٹ مینیجر یا PMO جسے فلٹرز کے ساتھ مکمل نگرانی چاہیے، ہر ہفتے نئی فائل نہیں۔"),
    gets: [w("لوحة حتى 5 صفحات: ملخص تنفيذي، والتقدم ومنحنى S، والمخاطر والمعلّقات", "Up to 5 pages: executive summary, progress and S-curve, risks and open items", "5 صفحات تک: انتظامی خلاصہ، پیش رفت اور S-curve، خطرات اور زیر التوا امور"), w("ملف PBIX وتوثيق نموذج البيانات", "The PBIX file and the data model's documentation", "PBIX فائل اور ڈیٹا ماڈل کی دستاویز"), w("دليل تحديث من صفحة وجلسة تسليم 30 دقيقة", "A one-page refresh guide and a 30-minute handover", "تازہ کرنے کی ایک صفحے کی رہنمائی اور 30 منٹ کی حوالگی")],
    needs: [w("عينة من ملف البيانات", "A sample of your data file", "ڈیٹا فائل کا نمونہ"), w("المؤشرات التي تريدها ومن سيرى اللوحة", "The indicators you want and who will see the dashboard", "مطلوبہ اشاریے اور ڈیش بورڈ کون دیکھے گا")],
    outside: w("رخص Power BI والنشر على حساب شركتك، ومصدر بيانات ثانٍ.", "Power BI licences, publishing to your company's account, and a second data source.", "Power BI لائسنس، آپ کی کمپنی کے اکاؤنٹ پر اشاعت، اور دوسرا ڈیٹا ماخذ۔"),
  },
  POWER_BI_ONE_PAGE: {
    purpose: w("بداية سريعة: أهم أرقامك في صفحة واحدة من ملف Excel الذي عندك.", "A quick start: your key figures on one page, from the Excel file you have.", "فوری آغاز: آپ کی موجودہ Excel فائل سے اہم اعداد ایک صفحے پر۔"),
    gets: [w("صفحة Power BI واحدة بأهم المؤشرات", "One Power BI page with your key indicators", "اہم اشاریوں کا ایک Power BI صفحہ"), w("ملف PBIX يتحدّث من ملفك", "A PBIX file that refreshes from your file", "PBIX فائل جو آپ کی فائل سے تازہ ہوتی ہے")],
    needs: [w("ملف Excel واحد", "One Excel file", "ایک Excel فائل"), w("المؤشرات التي تهمك", "The indicators that matter to you", "وہ اشاریے جو آپ کے لیے اہم ہیں")],
    outside: w("رخص Power BI والنشر على حساب شركتك.", "Power BI licences and publishing to your company's account.", "Power BI لائسنس اور آپ کی کمپنی کے اکاؤنٹ پر اشاعت۔"),
  },
  EXCEL_DASHBOARD: {
    purpose: w("لمن لا يستعمل Power BI: اللوحة داخل الملف الذي يعرفه فريقك.", "For teams without Power BI: the dashboard lives inside the file your team knows.", "ان ٹیموں کے لیے جو Power BI استعمال نہیں کرتیں: ڈیش بورڈ اسی فائل میں جسے آپ کی ٹیم جانتی ہے۔"),
    gets: [w("مؤشرات ورسوم داخل ملف Excel", "Indicators and charts inside an Excel file", "Excel فائل میں اشاریے اور چارٹ"), w("فلاتر تغيّر الأرقام والرسوم معاً", "Filters that change the figures and charts together", "فلٹرز جو اعداد اور چارٹ ایک ساتھ بدلتے ہیں")],
    needs: [w("ملف البيانات الحالي", "Your current data file", "موجودہ ڈیٹا فائل"), w("المؤشرات المطلوبة", "The indicators you need", "مطلوبہ اشاریے")],
    outside: w("ربط الملف بأنظمة أخرى.", "Connecting the file to other systems.", "فائل کو دوسرے سسٹمز سے جوڑنا۔"),
  },
  REPORT_TEMPLATE: {
    purpose: w("تقرير بشكل ثابت كل أسبوع أو شهر، بدل أن يُبنى من الصفر كل مرة.", "The same report shape every week or month, instead of building it from scratch each time.", "ہر ہفتے یا مہینے ایک ہی شکل کی رپورٹ، ہر بار نئے سرے سے بنانے کے بجائے۔"),
    gets: [w("قالب تقرير للإدارة أو للعميل", "A report template for management or the client", "انتظامیہ یا کلائنٹ کے لیے رپورٹ کا سانچہ"), w("أول تقرير مكتمل من بياناتك", "The first report completed from your data", "آپ کے ڈیٹا سے پہلی مکمل رپورٹ")],
    needs: [w("آخر تقرير أرسلته أو ما يطلبه العميل", "Your last report, or what the client asks for", "آپ کی آخری رپورٹ، یا کلائنٹ کی ضرورت"), w("بيانات الفترة الأولى", "The first period's data", "پہلی مدت کا ڈیٹا")],
    outside: w("إعداد التقارير التالية كل فترة.", "Preparing the reports of the periods after it.", "بعد کی مدتوں کی رپورٹس تیار کرنا۔"),
  },
  // ── automation
  SMALL_AUTOMATION: {
    purpose: w("طلبات أو فواتير أو مراسلات تُتابع في ملفات متفرقة وبالبريد.", "Requests, invoices or letters followed in scattered files and by e-mail.", "درخواستیں، انوائس یا خطوط جو بکھری فائلوں اور ای میل سے دیکھے جاتے ہیں۔"),
    gets: [w("نموذج إدخال وترقيم آلي وحالات واضحة", "An entry form, automatic numbering and clear statuses", "اندراج کا فارم، خودکار نمبر اور واضح حالتیں"), w("تنبيه بالبريد لكل مسؤول بما تأخر عنده", "An e-mail reminder to each person for what is late with them", "ہر ذمہ دار کو اس کے تاخیر والے کام کی ای میل"), w("تقرير أسبوعي يُنشأ تلقائياً، وكود موثّق على حسابك", "A weekly report made automatically, and documented code in your account", "خودکار ہفتہ وار رپورٹ، اور آپ کے اکاؤنٹ میں دستاویزی کوڈ")],
    needs: [w("خطوات العمل كما تتم اليوم", "The steps as you do them today", "کام کے موجودہ مراحل"), w("ملفاتك الحالية والنتيجة التي تريدها", "Your current files and the result you want", "موجودہ فائلیں اور مطلوبہ نتیجہ")],
    outside: w("أكثر من سير عمل واحد، وتطبيقات الجوال.", "More than one workflow, and mobile apps.", "ایک سے زیادہ ورک فلو، اور موبائل ایپس۔"),
  },
  APPS_SCRIPT_TASK: {
    purpose: w("مهمة واحدة في Google Sheets تعيدها بيدك كل يوم.", "One job in Google Sheets that you repeat by hand every day.", "Google Sheets کا ایک کام جو آپ روز ہاتھ سے دہراتے ہیں۔"),
    gets: [w("سكربت ينفذ المهمة: إرسال تقرير بالبريد، أو دمج ملفات، أو نسخ بيانات بين جداول", "A script that does the job: e-mailing a report, merging files or copying data between sheets", "کام کرنے والا اسکرپٹ: رپورٹ ای میل کرنا، فائلیں ملانا یا شیٹس میں ڈیٹا نقل کرنا"), w("يعمل على حسابك في Google، ونجرّبه على نسخة من ملفك قبل أن تستخدمه", "It runs in your own Google account, tested on a copy of your file before you use it", "آپ کے اپنے Google اکاؤنٹ پر چلتا ہے، اور استعمال سے پہلے آپ کی فائل کی نقل پر آزمایا جاتا ہے")],
    needs: [w("وصف المهمة خطوة بخطوة", "The job described step by step", "کام کی مرحلہ وار تفصیل"), w("نسخة من الجداول بلا بيانات حساسة", "A copy of the sheets without sensitive data", "شیٹس کی نقل، حساس ڈیٹا کے بغیر")],
    outside: w("أكثر من مهمة واحدة.", "More than one job.", "ایک سے زیادہ کام۔"),
  },
  APPSHEET_APP: {
    purpose: w("فريق الموقع يسجل من الجوال، والمكتب يرى السجل فوراً.", "The site team records from the phone, and the office sees the register at once.", "سائٹ ٹیم فون سے اندراج کرے، اور دفتر فوراً رجسٹر دیکھے۔"),
    gets: [w("تطبيق جوال: إدخال وصور وتوقيع واعتماد", "A mobile app: entry, photos, signature and approval", "موبائل ایپ: اندراج، تصاویر، دستخط اور منظوری"), w("تقرير من السجل نفسه", "A report from the same register", "اسی رجسٹر سے رپورٹ")],
    needs: [w("النموذج الذي تستعملونه اليوم", "The form you use today", "وہ فارم جو آپ آج استعمال کرتے ہیں"), w("من يدخل ومن يعتمد", "Who enters and who approves", "کون اندراج کرتا ہے اور کون منظور")],
    outside: w("تطوير التطبيق بعد التسليم خارج جولتي التعديل.", "Extending the app after delivery beyond the two revision rounds.", "حوالگی کے بعد دو ترامیم سے آگے ایپ کو بڑھانا۔"),
    condition: w("التطبيق يعمل على اشتراك AppSheet باسم شركتك، ورسومه تُدفع لـGoogle وليست ضمن السعر.", "The app runs on your company's own AppSheet subscription; its fees are paid to Google and are not part of the price.", "ایپ آپ کی کمپنی کی اپنی AppSheet سبسکرپشن پر چلتی ہے؛ اس کی فیس Google کو دی جاتی ہے اور قیمت میں شامل نہیں۔"),
  },
  DIGITAL_FORMS: {
    purpose: w("استمارات ورقية تضيع أو يُعاد إدخالها في الحاسب.", "Paper forms that get lost or typed again into the computer.", "کاغذی فارم جو گم ہو جاتے ہیں یا کمپیوٹر میں دوبارہ لکھے جاتے ہیں۔"),
    gets: [w("حتى 3 استمارات على Google Forms أو AppSheet", "Up to 3 forms in Google Forms or AppSheet", "Google Forms یا AppSheet پر 3 فارم تک"), w("جدول تصل إليه الإجابات مرتبة", "A sheet where the answers arrive in order", "ایک شیٹ جہاں جواب ترتیب سے آتے ہیں")],
    needs: [w("صور الاستمارات أو ملفاتها", "Pictures or files of the forms", "فارم کی تصاویر یا فائلیں"), w("الحقول الإلزامية فيها", "Which fields are required", "لازمی خانے کون سے ہیں")],
    outside: w("التنبيهات والاعتمادات والتقارير الآلية.", "Reminders, approvals and automatic reports.", "یاد دہانیاں، منظوریاں اور خودکار رپورٹس۔"),
  },
  // ── data
  DOCS_TO_EXCEL_100: {
    purpose: w("كومة فواتير أو سندات مطبوعة تحتاج أرقامها في جدول.", "A stack of printed invoices or notes whose figures you need in a table.", "چھپی ہوئی انوائس یا رسیدوں کا ڈھیر جس کے اعداد آپ کو جدول میں چاہییں۔"),
    gets: [w("جدول واحد حتى 100 صف و12 عموداً، من حتى 12 صفحة PDF أو Word أو صور واضحة", "One table of up to 100 rows and 12 columns, from up to 12 pages of PDF, Word or clear photos", "ایک جدول، 100 قطاروں اور 12 کالموں تک، PDF، Word یا صاف تصاویر کے 12 صفحات تک"), w("كل مجموع مطابَق مع المطبوع في ورقته", "Every total matched to the one printed on its paper", "ہر مجموعہ کاغذ پر چھپے مجموعے سے ملایا ہوا"), w("ورقة أسئلة بما نقص أو لم يُقرأ أو تكرر", "A sheet of questions on what is missing, unreadable or repeated", "جو غائب، ناقابلِ مطالعہ یا دہرایا ہوا ہو، اس کے سوالوں کی شیٹ"), w("خطأ النقل منا نصلحه دون أن يُحسب من جولتي التعديل", "Our own copying mistakes corrected without counting as one of your two revisions", "ہماری نقل کی غلطی کی درستی، جو آپ کی دو ترامیم میں شمار نہیں ہوتی")],
    needs: [w("الأوراق كلها، بنص مطبوع وشكل واحد للجدول", "All the papers, printed, with one table layout", "تمام کاغذات، چھپے ہوئے، جدول کی ایک ہی شکل میں"), w("الأعمدة التي تريدها", "The columns you want", "مطلوبہ کالم")],
    outside: w("خط اليد، وأكثر من شكل للجدول، والترجمة، وتوحيد الأسماء، والتحليل، والتكرار كل شهر. نرد عليك بسعر لها قبل أن تلتزم بشيء.", "Handwriting, more than one table layout, translation, making names uniform, analysis, and monthly repeats. We answer with a price for those before you commit to anything.", "ہاتھ کی لکھائی، جدول کی ایک سے زیادہ شکلیں، ترجمہ، ناموں کی یکسانیت، تجزیہ اور ماہانہ تکرار۔ ان کی قیمت ہم کسی پابندی سے پہلے بتاتے ہیں۔"),
  },
  DOCS_TO_EXCEL: {
    purpose: w("تقارير أو فواتير أو محاضر تُكتب من جديد في Excel قبل أي تحليل.", "Reports, invoices or minutes typed again into Excel before any analysis.", "رپورٹس، انوائس یا کارروائیاں جو تجزیے سے پہلے Excel میں دوبارہ لکھی جاتی ہیں۔"),
    gets: [w("جدول واحد حتى 500 صف من ملفات Word أو PDF أو صور ممسوحة، بأعمدتك أنت", "One table of up to 500 rows from Word, PDF or scanned files, in your own columns", "Word، PDF یا اسکین فائلوں سے 500 قطاروں تک کا ایک جدول، آپ کے کالموں میں"), w("كل صف نراجعه مقابل مصدره", "Every row checked against its source", "ہر قطار ماخذ سے ملا کر جانچی ہوئی"), w("المكرر والناقص معلَّم في عمود ملاحظات", "Duplicates and gaps marked in a notes column", "دہرائی اور ادھوری قطاریں نوٹس کالم میں نشان زد")],
    needs: [w("الملفات أو عينة منها وعددها التقريبي", "The files, or a sample and roughly how many", "فائلیں، یا نمونہ اور اندازاً تعداد"), w("شكل الجدول الذي تريده", "The table layout you want", "مطلوبہ جدول کی شکل")],
    outside: w("ما زاد عن 500 صف، والاستخراج المتكرر كل شهر.", "Anything over 500 rows, and extraction repeated every month.", "500 سے زیادہ قطاریں، اور ہر ماہ دہرایا جانے والا کام۔"),
  },
  DATA_CLEANUP: {
    purpose: w("ملف عملاء أو أصناف فيه الاسم نفسه بخمس طرق، قبل نقله إلى نظام جديد.", "A customer or item file with the same name written five ways, before it moves to a new system.", "گاہکوں یا اشیاء کی فائل جس میں ایک نام پانچ طرح لکھا ہے، نئے سسٹم میں جانے سے پہلے۔"),
    gets: [w("المكرر مُزال، والأسماء والأرقام والتواريخ بصيغة واحدة", "Duplicates removed, and names, numbers and dates in one format", "دہرائی ختم، اور نام، نمبر اور تاریخیں ایک شکل میں"), w("ملف جاهز للاستيراد في نظامك أو CRM", "A file ready to import into your system or CRM", "آپ کے سسٹم یا CRM میں امپورٹ کے لیے تیار فائل"), w("قائمة بما تغيّر وما يحتاج قرارك", "A list of what changed and what needs your decision", "کیا بدلا اور کس پر آپ کا فیصلہ چاہیے، اس کی فہرست")],
    needs: [w("ملف البيانات", "The data file", "ڈیٹا فائل"), w("الصيغة التي يطلبها النظام الجديد إن وُجد", "The format the new system asks for, if there is one", "نئے سسٹم کی مطلوبہ شکل، اگر ہو")],
    outside: w("استيراد الملف داخل نظامك.", "Importing the file into your system.", "آپ کے سسٹم میں فائل امپورٹ کرنا۔"),
  },
  TECHNICAL_TRANSLATION: {
    purpose: w("مواصفات أو تقرير أو خطاب فني يجب أن يفهمه الطرف الآخر بلغته.", "Specifications, a report or a technical letter the other side must read in its own language.", "تفصیلات، رپورٹ یا تکنیکی خط جسے دوسرے فریق کو اپنی زبان میں سمجھنا ہے۔"),
    gets: [w("ترجمة حتى 10 صفحات بين العربية والإنجليزية", "Up to 10 pages translated between Arabic and English", "عربی اور انگریزی کے درمیان 10 صفحات تک ترجمہ"), w("مراجعة للمصطلحات الفنية", "A review of the technical terms", "تکنیکی اصطلاحات کا جائزہ")],
    needs: [w("المستند بصيغة Word أو PDF", "The document in Word or PDF", "Word یا PDF میں دستاویز"), w("مصطلحاتك المعتمدة إن وُجدت", "Your approved terms, if you have them", "آپ کی منظور شدہ اصطلاحات، اگر ہوں")],
    outside: w("ليست ترجمة معتمدة بختم مكتب ترجمة، ولا تصلح للمحاكم والجهات التي تطلبها.", "It is not a certified translation with an office's stamp, so it does not suit courts or bodies that ask for one.", "یہ کسی دفتر کی مہر والا مصدقہ ترجمہ نہیں، اس لیے عدالتوں یا ایسے اداروں کے لیے موزوں نہیں جو یہ مانگتے ہیں۔"),
  },
  // ── cost
  CLAIM_REVIEW: {
    purpose: w("مستخلص على مكتبك وتريد أن تعرف هل كمياته وأسعاره تطابق العقد.", "A payment claim is on your desk, and you want to know whether it matches the contract.", "ادائیگی کا بل آپ کی میز پر ہے، اور آپ جاننا چاہتے ہیں کہ وہ معاہدے سے ملتا ہے یا نہیں۔"),
    gets: [w("مطابقة الكميات والأسعار ونسب الإنجاز مع جدول الكميات", "Quantities, rates and progress checked against the bill of quantities", "مقداریں، نرخ اور پیش رفت مقداروں کے جدول سے ملائی ہوئی"), w("قائمة بكل فرق وقيمته بالريال", "A list of every difference and its value in riyals", "ہر فرق اور ریال میں اس کی قیمت کی فہرست")],
    needs: [w("المستخلص الحالي والسابق", "The current claim and the previous one", "موجودہ اور پچھلا بل"), w("جدول الكميات بأسعار العقد", "The bill of quantities with the contract rates", "معاہدے کے نرخوں والا مقداروں کا جدول"), w("ما يثبت الإنجاز، مثل طلبات الفحص المعتمدة", "Proof of progress, such as approved inspection requests", "پیش رفت کا ثبوت، جیسے منظور شدہ معائنہ درخواستیں")],
    outside: w("قياس الكميات في الموقع، والرأي القانوني في العقد.", "Measuring quantities on site, and legal opinion on the contract.", "سائٹ پر مقداروں کی پیمائش، اور معاہدے پر قانونی رائے۔"),
  },
  PROJECT_CASHFLOW: {
    purpose: w("المشروع رابح على الورق، وتريد أن تعرف في أي شهر يضيق النقد.", "The project is profitable on paper, and you want to know which month cash gets tight.", "پروجیکٹ کاغذ پر منافع میں ہے، اور آپ جاننا چاہتے ہیں کس مہینے نقد تنگ ہوگا۔"),
    gets: [w("توقع شهري للإيراد والصرف", "A monthly forecast of income and spend", "آمدنی اور خرچ کا ماہانہ اندازہ"), w("الفجوة التمويلية: كم ومتى", "The funding gap: how much and when", "مالی خلا: کتنا اور کب"), w("ملف Excel تغيّر فيه الافتراضات", "An Excel file where you change the assumptions", "Excel فائل جس میں آپ مفروضات بدل سکتے ہیں")],
    needs: [w("الجدول الزمني وقيم المستخلصات المتوقعة", "The schedule and the expected claim values", "شیڈول اور متوقع بلوں کی رقم"), w("شروط الدفع مع العميل والموردين", "The payment terms with the client and suppliers", "گاہک اور سپلائرز کے ساتھ ادائیگی کی شرائط")],
    outside: w("طلب التمويل من البنك.", "Applying to a bank for finance.", "بینک سے مالی معاونت کی درخواست۔"),
  },
  RISK_REGISTER: {
    purpose: w("المالك أو الاستشاري يطلب سجل مخاطر، أو تريد أن تسبق المفاجآت.", "The owner or consultant asks for a risk register, or you want to get ahead of surprises.", "مالک یا کنسلٹنٹ خطرات کا رجسٹر مانگتا ہے، یا آپ حیرتوں سے پہلے تیار رہنا چاہتے ہیں۔"),
    gets: [w("المخاطر محددة ومرتبة بحسب الاحتمال والأثر", "Risks identified and ranked by likelihood and impact", "خطرات کی نشاندہی اور امکان و اثر کے لحاظ سے ترتیب"), w("خطة استجابة ومسؤول لكل خطر", "A response and an owner for each risk", "ہر خطرے کے لیے جواب اور ذمہ دار")],
    needs: [w("نطاق المشروع ومدته وقيمته التقريبية", "The project's scope, duration and rough value", "پروجیکٹ کا دائرہ، مدت اور اندازاً مالیت"), w("ما يقلقك فيه اليوم", "What worries you about it today", "آج آپ کو اس میں کیا فکر ہے")],
    outside: w("متابعة المخاطر شهرياً بعد التسليم.", "Following the risks every month after delivery.", "حوالگی کے بعد ہر ماہ خطرات کی نگرانی۔"),
  },
  // ── real estate
  FEASIBILITY_STUDY: {
    purpose: w("مشروع سكني واحد: فلل أو شقق أو تاون هاوس، قبل أن تلتزم بثمن الأرض.", "One residential project: villas, apartments or townhouses, before you commit to the land price.", "ایک رہائشی پروجیکٹ: ولاز، اپارٹمنٹس یا ٹاؤن ہاؤس، زمین کی قیمت طے کرنے سے پہلے۔"),
    gets: [w("تقرير من 6 إلى 8 صفحات بالعربية أو الإنجليزية", "A 6 to 8 page report in Arabic or English", "عربی یا انگریزی میں 6 سے 8 صفحات کی رپورٹ"), w("تدفق نقدي شهري والعائد (IRR) وصافي القيمة (NPV) وفترة الاسترداد", "Monthly cash flow, return (IRR), net present value (NPV) and payback", "ماہانہ نقد بہاؤ، منافع کی شرح (IRR)، خالص قدر (NPV) اور واپسی کی مدت"), w("سعر التعادل وأقصى ثمن للأرض، وحالة ضغط: سعر أقل وتكلفة أعلى وبيع أبطأ", "The break-even price and the most to pay for the land, with a stress case: lower price, higher cost, slower sales", "بریک ایون قیمت اور زمین کی زیادہ سے زیادہ قیمت، اور دباؤ کی صورت: کم قیمت، زیادہ لاگت، سست فروخت"), w("ملف Excel بالافتراضات وجلسة شرح 30 دقيقة", "An Excel file of the assumptions and a 30-minute walkthrough", "مفروضات کی Excel فائل اور 30 منٹ کی وضاحت")],
    needs: [w("موقع الأرض ومساحتها وسعرها المعروض", "The plot's location, area and asking price", "زمین کا مقام، رقبہ اور مانگی گئی قیمت"), w("المنتج والمساحات المقترحة", "The product and areas you propose", "مجوزہ پروڈکٹ اور رقبے"), w("أسعار البيع المتوقعة وتكلفة البناء إن وُجدت، وطريقة التمويل", "Expected sale prices and build cost if known, and how you will finance it", "متوقع فروخت کی قیمت اور تعمیر کی لاگت اگر معلوم ہو، اور مالی انتظام")],
    outside: w("دراسة مبدئية لقرارك الداخلي، وليست تقييماً عقارياً معتمداً ولا دراسة سوق ميدانية.", "A preliminary study for your own decision, not a certified property valuation or a field market study.", "آپ کے اندرونی فیصلے کے لیے ابتدائی مطالعہ، مصدقہ جائیداد کی قیمت یا فیلڈ مارکیٹ اسٹڈی نہیں۔"),
  },
};

/** The AI services' own words. A service that opens by flatOpen.ts holds both: its scope, shown once it is open, and what it waits for, shown until then. An open one says what it is and leads to the priced services that do it, or has a scope and a price of its own (FLAT_SERVICES); a quoted one has a scope but no price; one that is not
 *  open yet says what it waits for, and nothing of it is promised. */
export type AiPage = { purpose: ServiceWords; gets?: readonly ServiceWords[]; needs?: readonly ServiceWords[]; outside?: ServiceWords; waits?: ServiceWords; /** What decides the price of a service on quote. */ decides?: ServiceWords };
export const AI_PAGES: Record<string, AiPage> = {
  AI_EMPLOYEE: { purpose: w("برنامج يعمل في موعده بالقاعدة نفسها كل مرة: يجمع، ويذكّر، ويكتب التقرير. تختار مهمة واحدة تتكرر عندك، ونبنيها على حسابك أنت.", "A program that runs on time by the same rule every time: it collects, reminds and writes the report. You pick one job that keeps repeating, and we build it in your own account.", "ایسا پروگرام جو ہر بار اسی اصول سے وقت پر چلتا ہے: جمع کرتا، یاد دلاتا اور رپورٹ لکھتا ہے۔ آپ ایک دہرایا جانے والا کام چنتے ہیں، ہم اسے آپ کے اکاؤنٹ میں بناتے ہیں۔") },
  AI_DOCUMENTS: { purpose: w("مستنداتك تصير جدولاً نظيفاً، وجدولك يصير لوحة تقرؤها في دقيقة. الذكاء يستخرج، ونراجع كل ملف قبل أن يصلك.", "Your documents become a clean table, and your table becomes a dashboard you read in a minute. AI extracts, and we check every file before it reaches you.", "آپ کی دستاویزات صاف جدول بنتی ہیں، اور جدول ایسا ڈیش بورڈ جو ایک منٹ میں پڑھا جائے۔ AI نکالتا ہے، اور ہم ہر فائل آپ تک پہنچنے سے پہلے جانچتے ہیں۔") },
  AI_APPS: {
    decides: w("يحدده عدد الشاشات، وما ترتبط به من جداول وأنظمة.", "The number of screens, and the sheets and systems it connects to, decide it.", "اسکرینوں کی تعداد، اور جن شیٹس اور سسٹمز سے جڑے، قیمت طے کرتے ہیں۔"),
    purpose: w("أداة تحل مشكلة واحدة في عملك، مثل حاسبة عروض أو نموذج طلب ذكي، أو موقع يشرح ما تبيعه ويستقبل الطلبات.", "A tool that solves one problem in your business, such as a quote calculator or a smart request form, or a website that explains what you sell and takes requests.", "ایسا ٹول جو کاروبار کا ایک مسئلہ حل کرے، جیسے قیمت کا کیلکولیٹر یا سمارٹ فارم، یا ویب سائٹ جو آپ کی چیز سمجھائے اور درخواستیں لے۔"),
    gets: [w("رابط يعمل على الجوال والكمبيوتر", "A link that works on phone and computer", "ایسا لنک جو موبائل اور کمپیوٹر پر چلے"), w("ملفات العمل كاملة", "All the files of the work", "کام کی تمام فائلیں"), w("كلفة التشغيل الشهرية مكتوبة قبل أن توافق", "The monthly running cost, in writing before you agree", "ماہانہ چلانے کی لاگت، منظوری سے پہلے تحریری")],
    needs: [w("المشكلة بكلامك، ومن سيستعمل الأداة", "The problem in your own words, and who will use it", "مسئلہ آپ کے الفاظ میں، اور کون استعمال کرے گا"), w("مثال لما يُدخله المستخدم وما ينتظره", "An example of what a user enters and expects back", "مثال کہ صارف کیا لکھے گا اور کیا توقع رکھے گا")],
    outside: w("رسوم الاستضافة والنطاق واشتراكات الذكاء، وتطبيقات متجري Apple وGoogle.", "Hosting, domain and AI subscription fees, and apps for the Apple and Google stores.", "ہوسٹنگ، ڈومین اور AI سبسکرپشن کی فیس، اور Apple و Google اسٹور کی ایپس۔"),
  },
  AI_APP_REPAIR: {
    decides: w("يحدده عدد الشاشات والأعطال، وحجم البيانات التي ننقلها.", "The number of screens and faults, and how much data we move, decide it.", "اسکرینوں اور خرابیوں کی تعداد، اور منتقل ہونے والا ڈیٹا قیمت طے کرتے ہیں۔"),
    purpose: w("بنيت تطبيقاً بالذكاء الاصطناعي، ويعمل عندك أنت، لكن عملاءك لا يستطيعون استعماله بعد. تطبيق ويب واحد حتى 5 شاشات، وعطل رئيسي واحد مع ما يمنع نشره بأمان.", "You built an app with AI and it works for you, but your customers cannot use it yet. One web app of up to 5 screens, and one main fault together with whatever keeps it from being published safely.", "آپ نے AI سے ایپ بنائی، وہ آپ کے پاس چلتی ہے، مگر آپ کے گاہک ابھی استعمال نہیں کر سکتے۔ 5 اسکرینوں تک ایک ویب ایپ، اور ایک بڑی خرابی، ساتھ ہی وہ سب جو محفوظ اشاعت روکتا ہو۔"),
    gets: [w("الأعطال التي وجدناها مصلحة ومجرَّبة على النسخة المنشورة", "The faults we found, fixed and tried on the published version", "ملنے والی خرابیاں ٹھیک، اور شائع شدہ نسخے پر آزمائی ہوئی"), w("رابط منشور يعمل على استضافتك", "A published link that works, on your own hosting", "آپ کی اپنی ہوسٹنگ پر چلتا ہوا شائع شدہ لنک"), w("بياناتك القديمة منقولة ومطابقة للأصل، حتى نسختين من التطبيق نفسه", "Your existing data moved and matched to the original, up to two copies of the same app", "آپ کا پرانا ڈیٹا منتقل اور اصل سے ملایا ہوا، ایک ہی ایپ کی دو نقلوں تک"), w("صفحة واحدة تشرح ما تغيّر", "One page that explains what changed", "ایک صفحہ جو بتائے کیا بدلا")],
    needs: [w("رابط المشروع أو ملفاته", "The project's link or files", "پروجیکٹ کا لنک یا فائلیں"), w("أهم 3 خطوات يجب أن تنجح لعميلك", "The 3 steps that must work for your customer", "وہ 3 مراحل جو گاہک کے لیے لازماً چلیں"), w("حساب استضافة باسمك تدعونا إليه، بلا كلمة سر", "A hosting account in your name that you invite us to, with no password shared", "آپ کے نام ہوسٹنگ اکاؤنٹ جس میں ہمیں دعوت دیں، پاس ورڈ کے بغیر")],
    outside: w("المزايا الجديدة، والتصميم الجديد، وربط الدفع، وتطبيقات متجري Apple وGoogle، والأنظمة الصحية والبنكية، ونقل بيانات من نظام آخر، ورسوم الاستضافة.", "New features, a new design, payment links, apps for the Apple and Google stores, health and banking systems, data from another system, and hosting fees.", "نئی خصوصیات، نیا ڈیزائن، ادائیگی کا ربط، Apple و Google اسٹور کی ایپس، صحت اور بینکنگ کے نظام، دوسرے نظام کا ڈیٹا، اور ہوسٹنگ فیس۔"),
  },
  AI_SITE_TEST: {
    decides: w("يحدده عدد الصفحات واللغات، وهل يلزم حساب للدخول.", "The number of pages and languages, and whether signing in is needed, decide it.", "صفحوں اور زبانوں کی تعداد، اور لاگ اِن کی ضرورت، قیمت طے کرتے ہیں۔"),
    purpose: w("نمشي في موقعك أو تطبيقك كما يمشي المشتري، على مقاس شاشة الجوال وعلى الكمبيوتر، قبل أن يصطدم عميلك بالعطل. حتى 15 صفحة بلغة واحدة، ومنها طريق الشراء كاملاً.", "We walk through your website or app the way a buyer does, at phone size and on a computer, before your customer meets the fault. Up to 15 pages in one language, the whole way to buying included.", "ہم آپ کی ویب سائٹ یا ایپ میں خریدار کی طرح چلتے ہیں، موبائل اسکرین کے سائز پر اور کمپیوٹر پر، اس سے پہلے کہ گاہک کو خرابی ملے۔ ایک زبان میں 15 صفحے تک، خریداری کا پورا راستہ شامل۔"),
    gets: [w("قائمة أعطال بصورها، يبدأ أولها بما يمنع البيع", "A list of faults with pictures, starting with what blocks a sale", "تصاویر کے ساتھ خرابیوں کی فہرست، پہلے وہ جو فروخت روکتی ہیں"), w("خطوات إعادة كل عطل، ليصلحه مطوّرك مباشرة", "The steps that repeat each fault, so your developer can fix it at once", "ہر خرابی دہرانے کے مراحل، تاکہ آپ کا ڈیولپر فوراً ٹھیک کرے"), w("جدول بما تتعارض فيه صفحاتك", "A table of where your pages disagree", "جدول کہ آپ کے صفحے کہاں ٹکراتے ہیں")],
    needs: [w("الرابط، وحساب تجربة إن كان الدخول مطلوباً", "The link, and a test account if signing in is needed", "لنک، اور اگر لاگ اِن ضروری ہو تو آزمائشی اکاؤنٹ"), w("موافقتك المكتوبة، وأن الموقع لك", "Your written permission, and that the site is yours", "آپ کی تحریری اجازت، اور یہ کہ سائٹ آپ کی ہے"), w("أهم ما يجب أن ينجح فيه الزائر", "What a visitor must be able to do", "وہ کام جو وزیٹر لازماً کر سکے")],
    outside: w("إصلاح الأعطال، ونسعّره لك وحده، واختبار الاختراق والضغط، والدفع بمال حقيقي، والرأي القانوني.", "Fixing the faults, which we price separately, penetration and load testing, paying with real money, and legal opinion.", "خرابیوں کی مرمت، جس کی قیمت الگ ہے، پینیٹریشن اور لوڈ ٹیسٹنگ، اصل رقم سے ادائیگی، اور قانونی رائے۔"),
  },
  BRANCH_CLOSING: {
    purpose: w("ملفات فروعك كل ليلة، بأشكالها المختلفة، تصير تقريراً واحداً يذكر مصدر كل رقم، ويوقف الملف الذي لا يطابق.", "Your branches' files each night, in their different layouts, become one report that names the source of every figure and holds back the file that does not match.", "ہر رات شاخوں کی مختلف شکل کی فائلیں ایک رپورٹ بنتی ہیں جو ہر عدد کا ماخذ بتائے اور نہ ملنے والی فائل روک لے۔"),
    waits: w("اجتازت فحص الأرقام على ملفات مختلقة، وبقيت تجربتها على أجهزة ويندوز.", "It passed our figures check on made-up files. Its trial on Windows computers is left.", "فرضی فائلوں پر اعداد کی جانچ پاس کر چکی، ونڈوز کمپیوٹر پر آزمائش باقی ہے۔"),
  },
  AI_ADS: {
    purpose: w("تصوّر منتجك بجوالك وتكتب سعره وطريقة طلبه، فتستلم فيديو من 13 إلى 15 ثانية جاهزاً للنشر.", "Photograph your product on your phone and write its price and how to order, and you receive a video of 13 to 15 seconds, ready to post.", "موبائل سے پروڈکٹ کی تصویر لیں، قیمت اور آرڈر کا طریقہ لکھیں، اور 13 سے 15 سیکنڈ کی ویڈیو لیں جو پوسٹ کے لیے تیار ہو۔"),
    gets: [w("ثلاث نسخ من كل فيديو: لـTikTok وReels وShorts، ولمنشور Instagram، ونسخة خفيفة لحالة واتساب", "Three versions of each video: for TikTok, Reels and Shorts, for an Instagram post, and a light one for WhatsApp status", "ہر ویڈیو کے تین نسخے: TikTok، Reels اور Shorts کے لیے، Instagram پوسٹ کے لیے، اور واٹس ایپ اسٹیٹس کے لیے ہلکا نسخہ"), w("نص جاهز للمنشور، وفيه سطر الموسيقى المرخّصة", "A ready caption, with the credit line of the licensed music in it", "پوسٹ کا تیار متن، جس میں لائسنس یافتہ موسیقی کی سطر شامل ہے"), w("جولة تعديل واحدة للفيديو الواحد، وجولتان للثلاثة معاً، خلال 7 أيام من التسليم", "One revision round for one video, and two for the three together, within 7 days of delivery", "ایک ویڈیو پر ایک بار ترمیم، اور تینوں پر ملا کر دو بار، حوالگی کے 7 دن کے اندر")],
    needs: [w("من صورة إلى 5 صور لمنتجك، وصورة الجوال تكفي. ولصاحب الخدمة صورة قبل وصورة بعد من شغله، أو مقطع قصير بالجوال", "1 to 5 photos of your product; a phone photo is enough. For a service, a before and an after photo of your own work, or a short phone clip", "پروڈکٹ کی 1 سے 5 تصاویر، موبائل کی تصویر کافی ہے۔ سروس کے لیے اپنے کام کی پہلے اور بعد کی تصویر، یا موبائل کا مختصر کلپ"), w("ما تبيعه في سطر، وسعره، وأين يطلب الزبون. وإن كان عرضاً: تاريخ نهايته والسعر الذي كنت تبيع به فعلاً", "What you sell in one line, its price, and where to order. For an offer: its end date and the price you really sold at before", "آپ کیا بیچتے ہیں ایک سطر میں، قیمت، اور آرڈر کہاں دیں۔ آفر ہو تو آخری تاریخ اور وہ قیمت جس پر آپ واقعی بیچتے تھے"), w("اسم متجرك كما يُكتب، وشعارك إن وُجد، وأين ستنشر الفيديو", "Your store's name as it is written, your logo if you have one, and where you will post the video", "اسٹور کا نام جیسے لکھا جاتا ہے، لوگو اگر ہو، اور ویڈیو کہاں پوسٹ کریں گے"), w("للثلاثة: متجر واحد وموادها كلها دفعة واحدة. ثلاثة منتجات، أو منتج واحد بثلاث بدايات مختلفة", "For the three: one store, and everything for all three at once. Three products, or one product with three different openings", "تین کے لیے: ایک ہی اسٹور، اور تینوں کا مواد ایک ساتھ۔ تین پروڈکٹس، یا ایک پروڈکٹ تین مختلف آغاز کے ساتھ")],
    outside: w("التصوير عندك، والتعليق الصوتي والممثلون، والنشر من حسابك، وميزانية الإعلان الممول. ولا نعد بمشاهدات ولا مبيعات.", "Filming at your place, a voice-over or actors, posting from your account, and paid ad budget. We promise no views and no sales.", "آپ کے ہاں فلم بندی، آواز یا اداکار، آپ کے اکاؤنٹ سے پوسٹ کرنا، اور اشتہار کا بجٹ۔ ہم ویوز یا فروخت کا وعدہ نہیں کرتے۔"),
    waits: w("لا نفتحها حتى يتفوق إعلاننا في المقارنة على ما تصنعه الأدوات العامة.", "We open it only when our ad beats what the general tools make, side by side.", "ہم اسے تب کھولیں گے جب ہمارا اشتہار مقابلے میں عام ٹولز سے بہتر ہو۔"),
  },
  COMPANY_PROFILES: {
    purpose: w("ملف ترسله لعملائك فيفهمون من أنتم وماذا تقدمون، حتى 15 شريحة بالعربية. نراجع أرقامك مع بعضها قبل التصميم، ونسألك عمّا لا يتفق منها.", "A profile you send to clients so they know who you are and what you offer, up to 15 slides in Arabic. We check your figures against each other before the design, and ask you about any that do not agree.", "وہ پروفائل جو آپ گاہکوں کو بھیجیں تاکہ وہ جانیں آپ کون ہیں اور کیا دیتے ہیں، عربی میں 15 سلائیڈز تک۔ ڈیزائن سے پہلے ہم آپ کے اعداد آپس میں ملاتے ہیں، اور جو نہ ملیں ان کے بارے میں آپ سے پوچھتے ہیں۔"),
    gets: [w("ملف PowerPoint تعدّل نصوصه وأرقامه بنفسك", "A PowerPoint file whose text and figures you can edit yourself", "PowerPoint فائل جس کا متن اور اعداد آپ خود بدل سکیں"), w("ملف PDF ترسله لعملائك وتطبعه", "A PDF to send to clients and to print", "PDF فائل، گاہکوں کو بھیجنے اور پرنٹ کرنے کے لیے"), w("أسئلة مكتوبة قبل التصميم، إن وجدنا أرقاماً أو مواعيد لا تتفق", "Written questions before the design, if we find figures or dates that do not agree", "ڈیزائن سے پہلے تحریری سوالات، اگر اعداد یا تاریخیں آپس میں نہ ملیں"), w("جولتا تعديل", "Two revision rounds", "دو بار ترمیم")],
    needs: [w("كلام عن شركتك بالعربية: ملف Word أو PDF، أو ملاحظات، أو رسالة واتساب", "Words about your company in Arabic: a Word or PDF file, notes, or a WhatsApp message", "کمپنی کے بارے میں عربی میں مواد: Word یا PDF فائل، نوٹس، یا واٹس ایپ پیغام"), w("خدماتك وأرقامك كما هي عندك، وماذا تريد أن يفعل القارئ في آخر صفحة", "Your services and figures as you have them, and what the reader should do on the last page", "آپ کی خدمات اور اعداد جیسے آپ کے پاس ہیں، اور آخری صفحے پر پڑھنے والا کیا کرے"), w("شعارك وصور أعمالك إن وُجدت. وإن لم ترسل صوراً نضع صوراً توضيحية مرخّصة، ونكتب ذلك عليها", "Your logo and photos of your work, if you have them. If you send no photos we use licensed illustrations, and say so on them", "آپ کا لوگو اور کام کی تصاویر، اگر ہوں۔ تصاویر نہ ہوں تو ہم لائسنس یافتہ نمائشی تصاویر لگاتے ہیں، اور ان پر یہ لکھ دیتے ہیں")],
    outside: w("تصميم شعار أو هوية، والتصوير، والترجمة، والطباعة، وعروض المستثمرين والدورات. ولا نعد بعميل.", "Designing a logo or brand identity, photography, translation, printing, and decks for investors or courses. We promise no client.", "لوگو یا برانڈ شناخت کا ڈیزائن، فوٹوگرافی، ترجمہ، پرنٹنگ، اور سرمایہ کاروں یا کورس کی پریزنٹیشن۔ ہم گاہک ملنے کا وعدہ نہیں کرتے۔"),
    waits: w("لا نفتحها حتى يتفوق ملفنا في المقارنة على ما تصنعه الأدوات العامة.", "We open it only when our profile beats what the general tools make, side by side.", "ہم اسے تب کھولیں گے جب ہمارا پروفائل مقابلے میں عام ٹولز سے بہتر ہو۔"),
  },
  PRESENTATIONS: {
    purpose: w("ملفك أو ملاحظاتك تصير عرض PowerPoint مرتباً تعدّله بنفسك. لصاحب عمل عنده اجتماع، ولمدرب يجهّز دورة، ولمعلم يجهّز درساً.", "Your file or notes become an ordered PowerPoint deck you can edit yourself. For a business owner with a meeting, a trainer preparing a course, or a teacher preparing a lesson.", "آپ کی فائل یا نوٹس ایک مرتب PowerPoint پریزنٹیشن بنتے ہیں جسے آپ خود بدل سکیں۔ میٹنگ والے کاروباری کے لیے، کورس تیار کرنے والے ٹرینر کے لیے، یا سبق تیار کرنے والے استاد کے لیے۔"),
    waits: w("لا نفتحها حتى يتفوق عرضنا في المقارنة على ما تصنعه الأدوات العامة، ثم نكتب سعرها.", "We open it only when our deck beats what the general tools make, side by side, and then we write its price.", "ہم اسے تب کھولیں گے جب ہماری پریزنٹیشن مقابلے میں عام ٹولز سے بہتر ہو، پھر قیمت لکھیں گے۔"),
  },
  PRODUCT_PICTURES: {
    purpose: w("صور منتجك التي التقطتها بجوالك تصير صوراً تصلح لمتجرك وإعلانك، ويبقى المنتج نفسه كما هو.", "Photos of your product taken on your phone become pictures fit for your store and your ads, with the product itself unchanged.", "موبائل سے لی گئی پروڈکٹ کی تصاویر اسٹور اور اشتہار کے لائق بنتی ہیں، اور پروڈکٹ ویسی ہی رہتی ہے۔"),
    waits: w("لا نفتحها حتى نتأكد في المقارنة أن الصورة لا تغيّر المنتج، ثم نكتب سعرها.", "We open it only once our comparison shows that the picture does not change the product, and then we write its price.", "ہم اسے تب کھولیں گے جب موازنے سے ثابت ہو کہ تصویر پروڈکٹ کو نہیں بدلتی، پھر قیمت لکھیں گے۔"),
  },
  CV_WRITING: {
    purpose: w("نسألك حتى 10 أسئلة عن عملك، ثم نكتب خبرتك بإجاباتك أنت. لمن يبحث عن عمل، وللمعلم الذي يقدّم على مدرسة.", "We ask you up to 10 questions about your work, then write your experience from your own answers. For job seekers, and for teachers applying to a school.", "ہم آپ کے کام کے بارے میں 10 تک سوالات پوچھتے ہیں، پھر آپ کا تجربہ آپ ہی کے جوابات سے لکھتے ہیں۔ ملازمت ڈھونڈنے والوں کے لیے، اور اسکول میں درخواست دینے والے اساتذہ کے لیے۔"),
    gets: [w("ملف Word تعدّله بنفسك، ونسخة PDF", "A Word file you can edit yourself, and a PDF copy", "Word فائل جسے آپ خود بدل سکیں، اور PDF نقل"), w("قائمة بما يطلبه إعلان الوظيفة ولا تثبته سيرتك، إن أرسلت الإعلان", "A list of what the job advert asks for and your CV does not show, if you send the advert", "فہرست کہ اشتہار کیا مانگتا ہے جو آپ کی سی وی میں نہیں، اگر آپ اشتہار بھیجیں"), w("جولتا تعديل", "Two revision rounds", "دو بار ترمیم")],
    needs: [w("سيرتك الحالية، أو نقاط عن خبرتك", "Your current CV, or notes about your experience", "آپ کی موجودہ سی وی، یا تجربے کے نکات"), w("إعلان الوظيفة إن كان معك، أو اسم الوظيفة التي تريدها", "The job advert if you have it, or the job you want", "ملازمت کا اشتہار اگر ہو، یا مطلوبہ ملازمت کا نام"), w("إجاباتك على أسئلتنا", "Your answers to our questions", "ہمارے سوالات پر آپ کے جوابات")],
    outside: w("التقديم على الوظائف نيابة عنك، ورسالة التغطية، وحسابك على مواقع التوظيف. ولا نعد بوظيفة.", "Applying for jobs on your behalf, a cover letter, and your account on job sites. We promise no job.", "آپ کی طرف سے درخواست دینا، کور لیٹر، اور ملازمت کی ویب سائٹس پر آپ کا اکاؤنٹ۔ ہم ملازمت کا وعدہ نہیں کرتے۔"),
    waits: w("لا نفتحها حتى تتفوق في المقارنة على ما تصنعه الأدوات العامة، ثم نكتب سعرها.", "We open it only when it beats what the general tools make, side by side, and then we write its price.", "ہم اسے تب کھولیں گے جب یہ مقابلے میں عام ٹولز سے بہتر ہو، پھر قیمت لکھیں گے۔"),
  },
  AI_SUPPORT: {
    purpose: w("مساعد يجيب عملاءك من سياساتك وأسئلتك الشائعة وحدها، ويحوّل ما لا يعرفه إلى موظف.", "An assistant that answers your customers from your own policies and common questions only, and passes on to a person what it does not know.", "ایسا اسسٹنٹ جو گاہکوں کو صرف آپ کی پالیسیوں اور عام سوالات سے جواب دے، اور جو نہ جانتا ہو ملازم کو بھیج دے۔"),
    waits: w("نفتحها بعد أن تجتاز اختباراً بمئة سؤال بالعربية.", "We open it after it passes a test of one hundred questions in Arabic.", "ہم اسے عربی کے سو سوالات کا امتحان پاس کرنے کے بعد کھولیں گے۔"),
  },
  AI_VISIBILITY: {
    purpose: w("نسأل مساعدات الذكاء ما يسأله عملاؤك ونسجل هل تُذكر، ثم نرتب صفحاتك لتكون أوضح لها. لا نعد بترتيب ولا بظهور.", "We ask the AI assistants what your customers ask and record whether you are mentioned, then arrange your pages to be clearer to them. We promise no rank and no mention.", "ہم AI اسسٹنٹس سے وہ پوچھتے ہیں جو آپ کے گاہک پوچھتے ہیں اور لکھتے ہیں کہ آپ کا ذکر ہوا یا نہیں، پھر آپ کے صفحات ان کے لیے واضح کرتے ہیں۔ درجے یا ذکر کا وعدہ نہیں۔"),
    waits: w("نفتحها بعد تجربتها على متجرنا 30 يوماً، بقياس قبلها وبعدها.", "We open it after a 30-day trial on our own store, measured before and after.", "ہم اسے اپنے اسٹور پر 30 دن کی آزمائش کے بعد کھولیں گے، پہلے اور بعد کی پیمائش کے ساتھ۔"),
  },
};
