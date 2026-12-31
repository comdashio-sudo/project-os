(function () {
'use strict';
var E = window.ShopStockEngine, $ = DK.$, $$ = DK.$$;
var TRIAL_OWN = 30, TRIAL_MAX = 45;
var P = { slug: 'shop-stock', name: { ar: 'مخزون ومبيعات وأرباح المحل', en: 'Shop Stock & Profit', ur: 'دکان کا اسٹاک، فروخت اور منافع' }, tagline: { ar: 'حلول DASHIO الجاهزة', en: 'DASHIO ready solutions', ur: 'DASHIO کے تیار حل' }, status: 'trial',
  full: { ar: ['تصدير Excel: قائمة الطلب، قائمة الراكد، والجدول الكامل بكل الحسابات', 'عدد أصناف غير محدود من ملفك (التجربة: أول 30 صنفاً)', 'حفظ نسخ مسماة من جردك والرجوع إليها', 'طباعة خطة الأسبوع'],
    en: ['Excel export: order list, dead-stock list and the full sheet with every figure', 'Unlimited items from your file (trial: first 30)', 'Save named versions of your stock count and return to them', 'Print the weekly plan'],
    ur: ['Excel ایکسپورٹ: آرڈر کی فہرست، بے حرکت اسٹاک کی فہرست اور ہر حساب والی مکمل شیٹ', 'آپ کی فائل سے لامحدود آئٹمز (ٹرائل: پہلے 30)', 'اپنے اسٹاک کے نام والے ورژن محفوظ کریں اور ان پر واپس جائیں', 'ہفتہ وار پلان پرنٹ کریں'] } };
var D = {
  ar: {
    h1: 'كم صنف راكد عندك <span class="hl">من 3 شهور؟</span>', lead: 'ارفع ملف الجرد من نظام الكاشير أو Excel، وفي ثوانٍ تعرف أين ينام مالك على الرفوف، ماذا تطلب هذا الأسبوع وبأي كمية، وأي صنف تخفّضه لتسترد نقدك.',
    c1: 'يفهم ملفك بعناوين عربية أو إنجليزية', c2: 'نقطة إعادة طلب لكل صنف', c3: 'تحليل ABC للربح', c4: 'الحساب في متصفحك فقط',
    pulseH: 'مال محبوس في مخزون بطيء', duo1: 'اطلب هذا الأسبوع', duo2: 'تخفيضات الراكد تسترد', goPlan: 'خطة هذا الأسبوع', goUpload: 'جرّب على ملفك',
    pulseSub: function (d, e) { return d + ' في أصناف راكدة، و' + e + ' كميات تزيد عن حاجة 3 شهور'; },
    setH: 'إعداداتك', deadLbl: 'متى يُعتبر الصنف راكداً؟ (بلا بيع منذ)', safety: 'مخزون الأمان', cycle: 'تطلب من المورد كل', budget: 'ميزانية الشراء هذا الأسبوع', budgetPh: 'بلا حد', minMargin: 'أقل هامش مقبول', days: 'يوم', sar: 'ر.س',
    setNote: 'نقطة إعادة الطلب = البيع اليومي × مدة التوريد + مخزون الأمان. الكمية المقترحة تكفيك حتى الطلبية التالية. البيع اليومي يعطي آخر 30 يوماً وزناً أكبر من آخر 90.',
    seg: function (n) { return n + ' يوماً'; },
    planH: 'خطة هذا الأسبوع', asOf: function (d) { return 'محسوبة بتاريخ ' + d; },
    tabReorder: function (n) { return 'اطلب الآن (' + n + ')'; }, tabClear: function (n) { return 'صرّف الراكد (' + n + ')'; }, tabPrice: function (n) { return 'صحّح السعر (' + n + ')'; },
    thItem: 'الصنف', thHave: 'المتوفر', thCover: 'يكفي', thOrder: 'اطلب', thCost: 'التكلفة', thFund: 'ضمن الميزانية', thDays: 'بلا بيع', thQty: 'الكمية', thTied: 'المال المحبوس', thCut: 'الخصم', thNew: 'السعر الجديد', thBack: 'يسترد', thPrice: 'سعر البيع', thMargin: 'الهامش', thFix: 'السعر المقترح', thGain: 'ربح إضافي / 3 شهور',
    totalRow: 'المجموع',
    copyPlan: 'انسخ الخطة', export: 'صدّر Excel', print: 'اطبع', exportName: 'خطة-المخزون',
    catH: 'أين يربح مالك؟', catSub: 'ربح السنة المتوقع لكل ريال من المخزون في كل قسم (يُسمّى GMROI). الأعلى يستحق مالاً أكثر.', perRiyal: function (v) { return v + ' ر.س لكل ريال'; },
    abcH: 'تحليل ABC: من يصنع ربحك؟', abcG: 'الفئة', abcLine: function (n, s) { return n + ' · ' + s + ' من الربح'; },
    abcAd: 'لا تتركها تنفد أبداً', abcBd: 'راجعها كل أسبوعين', abcCd: 'اطلب بحذر وصفِّ الراكد منها',
    upH: 'جرّب على ملف محلك', upSub: 'ملف الجرد كما يخرج من نظام الكاشير أو Excel. أتعرّف على الأعمدة تلقائياً حتى لو كانت العناوين مختلفة، ثم تراجعها أنت قبل التحليل.',
    drop: 'اسحب ملفك هنا أو اضغط للاختيار', dropSub: 'Excel أو CSV · يُقرأ في متصفحك ولا يُرفع لأي مكان · التجربة حتى 30 صنفاً',
    mapH: 'هكذا فهمت أعمدة ملفك', mapInfo: function (n, o) { return 'قرأت ' + n + ' صنفاً من ورقة «' + o.s + '» في ' + o.f + '. راجع الربط وعدّل أي عمود قبل التحليل.'; },
    none: '— غير موجود في الملف —', confHi: 'تلقائي', confLo: 'راجعه', confNo: 'لم أجده', confMan: 'يدوي', ex: 'مثال: ',
    mapApply: 'حلّل ملفي', mapCancel: 'إلغاء', needCols: 'أحتاج على الأقل: اسم الصنف، الكمية المتوفرة، والتكلفة أو سعر البيع.',
    mapMissSales: 'ملفك بلا أعمدة مبيعات، فسأحسب قيمة المخزون والهوامش فقط بدون إعادة الطلب.',
    loaded: function (n) { return 'حُلِّل ملفك: ' + n + ' صنفاً'; }, srcPill: function (f) { return 'ملفك: ' + f; },
    f_sku: 'الكود', f_name: 'اسم الصنف', f_cat: 'القسم', f_cost: 'التكلفة (سعر الشراء)', f_price: 'سعر البيع', f_qty: 'الكمية المتوفرة', f_sold30: 'مبيعات آخر 30 يوماً', f_sold90: 'مبيعات آخر 90 يوماً', f_lastSale: 'تاريخ آخر بيع', f_lead: 'مدة التوريد (أيام)',
    itemsH: 'أصنافك', itemsCount: function (a, b) { return a === b ? b + ' صنفاً' : 'يظهر ' + a + ' من ' + b; },
    search: 'ابحث', searchPh: 'اسم الصنف أو الكود', catF: 'القسم', stF: 'الحالة', sortF: 'الترتيب', all: 'الكل',
    sortPrio: 'الأولوية', sortName: 'الاسم', sortValue: 'قيمة المخزون', sortProfit: 'ربح 90 يوماً', sortDays: 'أيام بلا بيع',
    addRow: 'أضف صنفاً', resetSample: 'ارجع للبيانات التجريبية', save: 'احفظ نسخة', newItem: 'صنف جديد',
    itemsNote: 'عدّل أي خانة وستتغير القراءة فوراً. تُحفظ مسودتك في هذا المتصفح فقط.',
    th_sku: 'الكود', th_name: 'الصنف', th_cat: 'القسم', th_cost: 'التكلفة', th_price: 'سعر البيع', th_qty: 'المتوفر', th_sold30: 'مبيع 30 يوم', th_sold90: 'مبيع 90 يوم', th_lastSale: 'آخر بيع', th_lead: 'التوريد (يوم)', th_cover: 'يكفي', th_status: 'الحالة والتغطية', lasts: function (c) { return 'يكفي: ' + c; }, th_abc: 'ABC', th_del: 'حذف',
    del: function (n) { return 'احذف ' + n; }, removed: 'حُذف الصنف',
    st_out: 'نفد', st_risk: 'سينفد قبل التوريد', st_reorder: 'اطلب الآن', st_slow: 'بطيء / فائض', st_dead: 'راكد',
    dayU: function (n) { return n + ' يوم'; }, overYear: 'أكثر من سنة', never: '—', under1: 'أقل من يوم',
    k_cost: 'المخزون بالتكلفة', k_retail: 'المخزون بسعر البيع', k_retailS: function (p) { return 'ربح محتمل ' + p; }, k_margin: 'الهامش الإجمالي', k_marginP: function (p) { return 'ربح آخر 90 يوماً ' + p; }, moreH: 'المزيد: ملاحظات أخرى وربح كل قسم', k_marginS: function (g) { return 'كل ريال مخزون يدرّ ' + g + ' ر.س/سنة'; },
    k_slow: 'مال في مخزون بطيء', k_slowS: function (p) { return p + ' من المخزون'; }, k_re: 'يحتاج طلباً', k_reS: function (c) { return 'بتكلفة ' + c; }, k_risk: 'مهدد بالنفاد', k_riskS: function (m) { return 'تأخير أسبوع يكلفك ' + m; }, k_turn: function (d) { return 'يتجدد كل ' + d + ' يوماً'; },
    k_items: function (n) { return n === 1 ? 'صنف' : n === 2 ? 'صنفان' : n <= 10 ? 'أصناف' : 'صنفاً'; },
    howH: 'كيف يعمل', h1t: 'يقرأ ملفك', h1d: 'يتعرف على الأعمدة بالعربي أو الإنجليزي، ويقرأ الأرقام الهندية والتواريخ بأي صيغة.', h2t: 'يحسب كل صنف', h2d: 'البيع اليومي، أيام التغطية، نقطة إعادة الطلب، الكمية المقترحة، الهامش وتصنيف ABC.', h3t: 'يقارن ويكتشف', h3d: 'الراكد، الفائض، البيع بخسارة، الطلب الذي يرتفع أو يتراجع، والقسم الأربح لكل ريال.', h4t: 'يوصي بخطة', h4d: 'ماذا تطلب وكم، وما الذي تخفّضه وبكم، وأي سعر تصححه. تحليل آلي بقواعد وإحصاء داخل متصفحك.',
    planCopied: 'نُسخت خطة الأسبوع', limitOwn: 'التجربة حتى 30 صنفاً من ملفك'
  },
  en: {
    h1: 'How many items haven\'t sold <span class="hl">in 3 months?</span>', lead: 'Upload the stock count from your POS or Excel and see in seconds where your cash is sleeping on the shelves, what to order this week and how much, and which items to mark down to get your money back.',
    c1: 'Reads Arabic or English headers', c2: 'A reorder point for every item', c3: 'ABC analysis by profit', c4: 'Calculated in your browser only',
    pulseH: 'Cash stuck in slow stock', duo1: 'Order this week', duo2: 'Dead-stock markdowns bring back', goPlan: 'This week\'s plan', goUpload: 'Try your own file',
    pulseSub: function (d, e) { return d + ' in dead items and ' + e + ' in stock beyond 3 months of sales'; },
    setH: 'Your settings', deadLbl: 'When is an item dead? (no sale for)', safety: 'Safety stock', cycle: 'You order from suppliers every', budget: 'Purchase budget this week', budgetPh: 'No limit', minMargin: 'Lowest acceptable margin', days: 'days', sar: 'SAR',
    setNote: 'Reorder point = daily sales × lead time + safety stock. The suggested quantity lasts until the next order. Daily sales weigh the last 30 days more than the last 90.',
    seg: function (n) { return n + ' days'; },
    planH: 'This week\'s plan', asOf: function (d) { return 'Calculated on ' + d; },
    tabReorder: function (n) { return 'Order now (' + n + ')'; }, tabClear: function (n) { return 'Clear dead stock (' + n + ')'; }, tabPrice: function (n) { return 'Fix prices (' + n + ')'; },
    thItem: 'Item', thHave: 'On hand', thCover: 'Lasts', thOrder: 'Order', thCost: 'Cost', thFund: 'In budget', thDays: 'Unsold', thQty: 'Qty', thTied: 'Cash tied', thCut: 'Markdown', thNew: 'New price', thBack: 'Brings back', thPrice: 'Price', thMargin: 'Margin', thFix: 'Suggested price', thGain: 'Extra profit / 3 months',
    totalRow: 'Total',
    copyPlan: 'Copy the plan', export: 'Export Excel', print: 'Print', exportName: 'stock-plan',
    catH: 'Where does your money earn most?', catSub: 'Expected yearly profit for each riyal of stock in a category (GMROI). The higher ones deserve more of your cash.', perRiyal: function (v) { return 'SAR ' + v + ' per riyal'; },
    abcH: 'ABC analysis: who makes your profit?', abcG: 'Class', abcLine: function (n, s) { return n + ' · ' + s + ' of profit'; },
    abcAd: 'Never let them run out', abcBd: 'Review every two weeks', abcCd: 'Order carefully, clear the dead ones',
    upH: 'Try it on your shop\'s file', upSub: 'Your stock count as it comes out of the POS or Excel. I recognise the columns even when the headers differ, and you check them before the analysis.',
    drop: 'Drop your file here or click to choose', dropSub: 'Excel or CSV · read in your browser, never uploaded · trial up to 30 items',
    mapH: 'This is how I read your columns', mapInfo: function (n, o) { return 'I read ' + n + ' items from sheet "' + o.s + '" in ' + o.f + '. Check the mapping and change any column before the analysis.'; },
    none: '— not in the file —', confHi: 'Auto', confLo: 'Check', confNo: 'Not found', confMan: 'Manual', ex: 'e.g. ',
    mapApply: 'Analyse my file', mapCancel: 'Cancel', needCols: 'I need at least: item name, quantity on hand, and cost or selling price.',
    mapMissSales: 'Your file has no sales columns, so I will value the stock and margins without reorder planning.',
    loaded: function (n) { return 'Your file is analysed: ' + n + ' items'; }, srcPill: function (f) { return 'Your file: ' + f; },
    f_sku: 'SKU', f_name: 'Item name', f_cat: 'Category', f_cost: 'Cost (purchase price)', f_price: 'Selling price', f_qty: 'Quantity on hand', f_sold30: 'Units sold, last 30 days', f_sold90: 'Units sold, last 90 days', f_lastSale: 'Last sale date', f_lead: 'Supplier lead time (days)',
    itemsH: 'Your items', itemsCount: function (a, b) { return a === b ? b + ' items' : 'Showing ' + a + ' of ' + b; },
    search: 'Search', searchPh: 'Item name or SKU', catF: 'Category', stF: 'Status', sortF: 'Sort by', all: 'All',
    sortPrio: 'Priority', sortName: 'Name', sortValue: 'Stock value', sortProfit: '90-day profit', sortDays: 'Days unsold',
    addRow: 'Add an item', resetSample: 'Back to the sample data', save: 'Save a version', newItem: 'New item',
    itemsNote: 'Change any cell and the reading updates at once. Your draft is kept in this browser only.',
    th_sku: 'SKU', th_name: 'Item', th_cat: 'Category', th_cost: 'Cost', th_price: 'Price', th_qty: 'On hand', th_sold30: 'Sold 30d', th_sold90: 'Sold 90d', th_lastSale: 'Last sale', th_lead: 'Lead (days)', th_cover: 'Lasts', th_status: 'Status & cover', lasts: function (c) { return 'Lasts: ' + c; }, th_abc: 'ABC', th_del: 'Delete',
    del: function (n) { return 'Delete ' + n; }, removed: 'Item deleted',
    st_out: 'Out of stock', st_risk: 'Runs out before delivery', st_reorder: 'Reorder now', st_slow: 'Slow / excess', st_dead: 'Dead',
    dayU: function (n) { return n + (n === 1 ? ' day' : ' days'); }, overYear: 'over a year', never: '—', under1: 'under a day',
    k_cost: 'Stock at cost', k_retail: 'Stock at selling price', k_retailS: function (p) { return 'Potential profit ' + p; }, k_margin: 'Gross margin', k_marginP: function (p) { return 'Last 90 days’ profit ' + p; }, moreH: 'More: other notes and profit by category', k_marginS: function (g) { return 'Each riyal of stock earns SAR ' + g + '/yr'; },
    k_slow: 'Cash in slow stock', k_slowS: function (p) { return p + ' of your stock'; }, k_re: 'Need ordering', k_reS: function (c) { return 'Costing ' + c; }, k_risk: 'At risk of running out', k_riskS: function (m) { return 'A week\'s delay costs ' + m; }, k_turn: function (d) { return 'turns every ' + d + ' days'; },
    k_items: function (n) { return n === 1 ? 'item' : 'items'; },
    howH: 'How it works', h1t: 'Reads your file', h1d: 'Recognises Arabic or English columns, Arabic-Indic digits and dates in any format.', h2t: 'Works out every item', h2d: 'Daily sales, days of cover, reorder point, suggested quantity, margin and ABC class.', h3t: 'Compares and spots', h3d: 'Dead stock, excess, items sold at a loss, demand rising or falling, and the category that earns most per riyal.', h4t: 'Recommends a plan', h4d: 'What to order and how much, what to mark down and by how much, which price to fix. Automatic rule-based and statistical analysis in your browser.',
    planCopied: 'This week\'s plan is copied', limitOwn: 'The trial takes up to 30 items from your file'
  },
  ur: {
    h1: 'کتنے آئٹمز <span class="hl">3 ماہ سے نہیں بکے؟</span>', lead: 'اپنے POS یا Excel سے اسٹاک کی فائل اپ لوڈ کریں، اور چند سیکنڈ میں جانیں کہ آپ کا پیسہ کن شیلفوں پر سو رہا ہے، اس ہفتے کیا اور کتنا منگوانا ہے، اور کون سے آئٹمز سستے کر کے اپنی نقدی واپس لانی ہے۔',
    c1: 'اردو، عربی یا انگریزی عنوانات والی فائل سمجھتا ہے', c2: 'ہر آئٹم کا ری آرڈر پوائنٹ', c3: 'منافع کا ABC تجزیہ', c4: 'حساب صرف آپ کے براؤزر میں',
    pulseH: 'سست اسٹاک میں پھنسی رقم', duo1: 'اس ہفتے منگوائیں', duo2: 'بے حرکت اسٹاک کی رعایتیں واپس لائیں گی', goPlan: 'اس ہفتے کا پلان', goUpload: 'اپنی فائل پر آزمائیں',
    pulseSub: function (d, e) { return d + ' بے حرکت آئٹمز میں، اور ' + e + ' ایسے اسٹاک میں جو تین ماہ کی فروخت سے زیادہ ہے'; },
    setH: 'آپ کی سیٹنگز', deadLbl: 'آئٹم کب بے حرکت مانا جائے؟ (اتنے دن سے فروخت نہیں)', safety: 'سیفٹی اسٹاک', cycle: 'سپلائر سے آرڈر ہر', budget: 'اس ہفتے خریداری کا بجٹ', budgetPh: 'کوئی حد نہیں', minMargin: 'کم سے کم قابلِ قبول مارجن', days: 'دن', sar: 'SAR',
    setNote: 'ری آرڈر پوائنٹ = روزانہ فروخت × ڈیلیوری کی مدت + سیفٹی اسٹاک۔ تجویز کردہ مقدار اگلے آرڈر تک کافی رہتی ہے۔ روزانہ فروخت میں پچھلے 30 دنوں کو پچھلے 90 دنوں سے زیادہ وزن دیا جاتا ہے۔',
    seg: function (n) { return n + ' دن'; },
    planH: 'اس ہفتے کا پلان', asOf: function (d) { return 'حساب کی تاریخ ' + d; },
    tabReorder: function (n) { return 'ابھی منگوائیں (' + n + ')'; }, tabClear: function (n) { return 'بے حرکت اسٹاک نکالیں (' + n + ')'; }, tabPrice: function (n) { return 'قیمت درست کریں (' + n + ')'; },
    thItem: 'آئٹم', thHave: 'موجود', thCover: 'چلے گا', thOrder: 'منگوائیں', thCost: 'لاگت', thFund: 'بجٹ میں', thDays: 'بغیر فروخت', thQty: 'مقدار', thTied: 'پھنسی رقم', thCut: 'رعایت', thNew: 'نئی قیمت', thBack: 'واپس آئیں گے', thPrice: 'قیمتِ فروخت', thMargin: 'مارجن', thFix: 'تجویز کردہ قیمت', thGain: 'اضافی منافع / 3 ماہ',
    totalRow: 'کل',
    copyPlan: 'پلان کاپی کریں', export: 'Excel ایکسپورٹ کریں', print: 'پرنٹ کریں', exportName: 'stock-plan',
    catH: 'آپ کا پیسہ کہاں زیادہ کماتا ہے؟', catSub: 'ہر کیٹیگری میں اسٹاک کے ہر ریال پر متوقع سالانہ منافع (GMROI)۔ جس کا نمبر زیادہ ہے وہ زیادہ پیسے کی حق دار ہے۔', perRiyal: function (v) { return 'ہر ریال پر SAR ' + v; },
    abcH: 'ABC تجزیہ: آپ کا منافع کون بناتا ہے؟', abcG: 'کلاس', abcLine: function (n, s) { return n + ' · منافع کا \u2066' + s + '\u2069'; },
    abcAd: 'انہیں کبھی ختم نہ ہونے دیں', abcBd: 'ہر دو ہفتے بعد دیکھیں', abcCd: 'احتیاط سے منگوائیں، بے حرکت مال نکالیں',
    upH: 'اپنی دکان کی فائل پر آزمائیں', upSub: 'اسٹاک کی فائل جیسے POS یا Excel سے نکلتی ہے۔ عنوانات مختلف ہوں تب بھی کالم خود پہچان لیے جاتے ہیں، اور تجزیے سے پہلے آپ انہیں چیک کر لیتے ہیں۔',
    drop: 'اپنی فائل یہاں چھوڑیں یا منتخب کرنے کے لیے دبائیں', dropSub: 'Excel یا CSV · فائل آپ کے براؤزر میں پڑھی جاتی ہے، کہیں اپ لوڈ نہیں ہوتی · ٹرائل میں 30 آئٹمز تک',
    mapH: 'آپ کی فائل کے کالم اس طرح سمجھے گئے', mapInfo: function (n, o) { return o.f + ' کی شیٹ “' + o.s + '” سے ' + n + ' آئٹمز پڑھے گئے۔ تجزیے سے پہلے کالموں کا ملاپ دیکھ لیں اور جو کالم غلط ہو اسے بدل دیں۔'; },
    none: '— فائل میں موجود نہیں —', confHi: 'خودکار', confLo: 'چیک کریں', confNo: 'نہیں ملا', confMan: 'دستی', ex: 'مثال: ',
    mapApply: 'میری فائل کا تجزیہ کریں', mapCancel: 'منسوخ', needCols: 'کم از کم یہ کالم چاہئیں: آئٹم کا نام، موجودہ مقدار، اور لاگت یا قیمتِ فروخت۔',
    mapMissSales: 'آپ کی فائل میں فروخت کے کالم نہیں، اس لیے صرف اسٹاک کی مالیت اور مارجن نکالے جائیں گے، ری آرڈر پلان نہیں۔',
    loaded: function (n) { return 'آپ کی فائل کا تجزیہ ہو گیا: ' + n + ' آئٹمز'; }, srcPill: function (f) { return 'آپ کی فائل: ' + f; },
    f_sku: 'کوڈ', f_name: 'آئٹم کا نام', f_cat: 'کیٹیگری', f_cost: 'لاگت (قیمتِ خرید)', f_price: 'قیمتِ فروخت', f_qty: 'موجودہ مقدار', f_sold30: 'پچھلے 30 دن کی فروخت', f_sold90: 'پچھلے 90 دن کی فروخت', f_lastSale: 'آخری فروخت کی تاریخ', f_lead: 'ڈیلیوری کی مدت (دن)',
    itemsH: 'آپ کے آئٹمز', itemsCount: function (a, b) { return a === b ? b + ' آئٹمز' : b + ' میں سے ' + a + ' دکھائے جا رہے ہیں'; },
    search: 'تلاش', searchPh: 'آئٹم کا نام یا کوڈ', catF: 'کیٹیگری', stF: 'حالت', sortF: 'ترتیب', all: 'سب',
    sortPrio: 'ترجیح', sortName: 'نام', sortValue: 'اسٹاک کی مالیت', sortProfit: '90 دن کا منافع', sortDays: 'بغیر فروخت کے دن',
    addRow: 'آئٹم شامل کریں', resetSample: 'فرضی ڈیٹا پر واپس جائیں', save: 'ورژن محفوظ کریں', newItem: 'نیا آئٹم',
    itemsNote: 'کوئی بھی خانہ بدلیں، تجزیہ فوراً بدل جائے گا۔ آپ کا ڈرافٹ صرف اسی براؤزر میں محفوظ رہتا ہے۔',
    th_sku: 'کوڈ', th_name: 'آئٹم', th_cat: 'کیٹیگری', th_cost: 'لاگت', th_price: 'قیمتِ فروخت', th_qty: 'موجود', th_sold30: 'فروخت 30 دن', th_sold90: 'فروخت 90 دن', th_lastSale: 'آخری فروخت', th_lead: 'ڈیلیوری (دن)', th_cover: 'چلے گا', th_status: 'حالت اور مدت', lasts: function (c) { return 'چلے گا: ' + c; }, th_abc: 'ABC', th_del: 'حذف',
    del: function (n) { return n + ' حذف کریں'; }, removed: 'آئٹم حذف ہو گیا',
    st_out: 'ختم', st_risk: 'ڈیلیوری سے پہلے ختم ہو گا', st_reorder: 'ابھی منگوائیں', st_slow: 'سست / زائد', st_dead: 'بے حرکت',
    dayU: function (n) { return n + ' دن'; }, overYear: 'ایک سال سے زیادہ', never: '—', under1: 'ایک دن سے کم',
    k_cost: 'اسٹاک لاگت پر', k_retail: 'اسٹاک قیمتِ فروخت پر', k_retailS: function (p) { return 'ممکنہ منافع ' + p; }, k_margin: 'مجموعی مارجن', k_marginP: function (p) { return 'پچھلے 90 دن کا منافع ' + p; }, moreH: 'مزید: دوسرے نوٹ اور ہر کیٹیگری کا منافع', k_marginS: function (g) { return 'اسٹاک کا ہر ریال سالانہ SAR ' + g + ' کماتا ہے'; },
    k_slow: 'سست اسٹاک میں رقم', k_slowS: function (p) { return 'اسٹاک کا \u2066' + p + '\u2069'; }, k_re: 'آرڈر کی ضرورت', k_reS: function (c) { return 'لاگت ' + c; }, k_risk: 'ختم ہونے کا خطرہ', k_riskS: function (m) { return 'ایک ہفتے کی دیر کا نقصان ' + m; }, k_turn: function (d) { return 'ہر ' + d + ' دن میں گھومتا ہے'; },
    k_items: function (n) { return n === 1 ? 'آئٹم' : 'آئٹمز'; },
    howH: 'یہ کیسے کام کرتا ہے', h1t: 'آپ کی فائل پڑھتا ہے', h1d: 'اردو، عربی یا انگریزی کالم پہچانتا ہے، عربی اور اردو ہندسے اور ہر انداز کی تاریخیں پڑھتا ہے۔', h2t: 'ہر آئٹم کا حساب', h2d: 'روزانہ فروخت، کتنے دن چلے گا، ری آرڈر پوائنٹ، تجویز کردہ مقدار، مارجن اور ABC کلاس۔', h3t: 'موازنہ اور نشاندہی', h3d: 'بے حرکت اسٹاک، زائد مال، نقصان پر بکنے والے آئٹمز، بڑھتی یا گھٹتی مانگ، اور وہ کیٹیگری جو ہر ریال پر سب سے زیادہ کماتی ہے۔', h4t: 'پلان کی سفارش', h4d: 'کیا اور کتنا منگوانا ہے، کیا اور کتنا سستا کرنا ہے، کون سی قیمت درست کرنی ہے۔ قواعد اور شماریات پر مبنی خودکار تجزیہ، آپ کے براؤزر میں۔',
    planCopied: 'اس ہفتے کا پلان کاپی ہو گیا', limitOwn: 'ٹرائل میں آپ کی فائل کے 30 آئٹمز تک'
  }
};
// what this version adds to the three dictionaries (read check, data problems, branches, suppliers, purchase orders)
Object.assign(D.ar, {
  ownOff: 'رفع ملفك متوقف مؤقتاً. يمكنك رؤية المثال كاملاً.',
  dropSub: 'Excel أو CSV · ملف واحد أو ملف لكل فرع · يُقرأ في متصفحك ولا يُرفع لأي مكان · التجربة حتى 30 صنفاً',
  rcLabel: 'قيمة المخزون بالتكلفة للأصناف المقروءة', readH: 'ما قرأته من ملفك', probsH: function (n) { return 'ملاحظات على ملفك بأرقام الصفوف (' + n + ')'; },
  chk: ['أرقام الصفوف كما في ملفك', 'طريقة كتابة الأرقام في كل عمود (الفاصلة والنقطة)', 'النص في خانات الأرقام', 'الأكواد المكررة', 'الكميات والمبيعات السالبة', 'مبيعات 90 يوماً مقابل 30 يوماً', 'صفوف العناوين المكررة وصفوف الإجمالي', 'التواريخ: اليوم أولاً أم الشهر'],
  notChk: ['هل الكميات بالحبة أم بالكرتون', 'هل التكلفة شاملة الضريبة', 'هل الجرد نفسه يطابق الرف'],
  blockTwin: function (col, a, b) { return 'في ملفك عمودان باسم «' + col + '» (' + a + ' و' + b + ') وقيمهما مختلفة. اختر العمود الصحيح من القائمة أعلاه قبل أن أحسب أي رقم.'; },
  blockWin: function (a, b) { return 'العمودان «' + a + '» و«' + b + '» لفترة المبيعات نفسها. اترك واحداً منهما في الربط أدناه قبل أن أحسب أي رقم.'; },
  moAsk: function (q) { return 'أعمدة المبيعات في ملفك بأسماء أشهر بلا سنة: «' + q.names.join('»، «') + '». هل هي أشهر ' + q.L.slice(0, 4) + '؟ إن كانت كذلك فمبيعات الشهر الأخير = ' + E.monthLabel(q.L, 'ar') + ' (' + q.w30 + ' يوماً)' + (q.run > 1 ? '، ومبيعات آخر ' + (q.run === 3 ? 'ثلاثة أشهر' : 'شهرين') + ' = ' + E.monthLabel(q.from, 'ar') + ' إلى ' + E.monthLabel(q.L, 'ar') + ' (' + q.w90 + ' يوماً)' : '') + '.'; },
  moStale: function (q) { return 'أعمدة المبيعات في ملفك بأسماء أشهر: «' + q.names.join('»، «') + '». آخرها ' + E.monthLabel(q.latest, 'ar') + '، وآخر شهر مكتمل ' + E.monthLabel(q.L, 'ar') + '، فلا تصلح مبيعاتٍ لآخر 30 أو 90 يوماً. أكمل بلا مبيعات (لا طلبيات ولا معدل بيع)، أو ارفع ملفاً فيه مبيعات آخر 30 و90 يوماً.'; },
  moYes: function (y) { return 'نعم، أشهر ' + y; }, moOff: 'لا، اتركها', moOffStale: 'أكمل بلا هذه الأعمدة', moWait: 'لن أعرض أي رقم قبل جوابك.',
  scH: function (n) { return 'لم أجد في ملفك عموداً اسمه مبيعات، لكن فيه ' + (n === 1 ? 'عمود أرقام لم أستعمله' : n === 2 ? 'عمودا أرقام لم أستعملهما' : n + ' أعمدة أرقام لم أستعملها') + '. هل فيها مبيعات؟ اختر لكل عمود:'; },
  scCol: function (c, ex) { return '«' + c + '»' + (ex ? ' (مثل ' + ex + ')' : ''); }, scO: { '30': 'مبيعات آخر 30 يوماً', '90': 'مبيعات آخر 90 يوماً', month: 'مبيعات شهر بعينه', none: 'ليس مبيعات' }, scNone: 'لا شيء منها مبيعات',
  mapSalesUnread: function (c) { return 'أعمدة المبيعات («' + c + '») خاناتها كلها بلا رقم (مثل N/A)، فلن أخطط للطلبيات ولن أقول إن صنفاً لا يحتاج طلبية. قيمة المخزون والهوامش تُحسب.'; },
  mapNoSalesSaid: 'قلت إن أعمدة الأرقام الأخرى ليست مبيعات، فلن أخطط للطلبيات ولن أقول إن صنفاً لا يحتاج طلبية. قيمة المخزون والهوامش تُحسب.',
  leadNoteDay: function (c, x) { return 'مدة التوريد «' + c + '» بلا وحدة في ملفك، وفيها قيم حتى ' + x + '، فحسبتها أياماً.'; }, leadNoteWeek: function (c) { return 'مدة التوريد «' + c + '» محسوبة بالأسابيع (×7) كما اخترت.'; },
  leadToWeeks: 'هي بالأسابيع', leadToDays: 'لا، هي بالأيام',
  confSaved: 'محفوظ', mapSame: function (n) { return 'الأعمدة نفسها في الملفات الـ' + n + '، فالربط واحد لها كلها.'; },
  mapInfoN: function (n, k) { return 'قرأت ' + n + ' صفاً من ' + k + ' ملفات، وكل ملف فرع باسمه. راجع الربط وأجب عن أي سؤال قبل التحليل.'; },
  f_supplier: 'المورد', th_supplier: 'المورد', th_src: 'الصف', st_unknown: 'بلا مبيعات مقروءة', st_unread: 'غير مقروء',
  r_qtyText: 'نص في الكمية', r_qtyEmpty: 'الكمية فارغة', r_qtyNeg: 'كمية سالبة', r_s30Text: 'نص في مبيعات 30', r_s30Empty: 'مبيعات 30 فارغة', r_s90Text: 'نص في مبيعات 90', r_s90Empty: 'مبيعات 90 فارغة', r_salesNeg: 'مبيعات سالبة', r_salesOrder: 'مبيعات 90 أقل من 30',
  tabOver: function (n) { return 'لا تطلب، فائض (' + n + ')'; }, thDaily: 'بيع اليوم', thNeed: 'حاجة 90 يوماً', thOver: 'الفائض', thOverCost: 'تكلفة الفائض', overNote: 'حاجة 90 يوماً = البيع اليومي × 90 (آخر 30 يوماً بوزن 60%، وآخر 90 بوزن 40%). الفائض ما زاد عنها.', noOver: function (inp) { return DK.allClear(inp, 'لا يوجد صنف يزيد عن حاجة 3 شهور.').text; },
  tabPo: function (n) { return 'أوامر الشراء (' + n + ')'; }, poNoSup: 'بلا مورد — أضف المورد في جدول الأصناف', thCode: 'الكود', thUnit: 'سعر الوحدة', thValue: 'القيمة',
  poNote: 'أمر شراء لكل مورد من قائمة «اطلب الآن»، والفروع جنباً إلى جنب. التصدير يضع كل مورد في ورقة Excel.',
  supH: 'مورّدوك ومدد التوريد', supSub: 'تُحفظ في هذا المتصفح على هذا الجهاز فقط، ولا تُرسل لأي جهة: ربط أعمدة ملفك، مورد كل كود، ومدة توريد كل مورد. مدة المورد تُستعمل للأصناف التي بلا مدة توريد.',
  supNone: 'لا يوجد مورد في أصنافك. اكتب اسم المورد في عمود «المورد» في جدول الأصناف، فأتذكره لهذا الكود في هذا الجهاز.',
  supItems: function (n) { return n + ' ' + (n === 1 ? 'صنف' : n === 2 ? 'صنفان' : n <= 10 ? 'أصناف' : 'صنفاً'); }, supLead: 'مدة التوريد', supOrder: 'طلبية الأسبوع',
  supForget: 'امسح ما حُفظ في هذا الجهاز', supForgot: 'مُسح ما حُفظ عن الموردين والأعمدة.',
  showMore: function (n) { return 'اعرض ' + n + ' صفاً آخر'; },
  mapMissSales: 'ملفك بلا أعمدة مبيعات، فلن أخطط للطلبيات ولن أقول إن صنفاً لا يحتاج طلبية. قيمة المخزون والهوامش تُحسب.',
  rcTrial: function (n, m) { return 'التجربة تحلل أول ' + m + ' صنفاً من ' + n + '. سطر القراءة أعلاه للملف كله.'; },
  noReorder: function (inp) { return DK.allClear(inp, 'لا يحتاج أي صنف إلى طلبية الآن. كل ما يُباع فوق نقطة إعادة الطلب.').text; },
  noDead: function (inp) { return DK.allClear(inp, 'لا يوجد صنف راكد بهذه المدة. جرّب مدة أقصر من الإعدادات.').text; },
  noPrice: function (inp) { return DK.allClear(inp, 'كل الأسعار المقروءة فوق أقل هامش اخترته.').text; },
  k_riskOk: function (inp) { var c = DK.allClear(inp, 'كل شيء يصل قبل أن ينفد'); return c.ok ? c.text : 'لم يُحكم بعد: بيانات ناقصة'; },
  st_ok: 'كافٍ', cellBad: 'لم يُقرأ هذا الرقم: اكتبه كما في المثال 1250 أو 12.5',
  mapInfo: function (n, o) { return 'وجدت ' + n + ' صفاً تحت العناوين في ورقة «' + o.s + '» من ' + o.f + '. راجع الملاحظات وأجب عن أي سؤال، والربط تحتها إن أردت تعديل عمود.'; },
  h1d: 'يتعرف على الأعمدة بالعربي أو الإنجليزي أو الأردو، ويقرأ كل عمود أرقام بطريقة واحدة، ويسألك قبل أي رقم يحتمل قراءتين.'
});
Object.assign(D.en, {
  ownOff: 'Uploading your own file is paused for now. The example still shows in full.',
  dropSub: 'Excel or CSV · one file or one per branch · read in your browser, never uploaded · trial up to 30 items',
  rcLabel: 'stock value at cost of the items read', readH: 'What I read from your file', probsH: function (n) { return 'Notes on your file, with row numbers (' + n + ')'; },
  chk: ['Row numbers as in your file', 'How each number column is written (comma or dot)', 'Text in number cells', 'Codes that appear twice', 'Negative quantities and sales', '90-day sales against 30-day sales', 'Repeated header rows and total rows', 'Dates: day first or month first'],
  notChk: ['Whether quantities are units or cartons', 'Whether costs include VAT', 'Whether the count matches the shelf'],
  blockTwin: function (col, a, b) { return 'Your file has two columns called “' + col + '” (' + a + ' and ' + b + ') with different values. Pick the right one in the list above before I work out any figure.'; },
  blockWin: function (a, b) { return '“' + a + '” and “' + b + '” cover the same sales period. Keep one of them in the mapping below before I work out any figure.'; },
  moAsk: function (q) { return 'The sales columns in your file are named after months, with no year: “' + q.names.join('”, “') + '”. Are they months of ' + q.L.slice(0, 4) + '? If so, the latest month’s sales = ' + E.monthLabel(q.L, 'en') + ' (' + q.w30 + ' days)' + (q.run > 1 ? ' and the last ' + (q.run === 3 ? 'three' : 'two') + ' months = ' + E.monthLabel(q.from, 'en') + ' to ' + E.monthLabel(q.L, 'en') + ' (' + q.w90 + ' days)' : '') + '.'; },
  moStale: function (q) { return 'The sales columns in your file are named after months: “' + q.names.join('”, “') + '”. The latest is ' + E.monthLabel(q.latest, 'en') + ' and the last complete month is ' + E.monthLabel(q.L, 'en') + ', so they can’t stand for the last 30 or 90 days. Go on without sales (no orders, no sales rate), or upload a file with the last 30 and 90 days of sales.'; },
  moYes: function (y) { return 'Yes, ' + y; }, moOff: 'No, leave them out', moOffStale: 'Go on without these columns', moWait: 'I won’t show any figure before you answer.',
  scH: function (n) { return 'I found no column named as sales, but your file has ' + (n === 1 ? 'a number column' : n + ' number columns') + ' I didn’t use. Are any of them sales? Pick for each:'; },
  scCol: function (c, ex) { return '“' + c + '”' + (ex ? ' (like ' + ex + ')' : ''); }, scO: { '30': 'Sales, last 30 days', '90': 'Sales, last 90 days', month: 'Sales of one named month', none: 'Not sales' }, scNone: 'None of them are sales',
  mapSalesUnread: function (c) { return 'The sales columns (“' + c + '”) have no number in any cell (like N/A), so I won’t plan orders and won’t say any item needs no order. Stock value and margins are worked out.'; },
  mapNoSalesSaid: 'You said the other number columns are not sales, so I won’t plan orders and won’t say any item needs no order. Stock value and margins are worked out.',
  leadNoteDay: function (c, x) { return 'Lead time “' + c + '” names no unit in your file and has values up to ' + x + ', so I counted it in days.'; }, leadNoteWeek: function (c) { return 'Lead time “' + c + '” counted in weeks (×7), as you chose.'; },
  leadToWeeks: 'They’re weeks', leadToDays: 'No, they’re days',
  confSaved: 'Saved', mapSame: function (n) { return 'The same columns in all ' + n + ' files, so one mapping covers them all.'; },
  mapInfoN: function (n, k) { return 'I read ' + n + ' rows from ' + k + ' files, each file a branch under its own name. Check the mapping and answer any question before the analysis.'; },
  f_supplier: 'Supplier', th_supplier: 'Supplier', th_src: 'Row', st_unknown: 'Sales not read', st_unread: 'Not read',
  r_qtyText: 'text in quantity', r_qtyEmpty: 'empty quantity', r_qtyNeg: 'negative quantity', r_s30Text: 'text in 30-day sales', r_s30Empty: 'empty 30-day sales', r_s90Text: 'text in 90-day sales', r_s90Empty: 'empty 90-day sales', r_salesNeg: 'negative sales', r_salesOrder: '90-day sales below 30-day',
  tabOver: function (n) { return 'Don’t order, overstock (' + n + ')'; }, thDaily: 'Sold a day', thNeed: '90-day need', thOver: 'Excess', thOverCost: 'Cost of excess', overNote: '90-day need = daily sales × 90 (the last 30 days weigh 60%, the last 90 weigh 40%). The excess is what you hold beyond it.', noOver: function (inp) { return DK.allClear(inp, 'No item holds more than 3 months of sales.').text; },
  tabPo: function (n) { return 'Purchase orders (' + n + ')'; }, poNoSup: 'No supplier — add it in the items table', thCode: 'SKU', thUnit: 'Unit cost', thValue: 'Value',
  poNote: 'One purchase order per supplier from the Order now list, with branches side by side. The export puts each supplier on its own Excel sheet.',
  supH: 'Your suppliers and lead times', supSub: 'Kept in this browser on this device only, never sent anywhere: your file’s column mapping, the supplier of each code and each supplier’s lead time. A supplier’s lead time is used for items with none.',
  supNone: 'None of your items has a supplier. Type it in the Supplier column of the items table and I will remember it for that code on this device.',
  supItems: function (n) { return n + (n === 1 ? ' item' : ' items'); }, supLead: 'Lead time', supOrder: 'This week’s order',
  supForget: 'Forget what is kept on this device', supForgot: 'Forgot the suppliers and columns kept here.',
  showMore: function (n) { return 'Show ' + n + ' more rows'; },
  mapMissSales: 'Your file has no sales columns, so I won’t plan orders and won’t say any item needs no order. Stock value and margins are worked out.',
  rcTrial: function (n, m) { return 'The trial analyses the first ' + m + ' of ' + n + ' items. The read line above covers the whole file.'; },
  noReorder: function (inp) { return DK.allClear(inp, 'Nothing needs ordering now. Everything that sells is above its reorder point.').text; },
  noDead: function (inp) { return DK.allClear(inp, 'No dead items for this window. Try a shorter one in the settings.').text; },
  noPrice: function (inp) { return DK.allClear(inp, 'Every price read is above your lowest margin.').text; },
  k_riskOk: function (inp) { var c = DK.allClear(inp, 'Everything arrives before it runs out'); return c.ok ? c.text : 'Not judged yet: data missing'; },
  st_ok: 'Enough stock', cellBad: 'This number was not read: type it like 1250 or 12.5',
  mapInfo: function (n, o) { return 'Found ' + n + ' rows under the headers in sheet “' + o.s + '” of ' + o.f + '. Check the notes and answer any question; the column mapping is below if you want to change a column.'; },
  h1d: 'Recognises Arabic, English or Urdu columns, reads each number column one way, and asks you before any number that could be read two ways.'
});
Object.assign(D.ur, {
  ownOff: 'اپنی فائل اپ لوڈ کرنا فی الحال روک دیا گیا ہے۔ مثال پوری دکھائی دیتی ہے۔',
  dropSub: 'Excel یا CSV · ایک فائل یا ہر برانچ کی الگ فائل · فائل آپ کے براؤزر میں پڑھی جاتی ہے، کہیں اپ لوڈ نہیں ہوتی · ٹرائل میں 30 آئٹمز تک',
  rcLabel: 'پڑھے گئے آئٹمز کے اسٹاک کی مالیت (لاگت)', readH: 'آپ کی فائل سے کیا پڑھا گیا', probsH: function (n) { return 'آپ کی فائل کے بارے میں نوٹ، قطار نمبروں کے ساتھ (' + n + ')'; },
  chk: ['قطار نمبر جیسے آپ کی فائل میں ہیں', 'ہر نمبر کالم میں نمبر لکھنے کا طریقہ (کوما یا پوائنٹ)', 'نمبر کے خانوں میں متن', 'دو بار آنے والے کوڈ', 'منفی مقدار اور فروخت', '90 دن کی فروخت بمقابلہ 30 دن', 'دہرائی گئی عنوانات کی قطاریں اور ٹوٹل کی قطاریں', 'تاریخیں: پہلے دن یا پہلے مہینہ'],
  notChk: ['مقدار پیس میں ہے یا کارٹن میں', 'لاگت میں ٹیکس شامل ہے یا نہیں', 'گنتی شیلف سے ملتی ہے یا نہیں'],
  blockTwin: function (col, a, b) { return 'آپ کی فائل میں «' + col + '» نام کے دو کالم ہیں (' + a + ' اور ' + b + ') اور ان کی قدریں مختلف ہیں۔ کوئی بھی حساب ہونے سے پہلے اوپر کی فہرست سے درست کالم چنیں۔'; },
  blockWin: function (a, b) { return '«' + a + '» اور «' + b + '» ایک ہی مدت کی فروخت ہیں۔ حساب سے پہلے نیچے ملاپ میں ان میں سے ایک رکھیں۔'; },
  moAsk: function (q) { return 'آپ کی فائل میں فروخت کے کالم مہینوں کے نام سے ہیں، سال کے بغیر: «' + q.names.join('»، «') + '»۔ کیا یہ ' + q.L.slice(0, 4) + ' کے مہینے ہیں؟ اگر ہاں تو آخری مہینے کی فروخت = ' + E.monthLabel(q.L, 'ur') + ' (' + q.w30 + ' دن)' + (q.run > 1 ? ' اور پچھلے ' + (q.run === 3 ? 'تین' : 'دو') + ' مہینے = ' + E.monthLabel(q.from, 'ur') + ' سے ' + E.monthLabel(q.L, 'ur') + ' (' + q.w90 + ' دن)' : '') + '۔'; },
  moStale: function (q) { return 'آپ کی فائل میں فروخت کے کالم مہینوں کے نام سے ہیں: «' + q.names.join('»، «') + '»۔ آخری ' + E.monthLabel(q.latest, 'ur') + ' ہے اور آخری مکمل مہینہ ' + E.monthLabel(q.L, 'ur') + '، اس لیے یہ پچھلے 30 یا 90 دن کی فروخت نہیں بن سکتے۔ فروخت کے بغیر جاری رکھیں (نہ آرڈر، نہ فروخت کی شرح)، یا پچھلے 30 اور 90 دن کی فروخت والی فائل اپ لوڈ کریں۔'; },
  moYes: function (y) { return 'ہاں، ' + y; }, moOff: 'نہیں، انہیں چھوڑ دیں', moOffStale: 'ان کالموں کے بغیر جاری رکھیں', moWait: 'آپ کے جواب سے پہلے کوئی رقم نہیں دکھائی جائے گی۔',
  scH: function (n) { return 'آپ کی فائل میں فروخت کے نام کا کوئی کالم نہیں ملا، لیکن ' + n + ' نمبر والے کالم استعمال نہیں ہوئے۔ کیا ان میں فروخت ہے؟ ہر کالم کے لیے چنیں:'; },
  scCol: function (c, ex) { return '«' + c + '»' + (ex ? ' (جیسے ' + ex + ')' : ''); }, scO: { '30': 'پچھلے 30 دن کی فروخت', '90': 'پچھلے 90 دن کی فروخت', month: 'کسی ایک مہینے کی فروخت', none: 'فروخت نہیں' }, scNone: 'ان میں سے کوئی فروخت نہیں',
  mapSalesUnread: function (c) { return 'فروخت کے کالموں («' + c + '») کے کسی خانے میں نمبر نہیں (جیسے N/A)، اس لیے آرڈر کا پلان نہیں بنے گا اور یہ نہیں کہا جائے گا کہ کسی آئٹم کا آرڈر نہیں چاہیے۔ اسٹاک کی قیمت اور مارجن نکالے جاتے ہیں۔'; },
  mapNoSalesSaid: 'آپ نے بتایا کہ باقی نمبر والے کالم فروخت نہیں، اس لیے آرڈر کا پلان نہیں بنے گا اور یہ نہیں کہا جائے گا کہ کسی آئٹم کا آرڈر نہیں چاہیے۔ اسٹاک کی مالیت اور مارجن نکالے جاتے ہیں۔',
  leadNoteDay: function (c, x) { return 'ڈیلیوری کی مدت «' + c + '» میں اکائی نہیں لکھی اور قدریں ' + x + ' تک ہیں، اس لیے دن مانے گئے۔'; }, leadNoteWeek: function (c) { return 'ڈیلیوری کی مدت «' + c + '» آپ کے انتخاب پر ہفتوں (×7) میں شمار ہوئی۔'; },
  leadToWeeks: 'یہ ہفتے ہیں', leadToDays: 'نہیں، یہ دن ہیں',
  confSaved: 'محفوظ', mapSame: function (n) { return 'تمام ' + n + ' فائلوں میں ایک جیسے کالم ہیں، اس لیے ایک ہی ملاپ سب پر لاگو ہے۔'; },
  mapInfoN: function (n, k) { return k + ' فائلوں سے ' + n + ' قطاریں پڑھی گئیں، ہر فائل اپنے نام سے ایک برانچ ہے۔ تجزیے سے پہلے ملاپ دیکھیں اور ہر سوال کا جواب دیں۔'; },
  f_supplier: 'سپلائر', th_supplier: 'سپلائر', th_src: 'قطار', st_unknown: 'فروخت نہیں پڑھی گئی', st_unread: 'نہیں پڑھا گیا',
  r_qtyText: 'مقدار میں متن', r_qtyEmpty: 'مقدار خالی', r_qtyNeg: 'منفی مقدار', r_s30Text: '30 دن کی فروخت میں متن', r_s30Empty: '30 دن کی فروخت خالی', r_s90Text: '90 دن کی فروخت میں متن', r_s90Empty: '90 دن کی فروخت خالی', r_salesNeg: 'منفی فروخت', r_salesOrder: '90 دن کی فروخت 30 دن سے کم',
  tabOver: function (n) { return 'نہ منگوائیں، زائد (' + n + ')'; }, thDaily: 'روزانہ فروخت', thNeed: '90 دن کی ضرورت', thOver: 'زائد', thOverCost: 'زائد کی لاگت', overNote: '90 دن کی ضرورت = روزانہ فروخت × 90 (پچھلے 30 دن کا وزن 60%، پچھلے 90 دن کا 40%)۔ اس سے اوپر جو ہے وہ زائد ہے۔', noOver: function (inp) { return DK.allClear(inp, 'کسی آئٹم کا اسٹاک 3 ماہ کی فروخت سے زیادہ نہیں۔').text; },
  tabPo: function (n) { return 'پرچیز آرڈرز (' + n + ')'; }, poNoSup: 'سپلائر کے بغیر — آئٹمز کے جدول میں سپلائر لکھیں', thCode: 'کوڈ', thUnit: 'فی پیس لاگت', thValue: 'مالیت',
  poNote: '“ابھی منگوائیں” کی فہرست سے ہر سپلائر کا ایک پرچیز آرڈر، برانچیں ساتھ ساتھ۔ ایکسپورٹ میں ہر سپلائر کی الگ Excel شیٹ ہوتی ہے۔',
  supH: 'آپ کے سپلائرز اور ڈیلیوری کی مدت', supSub: 'صرف اس ڈیوائس کے اس براؤزر میں محفوظ، کہیں نہیں بھیجا جاتا: آپ کی فائل کے کالموں کا ملاپ، ہر کوڈ کا سپلائر اور ہر سپلائر کی ڈیلیوری کی مدت۔ سپلائر کی مدت ان آئٹمز پر لگتی ہے جن کی اپنی مدت درج نہیں۔',
  supNone: 'آپ کے کسی آئٹم کا سپلائر درج نہیں۔ آئٹمز کے جدول میں “سپلائر” کے خانے میں نام لکھیں، تو اس ڈیوائس پر اس کوڈ کے لیے یاد رکھا جائے گا۔',
  supItems: function (n) { return n + (n === 1 ? ' آئٹم' : ' آئٹمز'); }, supLead: 'ڈیلیوری کی مدت', supOrder: 'اس ہفتے کا آرڈر',
  supForget: 'اس ڈیوائس پر محفوظ معلومات مٹا دیں', supForgot: 'سپلائرز اور کالموں کی محفوظ معلومات مٹا دی گئیں۔',
  showMore: function (n) { return 'مزید ' + n + ' قطاریں دکھائیں'; },
  mapMissSales: 'آپ کی فائل میں فروخت کے کالم نہیں، اس لیے آرڈر کا پلان نہیں بنے گا اور یہ نہیں کہا جائے گا کہ کسی آئٹم کا آرڈر نہیں چاہیے۔ اسٹاک کی مالیت اور مارجن نکالے جاتے ہیں۔',
  rcTrial: function (n, m) { return 'ٹرائل ' + n + ' میں سے پہلے ' + m + ' آئٹمز کا تجزیہ کرتا ہے۔ اوپر والی سطر پوری فائل کی ہے۔'; },
  noReorder: function (inp) { return DK.allClear(inp, 'ابھی کسی آئٹم کا آرڈر دینے کی ضرورت نہیں۔ بکنے والا ہر آئٹم ری آرڈر پوائنٹ سے اوپر ہے۔').text; },
  noDead: function (inp) { return DK.allClear(inp, 'اس مدت کے حساب سے کوئی آئٹم بے حرکت نہیں۔ سیٹنگز میں کم مدت آزمائیں۔').text; },
  noPrice: function (inp) { return DK.allClear(inp, 'پڑھی گئی ہر قیمت آپ کے منتخب کردہ کم سے کم مارجن سے اوپر ہے۔').text; },
  k_riskOk: function (inp) { var c = DK.allClear(inp, 'سب کچھ ختم ہونے سے پہلے پہنچ جاتا ہے'); return c.ok ? c.text : 'ابھی فیصلہ نہیں: ڈیٹا نامکمل'; },
  st_ok: 'کافی اسٹاک', cellBad: 'یہ نمبر نہیں پڑھا گیا: 1250 یا 12.5 کی طرح لکھیں',
  mapInfo: function (n, o) { return o.f + ' کی شیٹ “' + o.s + '” میں عنوانات کے نیچے ' + n + ' قطاریں ملیں۔ نوٹ دیکھیں اور ہر سوال کا جواب دیں؛ کوئی کالم بدلنا ہو تو ملاپ نیچے ہے۔'; },
  h1d: 'عربی، انگریزی یا اردو کالم پہچانتا ہے، ہر نمبر کالم کو ایک ہی طریقے سے پڑھتا ہے، اور جو نمبر دو طرح پڑھا جا سکے اس پر پہلے آپ سے پوچھتا ہے۔'
});
DK.init(P, D);

/* ---------- state ---------- */
// v5: the buyer confirms tables, columns and periods before any figure
Object.assign(D.ar, {
  blkH: function (n) { return 'وجدت في ملفك ' + n + ' جداول أصناف. اختر ما أقرؤه، ولن أحسب أي رقم قبل اختيارك.'; },
  blkRow: function (o) { return (o.title ? '«' + o.title + '» · ' : '') + 'ورقة «' + o.sheet + '» · الصفوف ' + o.first + '–' + o.last + ' · ' + o.rows + ' صفاً' + (o.ex ? ' · مثل: ' + o.ex : ''); },
  blkEach: 'اقرأ كل جدول فرعاً مستقلاً', blkOne: 'اقرأها قائمة واحدة', blkPickOne: 'اختر جدولاً واحداً على الأقل.',
  blkLeftNote: 'الجدول الذي لا تختاره يبقى خارج الخطة، وأذكره لك في النتيجة.',
  blkDone: function (names, one) { return 'أقرأ: ' + names + (one ? ' — قائمة واحدة.' : ' — كل جدول فرع.'); },
  blkMem: ' كما اخترت لملف سابق بالشكل نفسه.', blkChange: 'غيّر الاختيار', blkT: function (i) { return 'جدول ' + i; },
  leftH: 'لم يُقرأ ولم يدخل الخطة', leftLine: function (o) { return (o.title ? '«' + o.title + '» ' : '') + 'في ورقة «' + o.sheet + '»' + (o.file ? ' من ' + o.file : '') + ' (الصفوف ' + o.first + '–' + o.last + ')' + (o.chosen === false ? ' — اخترت تركه' : ' — ليس جدول أصناف'); },
  perH: 'فترات المبيعات وتاريخ الملف — راجعها قبل الخطة',
  perFile: function (x) { return 'من الملف: «' + x + '»'; }, perDate: 'المبيعات حتى يوم (تاريخ الملف):', perToday: 'اليوم', perFuture: 'تاريخ الملف لا يكون بعد اليوم.',
  perLine: function (c, dt, day) { return '«' + c + '» = مبيعات آخر ' + dt + ' حتى ' + day; },
  perMonth: function (n, m) { return '«' + n + '» = مبيعات ' + m; },
  perBy: { header: 'من عنوان العمود', title: 'من العنوان فوق الجدول', buyer: 'جوابك', memory: 'جوابك لملف سابق بهذه الأعمدة', values: 'من القيم' },
  perChange: 'غيّر', perPick: 'اختر الفترة:',
  yyAsk: function (q) { return 'في «' + q.column + '» سنوات بخانتين، مثل «' + q.raw + '». أهي سنة هجرية أم ميلادية؟ لن يُحسب أي تاريخ منها قبل جوابك.'; },
  yyH: function (y) { return 'هجرية: ' + y + ' هـ'; }, yyG: function (y) { return 'ميلادية: ' + y + ' م'; },
  pmAsk: function (c) { return 'أي شهر تغطيه مبيعات «' + c + '»؟'; },
  mapNotReused: 'أسماء الأعمدة كملف سابق لكن محتواها تغيّر، فلم أستعمل الربط والأجوبة المحفوظة. راجعها.'
});
Object.assign(D.en, {
  blkH: function (n) { return 'Your file has ' + n + ' item tables. Pick what I should read; I won’t work out any figure before you pick.'; },
  blkRow: function (o) { return (o.title ? '“' + o.title + '” · ' : '') + 'sheet “' + o.sheet + '” · rows ' + o.first + '–' + o.last + ' · ' + o.rows + ' rows' + (o.ex ? ' · like: ' + o.ex : ''); },
  blkEach: 'Read each table as its own branch', blkOne: 'Read them as one list', blkPickOne: 'Pick at least one table.',
  blkLeftNote: 'A table you don’t pick stays out of the plan, and I name it in the result.',
  blkDone: function (names, one) { return 'Reading: ' + names + (one ? ' — as one list.' : ' — each table a branch.'); },
  blkMem: ' As you chose for an earlier file of the same shape.', blkChange: 'Change', blkT: function (i) { return 'Table ' + i; },
  leftH: 'Not read, not in the plan', leftLine: function (o) { return (o.title ? '“' + o.title + '” ' : '') + 'in sheet “' + o.sheet + '”' + (o.file ? ' of ' + o.file : '') + ' (rows ' + o.first + '–' + o.last + ')' + (o.chosen === false ? ' — you chose to leave it out' : ' — not an item table'); },
  perH: 'Sales periods and the file’s date — check them before the plan',
  perFile: function (x) { return 'from the file: “' + x + '”'; }, perDate: 'Sales up to (the file’s date):', perToday: 'today', perFuture: 'The file’s date can’t be after today.',
  perLine: function (c, dt, day) { return '“' + c + '” = sales in the last ' + dt + ' up to ' + day; },
  perMonth: function (n, m) { return '“' + n + '” = sales of ' + m; },
  perBy: { header: 'from the column heading', title: 'from the title above the table', buyer: 'your answer', memory: 'your answer for an earlier file with these columns', values: 'from the values' },
  perChange: 'Change', perPick: 'Pick the period:',
  yyAsk: function (q) { return '“' + q.column + '” has two-digit years, like “' + q.raw + '”. Hijri or Gregorian? No date of it counts before you answer.'; },
  yyH: function (y) { return 'Hijri: ' + y + ' AH'; }, yyG: function (y) { return 'Gregorian: ' + y; },
  pmAsk: function (c) { return 'Which month do the sales in “' + c + '” cover?'; },
  mapNotReused: 'The columns have the names of an earlier file but their contents changed, so I didn’t use the saved mapping and answers. Check them.'
});
Object.assign(D.ur, {
  blkH: function (n) { return 'آپ کی فائل میں آئٹمز کے ' + n + ' جدول ہیں۔ بتائیں کون سا پڑھوں؛ آپ کے انتخاب سے پہلے کوئی حساب نہیں ہوگا۔'; },
  blkRow: function (o) { return (o.title ? '«' + o.title + '» · ' : '') + 'شیٹ «' + o.sheet + '» · قطاریں ' + o.first + '–' + o.last + ' · ' + o.rows + ' قطاریں' + (o.ex ? ' · جیسے: ' + o.ex : ''); },
  blkEach: 'ہر جدول کو الگ برانچ پڑھیں', blkOne: 'سب کو ایک فہرست پڑھیں', blkPickOne: 'کم از کم ایک جدول چنیں۔',
  blkLeftNote: 'جو جدول آپ نہ چنیں وہ پلان سے باہر رہے گا، اور نتیجے میں اس کا ذکر ہوگا۔',
  blkDone: function (names, one) { return 'پڑھا جا رہا ہے: ' + names + (one ? ' — ایک فہرست۔' : ' — ہر جدول ایک برانچ۔'); },
  blkMem: ' جیسا آپ نے اسی شکل کی پچھلی فائل کے لیے چنا تھا۔', blkChange: 'بدلیں', blkT: function (i) { return 'جدول ' + i; },
  leftH: 'نہیں پڑھا گیا، پلان میں شامل نہیں', leftLine: function (o) { return (o.title ? '«' + o.title + '» ' : '') + 'شیٹ «' + o.sheet + '»' + (o.file ? ' (' + o.file + ')' : '') + ' میں (قطاریں ' + o.first + '–' + o.last + ')' + (o.chosen === false ? ' — آپ نے چھوڑنا چنا' : ' — آئٹمز کا جدول نہیں'); },
  perH: 'فروخت کی مدتیں اور فائل کی تاریخ — پلان سے پہلے دیکھ لیں',
  perFile: function (x) { return 'فائل سے: «' + x + '»'; }, perDate: 'فروخت اس دن تک (فائل کی تاریخ):', perToday: 'آج', perFuture: 'فائل کی تاریخ آج کے بعد کی نہیں ہو سکتی۔',
  perLine: function (c, dt, day) { return '«' + c + '» = پچھلے ' + dt + ' کی فروخت، ' + day + ' تک'; },
  perMonth: function (n, m) { return '«' + n + '» = ' + m + ' کی فروخت'; },
  perBy: { header: 'کالم کے عنوان سے', title: 'جدول کے اوپر کے عنوان سے', buyer: 'آپ کا جواب', memory: 'انہی کالموں والی پچھلی فائل کے لیے آپ کا جواب', values: 'قدروں سے' },
  perChange: 'بدلیں', perPick: 'مدت چنیں:',
  yyAsk: function (q) { return '«' + q.column + '» میں سال دو ہندسوں میں ہیں، جیسے «' + q.raw + '»۔ ہجری ہیں یا عیسوی؟ آپ کے جواب سے پہلے اس کی کوئی تاریخ شمار نہیں ہوگی۔'; },
  yyH: function (y) { return 'ہجری: ' + y; }, yyG: function (y) { return 'عیسوی: ' + y; },
  pmAsk: function (c) { return '«' + c + '» کی فروخت کس مہینے کی ہے؟'; },
  mapNotReused: 'کالموں کے نام پچھلی فائل جیسے ہیں مگر ان کا مواد بدل گیا ہے، اس لیے محفوظ ملاپ اور جوابات استعمال نہیں کیے۔ دیکھ لیں۔'
});
D.ar.scO['60'] = 'مبيعات آخر 60 يوماً'; D.ar.scO.days = 'عدد أيام آخر'; D.en.scO['60'] = 'Sales, last 60 days'; D.en.scO.days = 'Another number of days'; D.ur.scO['60'] = 'پچھلے 60 دن کی فروخت'; D.ur.scO.days = 'دنوں کی کوئی اور تعداد';
D.ar.perOk = 'تم'; D.en.perOk = 'OK'; D.ur.perOk = 'ٹھیک';
D.ar.pmWait = 'لن يُحسب أي رقم قبل جوابك.'; D.en.pmWait = 'No figure is worked out before you answer.'; D.ur.pmWait = 'آپ کے جواب سے پہلے کوئی حساب نہیں ہوگا۔';
D.ar.perTitle = function (t) { return 'من العنوان: «' + t + '»'; }; D.en.perTitle = function (t) { return 'from the title: “' + t + '”'; }; D.ur.perTitle = function (t) { return 'عنوان سے: «' + t + '»'; };
D.ar.readPerH = 'الفترات التي حُسبت بها المبيعات'; D.en.readPerH = 'The sales periods used'; D.ur.readPerH = 'فروخت کی مدتیں جن سے حساب ہوا';
var COLS = ['src', 'sku', 'name', 'cat', 'supplier', 'cost', 'price', 'qty', 'sold30', 'sold90', 'lastSale', 'lead'];
var NUMC = { cost: 1, price: 1, qty: 1, sold30: 1, sold90: 1, lead: 1 }, COUNTC = { sold30: 1, sold90: 1, lead: 1 };
var DEAD_OPTS = [30, 60, 90, 120, 180];
var PAGE = 200;
// the day the plan is worked out for (a test may fix it with window.SHOP_STOCK_TODAY = 'YYYY-MM-DD')
var today = (function () { var f = window.SHOP_STOCK_TODAY && String(window.SHOP_STOCK_TODAY).match(/^(\d{4})-(\d{2})-(\d{2})$/); return f ? new Date(+f[1], +f[2] - 1, +f[3], 12) : new Date(); })();
var closed = document.documentElement.getAttribute('data-own') === 'closed';
function freshSample(s) { return { items: E.sample(today), source: 'sample', files: [], settings: s || { deadDays: 90, safetyDays: 5, cycleDays: 7, budget: '', minMargin: 10 } }; }
var st = DK.load('draft', null);
if (!st || !st.items || !st.items.length || (closed && st.source === 'own')) st = freshSample(st && st.settings);
// a draft kept before the Urdu names existed: give its untouched sample names and categories their Urdu (matched by SKU)
(function () { var bySku = {}; E.sample(today).forEach(function (i) { bySku[i.sku] = i; });
  st.items.forEach(function (it) { var s0 = bySku[it.sku]; if (!s0 || st.source === 'own') return; ['name', 'cat'].forEach(function (f) { var v = it[f]; if (v && typeof v === 'object' && !v.ur && v.ar === s0[f].ar) it[f] = s0[f]; }); }); })();
// what this device remembers for the shop (only here, in this browser): column mapping per file layout, supplier per code, lead time per supplier
var mem = DK.load('memory', null) || { maps: {}, sup: {}, lead: {} }; mem.units = mem.units || {}; mem.months = mem.months || {}; mem.shape = mem.shape || {}; mem.blocks = mem.blocks || {};
function saveMem() { DK.save('memory', mem); }
var ui = { tab: 'reorder', q: '', cat: '', status: '', sort: 'prio', pending: null, shown: PAGE };
var R = null, nextId = 1000;
function L() { return DK.lang; }
function nm(v) { return E.label(v, L()); }
function setVals() { var s = st.settings; $('#safety').value = s.safetyDays; $('#cycle').value = s.cycleDays; $('#budget').value = s.budget || ''; $('#minMargin').value = s.minMargin; }
function setting(v, def) { var r = DK.readTyped(v); return r.value === null || r.value === undefined ? def : r.value; }
function settings() { var s = st.settings; return { deadDays: s.deadDays, safetyDays: setting(s.safetyDays, 5), cycleDays: setting(s.cycleDays, 7), budget: setting(s.budget, 0), minMargin: setting(s.minMargin, 10) / 100, supLead: mem.lead, trialRest: st.source === 'own' ? st.trialRest || 0 : 0 }; }
function persist() { DK.save('draft', st); }
function compute() { R = E.analyze(st.items, settings(), st.source === 'own' ? asOfDay() : today); }
function cover(c) { if (c === null || c === undefined) return DK.t('never'); if (!isFinite(c)) return DK.t('never'); if (c < 1) return DK.t('under1'); if (c > 365) return DK.t('overYear'); return E.daysText(Math.floor(c), L()); }
function money0(x) { return x === null || x === undefined ? '—' : DK.money(Math.round(x)); }
function pill(status) { var tone = { out: 'bad', risk: 'bad', reorder: 'warn', ok: 'good', slow: 'info', dead: 'dead', unknown: 'mut', unread: 'bad' }[status]; return '<span class="pill ' + tone + '">' + DK.esc(DK.t('st_' + status)) + '</span>'; }
function inputs(kind) { return E.claimInputs(R, L(), E.NEED[kind]); }

/* ---------- drawing ---------- */
function drawHero() {
  var t = R.totals;
  $('#pulseBig').textContent = DK.money(t.slowCash);
  $('#pulseSub').textContent = DK.t('pulseSub', DK.money(t.deadCost), DK.money(t.excessCost));
  var parts = [['ok', 'ok'], ['reorder', 'reorder'], ['risk', 'risk'], ['slow', 'slow'], ['dead', 'dead']].map(function (p) {
    var v = t.byStatus.filter(function (b) { return b.status === p[0] || (p[0] === 'risk' && b.status === 'out'); }).reduce(function (a, b) { return a + b.stockCost; }, 0);
    return { k: p[0], v: v };
  });
  var tot = parts.reduce(function (a, p) { return a + p.v; }, 0) || 1;
  $('#pulseBar').innerHTML = parts.filter(function (p) { return p.v > 0; }).map(function (p) { return '<i class="c-' + p.k + '" style="width:' + (p.v / tot * 100).toFixed(2) + '%"></i>'; }).join('');
  $('#pulseBar').setAttribute('aria-label', parts.map(function (p) { return DK.t('st_' + p.k) + ' ' + DK.money(p.v); }).join('، '));
  $('#pulseLegend').innerHTML = parts.filter(function (p) { return p.v > 0; }).map(function (p) { return '<li><i class="c-' + p.k + '"></i>' + DK.esc(DK.t('st_' + p.k)) + ' <b>' + DK.esc(DK.pct(p.v / tot, 0)) + '</b></li>'; }).join('');
  /* the whole order list, the same items and cost as the «اطلب الآن» tab under it (owner's product check 2026-12-23: it showed the first 5 only) */
  $('#duo1').textContent = DK.money(t.reorderCost);
  $('#duo1s').textContent = R.reorder.length ? R.reorder.length + ' ' + DK.t('k_items', R.reorder.length) : '—';
  $('#duo2').textContent = DK.money(t.clearCash);
  $('#duo2s').textContent = t.deadCount ? t.deadCount + ' ' + DK.t('k_items', t.deadCount) : '—';
  var own = st.source === 'own';
  $$('[data-sample]').forEach(function (el) { el.hidden = own; });
  $('#srcPill').hidden = !own; if (own) $('#srcPill').textContent = DK.t('srcPill', (st.files || []).join('، '));
}
function kpi(label, value, sub, cls) { return '<div class="kpi"><span>' + DK.esc(label) + '</span><b class="num" data-fig="kpi">' + value + '</b><i class="' + (cls || '') + '">' + DK.esc(sub) + '</i></div>'; }
function drawKpis() {
  var t = R.totals;
  $('#kpis').innerHTML = [
    kpi(DK.t('k_cost'), DK.esc(DK.money(t.stockCost)), t.count + ' ' + DK.t('k_items', t.count)),
    kpi(DK.t('k_retail'), DK.esc(DK.money(t.stockRetail)), DK.t('k_retailS', DK.money(t.potential)), 'up'),
    kpi(DK.t('k_margin'), DK.esc(t.margin === null ? '—' : DK.pct(t.margin, 0)), t.margin === null ? '' : DK.t('k_marginP', DK.money(t.profit90))),
    kpi(DK.t('k_slow'), DK.esc(DK.money(t.slowCash)), DK.t('k_slowS', DK.pct(t.slowCash / (t.stockCost || 1), 0)), t.slowCash / (t.stockCost || 1) > 0.15 ? 'down' : ''),
    kpi(DK.t('k_re'), DK.esc(DK.fmt(t.reorderCount)) + ' <small>' + DK.esc(DK.t('k_items', t.reorderCount)) + '</small>', DK.t('k_reS', DK.money(t.reorderCost))),
    kpi(DK.t('k_risk'), DK.esc(DK.fmt(t.riskCount)) + ' <small>' + DK.esc(DK.t('k_items', t.riskCount)) + '</small>', t.riskCount || t.lostWeek ? (t.lostWeek ? DK.t('k_riskS', money0(t.lostWeek)) : '') : DK.t('k_riskOk', inputs('risk')), t.riskCount ? 'down' : 'up')
  ].join('');
}
function drawAnalyst() {
  var r = E.insights(R, L()), t = R.totals;
  DK.analyst($('#ai'), r);
  $('#moreIns').innerHTML = r.more.map(function (i) { return '<li class="' + DK.esc(i.tone) + '"><span class="dot" aria-hidden="true"></span><b>' + DK.esc(i.title) + '</b><p>' + DK.esc(i.body) + '</p>' + (i.action ? '<span class="act">' + DK.esc(i.action) + '</span>' : '') + '</li>'; }).join('');
  $('#moreFacts').textContent = (t.turnDays ? [DK.t('k_turn', DK.fmt(Math.round(t.turnDays)))] : []).concat(t.gmroi === null ? [] : [DK.t('k_marginS', DK.fmt(t.gmroi, 1))]).join(' · ');
}
function drawPlan() {
  var pos = E.purchaseOrders(R);
  $('#tab-reorder').textContent = DK.t('tabReorder', R.reorder.length);
  $('#tab-clear').textContent = DK.t('tabClear', R.dead.length);
  $('#tab-price').textContent = DK.t('tabPrice', R.pricing.length);
  $('#tab-over').textContent = DK.t('tabOver', R.over.length);
  $('#tab-po').textContent = DK.t('tabPo', pos.length);
  $$('#planTabs [role=tab]').forEach(function (b) { b.setAttribute('aria-selected', String(b.getAttribute('data-tab') === ui.tab)); b.tabIndex = b.getAttribute('data-tab') === ui.tab ? 0 : -1; });
  $('#pane').setAttribute('aria-labelledby', 'tab-' + ui.tab);
  $('#planAsOf').textContent = DK.t('asOf', R.asOf);
  var h = '', e = DK.esc, money = DK.money, budget = settings().budget > 0, many = R.branches.length > 1;
  var src = function (i) { return i.row ? '<span class="muted src">' + e(DK.t('th_src')) + ' ' + e(E.srcOf(i)) + '</span>' : ''; };
  if (ui.tab === 'reorder') {
    if (!R.reorder.length) h = '<p class="plan-empty">' + e(DK.t('noReorder', inputs('reorder'))) + '</p>';
    else h = '<div class="rtw"><table class="tbl rt"><thead><tr><th>' + e(DK.t('thItem')) + '</th><th class="n">' + e(DK.t('thHave')) + '</th><th class="n">' + e(DK.t('thCover')) + '</th><th class="n">' + e(DK.t('thOrder')) + '</th><th class="n">' + e(DK.t('thCost')) + '</th>' + (budget ? '<th class="n">' + e(DK.t('thFund')) + '</th>' : '') + '</tr></thead><tbody>' +
      R.reorder.slice(0, 300).map(function (i) { return '<tr class="' + (i.status === 'risk' || i.status === 'out' ? 'bad' : '') + '"><td class="nm"><b dir="auto">' + e(nm(i.name)) + '</b><br>' + pill(i.status) + ' ' + src(i) + '</td><td class="n">' + DK.fmt(i.qty) + '</td><td class="n">' + e(cover(i.cover)) + '</td><td class="n"><b>' + DK.fmt(i.orderQty) + '</b></td><td class="n">' + e(money0(i.orderCost)) + '</td>' + (budget ? '<td class="n">' + DK.fmt(i.fundQty) + '</td>' : '') + '</tr>'; }).join('') +
      '</tbody><tfoot><tr><td class="nm">' + e(DK.t('totalRow')) + '</td><td></td><td></td><td></td><td class="n" data-fig="reorder-total">' + e(money0(R.totals.reorderCost)) + '</td>' + (budget ? '<td class="n">' + e(money0(R.totals.fundedCost)) + '</td>' : '') + '</tr></tfoot></table></div>';
  } else if (ui.tab === 'clear') {
    if (!R.dead.length) h = '<p class="plan-empty">' + e(DK.t('noDead', inputs('dead'))) + '</p>';
    else h = '<div class="rtw"><table class="tbl rt"><thead><tr><th>' + e(DK.t('thItem')) + '</th><th class="n">' + e(DK.t('thDays')) + '</th><th class="n">' + e(DK.t('thTied')) + '</th><th class="n">' + e(DK.t('thCut')) + '</th><th class="n">' + e(DK.t('thNew')) + '</th><th class="n">' + e(DK.t('thBack')) + '</th></tr></thead><tbody>' +
      R.dead.slice(0, 300).map(function (i) { var c = i.clear; return '<tr><td class="nm"><b dir="auto">' + e(nm(i.name)) + '</b><br><span class="muted">' + DK.fmt(i.qty) + (i.price !== null ? ' × ' + e(money(i.price, Math.round(i.price) === i.price ? 0 : 2)) : '') + '</span> ' + src(i) + (E.clearNote(i, L()) ? '<span class="cnote" dir="auto">' + e(E.clearNote(i, L())) + '</span>' : '') + '</td><td class="n">' + (i.daysPlus ? '+' : '') + e(E.daysText(i.daysPlus ? i.daysSince - 1 : i.daysSince, L())) + '</td><td class="n">' + e(money0(i.stockCost)) + '</td><td class="n"><b>' + e(c && c.pct > 0 ? DK.pct(c.pct, 0) : '—') + '</b></td><td class="n">' + e(c ? money(c.price, Math.round(c.price) === c.price ? 0 : 2) : '—') + '</td><td class="n">' + e(c ? money0(c.cashBack) : '—') + '</td></tr>'; }).join('') +
      '</tbody><tfoot><tr><td class="nm">' + e(DK.t('totalRow')) + '</td><td></td><td class="n" data-fig="dead-total">' + e(money0(R.totals.deadCost)) + '</td><td></td><td></td><td class="n" data-fig="clear-cash">' + e(money0(R.totals.clearCash)) + '</td></tr></tfoot></table></div>';
  } else if (ui.tab === 'price') {
    if (!R.pricing.length) h = '<p class="plan-empty">' + e(DK.t('noPrice', E.claimInputs(R, L(), E.NEED.price))) + '</p>';
    else h = '<div class="rtw"><table class="tbl rt"><thead><tr><th>' + e(DK.t('thItem')) + '</th><th class="n">' + e(DK.t('thCost')) + '</th><th class="n">' + e(DK.t('thPrice')) + '</th><th class="n">' + e(DK.t('thMargin')) + '</th><th class="n">' + e(DK.t('thFix')) + '</th><th class="n">' + e(DK.t('thGain')) + '</th></tr></thead><tbody>' +
      R.pricing.slice(0, 300).map(function (i) { return '<tr class="' + (i.belowCost ? 'bad' : '') + '"><td class="nm"><b dir="auto">' + e(nm(i.name)) + '</b> ' + src(i) + '</td><td class="n">' + e(money(i.cost, 2)) + '</td><td class="n">' + e(money(i.price, 2)) + '</td><td class="n">' + e(DK.pct(i.marginPct, 0)) + '</td><td class="n"><b>' + e(i.fixPrice ? money(i.fixPrice, 2) : '—') + '</b></td><td class="n">' + e(money0(i.fixGain)) + '</td></tr>'; }).join('') + '</tbody></table></div>';
  } else if (ui.tab === 'over') {
    if (!R.over.length) h = '<p class="plan-empty">' + e(DK.t('noOver', inputs('reorder'))) + '</p>';
    else h = '<p class="note">' + e(DK.t('overNote')) + '</p><div class="rtw"><table class="tbl rt"><thead><tr><th>' + e(DK.t('thItem')) + '</th><th class="n">' + e(DK.t('thHave')) + '</th><th class="n">' + e(DK.t('thDaily')) + '</th><th class="n">' + e(DK.t('thNeed')) + '</th><th class="n">' + e(DK.t('thOver')) + '</th><th class="n">' + e(DK.t('thOverCost')) + '</th></tr></thead><tbody>' +
      R.over.slice(0, 300).map(function (i) { return '<tr><td class="nm"><b dir="auto">' + e(nm(i.name)) + '</b> ' + src(i) + '</td><td class="n">' + DK.fmt(i.qty) + '</td><td class="n">' + DK.fmt(i.daily, i.daily < 10 ? 2 : 0) + '</td><td class="n">' + DK.fmt(i.qty - i.excessQty) + '</td><td class="n"><b>' + DK.fmt(i.excessQty) + '</b></td><td class="n">' + e(i.excessCost === null ? '—' : money(i.excessCost, 2)) + '</td></tr>'; }).join('') +
      '</tbody><tfoot><tr><td class="nm">' + e(DK.t('totalRow')) + '</td><td></td><td></td><td></td><td></td><td class="n" data-fig="over-total">' + e(money(R.totals.excessCost, 2)) + '</td></tr></tfoot></table></div>';
  } else {
    if (!pos.length) h = '<p class="plan-empty">' + e(DK.t('noReorder', inputs('reorder'))) + '</p>';
    else h = '<p class="note">' + e(DK.t('poNote')) + '</p>' + pos.map(function (g) {
      var bs = many ? g.branches : [];
      return '<h3 class="mini">' + (g.supplier ? '<bdi>' + e(g.supplier) + '</bdi>' : e(DK.t('poNoSup'))) + ' · <span data-fig="po-total">' + e(money0(g.value)) + '</span></h3><div class="rtw"><table class="tbl rt"><thead><tr><th>' + e(DK.t('thItem')) + '</th>' + bs.map(function (b) { return '<th class="n" data-raw>' + e(b) + '</th>'; }).join('') + '<th class="n">' + e(DK.t('thOrder')) + '</th><th class="n">' + e(DK.t('thUnit')) + '</th><th class="n">' + e(DK.t('thValue')) + '</th></tr></thead><tbody>' +
        g.lines.slice(0, 200).map(function (ln) { return '<tr><td class="nm"><b dir="auto">' + e(nm(ln.name)) + '</b>' + (ln.sku ? '<br><span class="muted">' + e(ln.sku) + '</span>' : '') + '</td>' + bs.map(function (b) { return '<td class="n">' + DK.fmt(ln.byBranch[b] || 0) + '</td>'; }).join('') + '<td class="n"><b>' + DK.fmt(ln.qty) + '</b></td><td class="n">' + e(ln.unitCost === null ? '—' : money(ln.unitCost, Math.round(ln.unitCost) === ln.unitCost ? 0 : 2)) + '</td><td class="n">' + e(money0(ln.value)) + '</td></tr>'; }).join('') + '</tbody></table></div>';
    }).join('');
  }
  $('#pane').innerHTML = h;
  labelCells($('#pane')); fitTables('#pane table.rt');
}
/** Copies each column's name onto its cells (data-l), so a table shown as cards names every value. */
function labelCells(root) {
  root.querySelectorAll('table.rt').forEach(function (t) {
    var heads = Array.prototype.map.call(t.querySelectorAll('thead th'), function (th) { return th.textContent.trim(); });
    t.querySelectorAll('tbody tr, tfoot tr').forEach(function (tr) { Array.prototype.forEach.call(tr.children, function (td, k) { if (!td.hasAttribute('data-l') && heads[k] && !td.classList.contains('nm')) td.setAttribute('data-l', heads[k]); }); });
  });
}
/** A table that is wider than its box is shown as cards (one per row); measured again when the screen changes. A long table is
    first measured on a copy of its first rows (a 200-row table laid out twice made the plan 2 s slower); when that copy fits, the
    real table is measured too, so a wider row further down still turns it into cards. */
function fitTables(sel) {
  $$(sel || 'table.rt, #itemsTbl').forEach(function (t) {
    var box = t.parentElement, bw = box.clientWidth, rows = t.tBodies[0] ? t.tBodies[0].rows : [];
    var wide = function (el) { return el.scrollWidth > bw + 1 || el.getBoundingClientRect().width > box.getBoundingClientRect().width + 1; };
    var cards = false;
    if (rows.length > 12) {
      var c = t.cloneNode(false); c.classList.remove('cards'); c.style.position = 'absolute'; c.style.visibility = 'hidden'; c.style.insetInlineStart = '0'; c.style.top = '0';
      if (t.tHead) c.appendChild(t.tHead.cloneNode(true));
      var tb = document.createElement('tbody'); for (var k = 0; k < 8; k++) tb.appendChild(rows[k].cloneNode(true)); c.appendChild(tb);
      if (t.tFoot) c.appendChild(t.tFoot.cloneNode(true));
      box.appendChild(c); cards = c.scrollWidth > bw + 1; box.removeChild(c);
    }
    if (!cards) { t.classList.remove('cards'); box.classList.remove('has-cards'); cards = wide(t); }
    t.classList.toggle('cards', cards); box.classList.toggle('has-cards', cards);
  });
}
var fitT; window.addEventListener('resize', function () { clearTimeout(fitT); fitT = setTimeout(function () { fitTables(); }, 120); });
function drawCats() {
  var cs = R.cats.filter(function (c) { return c.stockCost > 0 && c.gmroi !== null; });
  var best = cs.length ? cs[0].key : null;
  DK.barList($('#catBars'), cs.map(function (c) { return { label: nm(c.label) || '—', value: Math.max(0, c.gmroi || 0), tone: c.key === best ? 'on' : (c.gmroi !== null && c.gmroi < 1 ? 'bad' : '') }; }), function (v) { return DK.t('perRiyal', DK.fmt(v, 1)); });
  var tp = R.abc.reduce(function (a, g) { return a + g.profit; }, 0) || 1;
  DK.donut($('#abcDonut'), R.abc.map(function (g) { return { label: g.g, value: g.profit, color: { A: '#2ED3C6', B: '#7FB2FF', C: '#4E7BA6' }[g.g] }; }), DK.pct((R.abc[0].profit) / tp, 0));
  $('#abcList').innerHTML = R.abc.map(function (g) { return '<li><i class="c-' + g.g + '"></i><b><bdi>' + DK.esc(DK.t('abcG')) + ' ' + g.g + '</bdi> · ' + DK.esc(DK.t('abcLine', g.count + ' ' + DK.t('k_items', g.count), DK.pct(g.profit / tp, 0))) + '</b><span>' + DK.esc(DK.t('abc' + g.g + 'd')) + '</span></li>'; }).join('');
}
/* what was read from the buyer's file: the read line, every problem with its rows, what was checked and what was not */
function probsHtml(lines) {
  if (!lines.length) return '';
  return '<h3 class="mini">' + DK.esc(DK.t('probsH', lines.length)) + '</h3><ul class="probs">' + lines.map(function (x) { return '<li class="' + x.tone + '" data-kind="' + x.kind + '"><span class="dot" aria-hidden="true"></span><span dir="auto">' + DK.esc(x.text) + '</span></li>'; }).join('') + '</ul>';
}
function drawRead() {
  var own = st.source === 'own', card = $('#readCard');
  document.body.classList.toggle('own', own);
  card.hidden = !own; if (!own) return;
  $('#planNote').innerHTML = leadNoteHtml(st.read && st.read.units);
  DK.readCheck($('#readRc'), { rows: R.totals.count, total: R.totals.stockCost, totalLabel: DK.t('rcLabel'), fmtTotal: function (v) { return DK.money(v); }, confirmed: true, checks: DK.t('chk'), notChecked: DK.t('notChk'), template: 'template.xlsx' });
  $$('#readRc .dk-rc-total p').forEach(function (x) { x.setAttribute('data-fig', 'read-total'); });
  var rd = st.read || {}, ad = dayText(asOfDay());
  var perH = (rd.periods || []).map(function (x) { return '<li data-fig="period">' + rawIn(DK.t('perLine', '\u0001', E.daysText(x.days, L()), ad), x.column) + '</li>'; }).join('') + (rd.months || []).map(function (m) { var lab = m.run > 1 ? E.monthLabel(m.from, L()) + ' – ' + E.monthLabel(m.to, L()) : E.monthLabel(m.to, L()); return '<li data-fig="period">' + rawIn(DK.t('perMonth', '\u0001', lab), (m.names || []).join('، ')) + '</li>'; }).join('');
  var leftH = (rd.left || []).map(function (o) { return '<li>' + rawIn(DK.t('leftLine', { title: o.title ? '\u0001' : '', sheet: '\u0002', file: o.file, first: o.first, last: o.last, chosen: o.chosen }), o.title || '', o.sheet) + '</li>'; }).join('');
  $('#readProbs').innerHTML = (perH ? '<p class="mini">' + DK.esc(DK.t('readPerH')) + '</p><ul class="mini-list">' + perH + '</ul>' : '') + (leftH ? '<div class="left-box"><p class="mini">' + DK.esc(DK.t('leftH')) + '</p><ul class="mini-list">' + leftH + '</ul></div>' : '') + probsHtml(E.problemLines(R, st.read || null, L())) + (st.trialRest ? '<p class="note">' + DK.esc(DK.t('rcTrial', R.totals.count + R.totals.unreadCount + st.trialRest, R.totals.count + R.totals.unreadCount)) + '</p>' : '');
}
function drawSup() {
  var by = {};
  R.read.forEach(function (i) { if (!i.supplier) return; var s = by[i.supplier] = by[i.supplier] || { name: i.supplier, n: 0 }; s.n++; });
  var pos = {}; E.purchaseOrders(R).forEach(function (g) { pos[g.supplier] = g.value; });
  var list = Object.keys(by).sort().map(function (k) { return by[k]; });
  $('#supList').innerHTML = list.length ? list.slice(0, 60).map(function (s) {
    return '<li><b dir="auto">' + DK.esc(s.name) + '</b><span class="muted">' + DK.esc(DK.t('supItems', s.n)) + (pos[s.name] ? ' · ' + DK.esc(DK.t('supOrder')) + ' ' + DK.esc(money0(pos[s.name])) : '') + '</span><label class="field sm"><span class="vh">' + DK.esc(DK.t('supLead') + ' · ' + s.name) + '</span><input inputmode="numeric" data-sup="' + DK.esc(s.name) + '" value="' + DK.esc(mem.lead[s.name] || '') + '" placeholder="' + DK.esc(String(R.settings.defaultLead)) + '"' + (closed ? ' disabled' : '') + '><span>' + DK.esc(DK.t('days')) + '</span></label></li>';
  }).join('') : '<li class="muted">' + DK.esc(DK.t('supNone')) + '</li>';
}

/* ---------- items table ---------- */
var PRIO = { unread: -1, out: 0, risk: 1, reorder: 2, dead: 3, slow: 4, unknown: 5, ok: 6 };
function viewItems() {
  var q = DK.norm(ui.q), byId = {};
  R.items.forEach(function (i) { byId[i.id] = i; });
  var list = st.items.map(function (raw) { return byId[raw.id]; }).filter(function (i) {
    if (!i) return false;
    if (q && DK.norm(nm(i.name) + ' ' + i.sku + ' ' + nm(i.cat) + ' ' + i.supplier).indexOf(q) < 0) return false;
    if (ui.cat && E.catKey(i.cat) !== ui.cat) return false;
    if (ui.status && i.status !== ui.status && !(ui.status === 'risk' && i.status === 'out')) return false;
    return true;
  });
  var s = ui.sort, row = function (a, b) { return (a.row || 0) - (b.row || 0); };
  if (s === 'prio') list.sort(function (a, b) { return PRIO[a.status] - PRIO[b.status] || (b.stockCost || 0) - (a.stockCost || 0) || row(a, b); });
  else if (s === 'name') list.sort(function (a, b) { return nm(a.name).localeCompare(nm(b.name), L()) || row(a, b); });
  else if (s === 'value') list.sort(function (a, b) { return (b.stockCost || 0) - (a.stockCost || 0) || row(a, b); });
  else if (s === 'profit') list.sort(function (a, b) { return (b.profit90 || 0) - (a.profit90 || 0) || row(a, b); });
  else if (s === 'days') list.sort(function (a, b) { return (b.daysSince === null || b.daysSince === undefined ? -1 : b.daysSince) - (a.daysSince === null || a.daysSince === undefined ? -1 : a.daysSince) || row(a, b); });
  else if (s === 'row') list.sort(row);
  return list;
}
function drawFilters() {
  var cats = R.cats.map(function (c) { return [c.key, nm(c.label) || '—']; }).sort(function (a, b) { return a[1].localeCompare(b[1], L()); });
  $('#catF').innerHTML = '<option value="">' + DK.esc(DK.t('all')) + '</option>' + cats.map(function (c) { return '<option value="' + DK.esc(c[0]) + '"' + (c[0] === ui.cat ? ' selected' : '') + '>' + DK.esc(c[1]) + '</option>'; }).join('');
  if (ui.cat && !cats.some(function (c) { return c[0] === ui.cat; })) ui.cat = '';
  $('#stF').innerHTML = ['', 'unread', 'risk', 'reorder', 'dead', 'slow', 'unknown', 'ok'].map(function (k) { return '<option value="' + k + '"' + (k === ui.status ? ' selected' : '') + '>' + DK.esc(k ? DK.t('st_' + k) : DK.t('all')) + '</option>'; }).join('');
  $('#sortF').innerHTML = [['prio', 'sortPrio'], ['value', 'sortValue'], ['profit', 'sortProfit'], ['days', 'sortDays'], ['name', 'sortName']].concat(st.source === 'own' ? [['row', 'th_src']] : []).map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === ui.sort ? ' selected' : '') + '>' + DK.esc(DK.t(o[1])) + '</option>'; }).join('');
}
function drawTable() {
  var e = DK.esc, own = st.source === 'own', cols = own ? COLS : COLS.slice(1);
  $('#itemsTbl thead').innerHTML = '<tr>' + cols.concat(['status', 'del']).map(function (c) { return '<th class="' + (NUMC[c] ? 'n' : '') + '">' + e(DK.t('th_' + c)) + '</th>'; }).join('') + '</tr>';
  var all = viewItems(), list = all.slice(0, ui.shown);
  $('#itemsTbl tbody').innerHTML = list.map(function (i) {
    var raw = rawById(i.id), name = nm(raw.name) || '';
    return '<tr data-id="' + e(i.id) + '">' + cols.map(function (c) {
      if (c === 'src') return '<td class="muted src" data-raw data-l="' + e(DK.t('th_src')) + '">' + e(E.srcOf(i)) + '</td>';
      var v = raw[c], bad = false, label = DK.t('th_' + c) + (name ? ' · ' + name : '');
      if (c === 'name' || c === 'cat') v = nm(v);
      if (NUMC[c] && (v === null || v === undefined) && raw.raw && raw.raw[c] !== undefined) { v = raw.raw[c]; bad = true; }
      if (NUMC[c] && typeof v === 'string' && v.trim() !== '') bad = true;
      if (v === null || v === undefined) v = '';
      var cls = { sku: 'w-sku', name: '', cat: 'w-cat', supplier: 'w-cat', lastSale: 'w-date', lead: 'w-sm', sold30: 'w-sm', sold90: 'w-sm' }[c];
      if (cls === undefined) cls = 'w-num';
      var type = c === 'lastSale' ? 'date' : 'text', im = NUMC[c] ? ' inputmode="decimal"' : '';
      return '<td class="c-' + c + (c === 'name' ? ' nm' : '') + '" data-l="' + e(DK.t('th_' + c)) + '"><input class="cell ' + cls + (bad ? ' bad' : '') + '" type="' + type + '"' + im + ' data-f="' + c + '"' + (c === 'name' || c === 'cat' || c === 'supplier' ? ' dir="auto"' : '') + ' value="' + e(v) + '" aria-label="' + e(label) + '"' + (bad ? ' aria-invalid="true" title="' + e(DK.t('cellBad')) + '"' : '') + (c === 'cat' ? ' list="catList"' : '') + '></td>';
    }).join('') + '<td class="calc" data-c="status"></td><td class="del-c"><button type="button" class="del" data-del="' + e(i.id) + '" aria-label="' + e(DK.t('del', name)) + '">×</button></td></tr>';
  }).join('');
  $('#moreRows').hidden = all.length <= list.length; if (all.length > list.length) $('#moreRows').textContent = DK.t('showMore', Math.min(PAGE, all.length - list.length));
  var dl = $('#catList'); if (!dl) { dl = document.createElement('datalist'); dl.id = 'catList'; document.body.appendChild(dl); }
  dl.innerHTML = R.cats.slice(0, 200).map(function (c) { return '<option value="' + e(nm(c.label)) + '">'; }).join('');
  updateCalc(); fitTables('#itemsTbl');
}
function updateCalc() {
  var byId = {}; R.items.forEach(function (i) { byId[i.id] = i; });
  $$('#itemsTbl tbody tr').forEach(function (tr) {
    var i = byId[tr.getAttribute('data-id')]; if (!i) return;
    var sub = i.unread ? i.unread.map(function (w) { return DK.t('r_' + w); }).join('، ') : (i.status === 'unknown' ? '' : DK.t('lasts', cover(i.cover)));
    tr.querySelector('[data-c=status]').innerHTML = pill(i.status) + (i.abc ? '<span class="abcb" title="ABC">' + i.abc + '</span>' : '') + (sub ? '<span class="sub2">' + DK.esc(sub) + '</span>' : '');
    tr.className = i.status === 'risk' || i.status === 'out' || i.status === 'unread' ? 'bad' : '';
  });
  var shown = $$('#itemsTbl tbody tr').length;
  $('#itemsCount').textContent = DK.t('itemsCount', shown, st.items.length);
}
var idx = null;
// the index is rebuilt for a new list too (a second file of the same length once left the table pointing at the first file's rows)
function rawById(id) { if (!idx || idx.n !== st.items.length || idx.a !== st.items) { idx = { n: st.items.length, a: st.items, m: {} }; st.items.forEach(function (it) { idx.m[it.id] = it; }); } return idx.m[id] || null; }

/* ---------- the whole page ---------- */
function drawSeg() {
  $('#deadSeg').innerHTML = DEAD_OPTS.map(function (n) { return '<button type="button" data-dead="' + n + '" aria-pressed="' + (st.settings.deadDays === n) + '">' + DK.esc(DK.t('seg', n)) + '</button>'; }).join('');
}
function drawAll(withTable) {
  compute(); drawHero(); drawRead(); drawKpis(); drawAnalyst(); drawPlan(); drawCats(); drawSup();
  if (withTable) { drawFilters(); drawTable(); } else updateCalc();
  expose();
}
var tmr;
function soon() { clearTimeout(tmr); tmr = setTimeout(function () { drawAll(false); persist(); }, 160); }

/* ---------- events ---------- */
$('#deadSeg').addEventListener('click', function (ev) { var b = ev.target.closest('[data-dead]'); if (!b) return; st.settings.deadDays = +b.getAttribute('data-dead'); drawSeg(); drawAll(false); persist(); });
[['safety', 'safetyDays'], ['cycle', 'cycleDays'], ['budget', 'budget'], ['minMargin', 'minMargin']].forEach(function (p) {
  $('#' + p[0]).addEventListener('input', function () { st.settings[p[1]] = this.value; soon(); });
});
$('#planTabs').addEventListener('click', function (ev) { var b = ev.target.closest('[data-tab]'); if (!b) return; ui.tab = b.getAttribute('data-tab'); drawPlan(); });
$('#planTabs').addEventListener('keydown', function (ev) {
  if (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') return;
  var tabs = ['reorder', 'clear', 'price', 'over', 'po'], k = tabs.indexOf(ui.tab), fwd = (ev.key === 'ArrowLeft') === DK.rtl();
  ui.tab = tabs[(k + (fwd ? 1 : -1) + tabs.length) % tabs.length]; drawPlan(); $('#tab-' + ui.tab).focus(); ev.preventDefault();
});
$('#q').addEventListener('input', function () { ui.q = this.value; ui.shown = PAGE; drawTable(); });
$('#catF').addEventListener('change', function () { ui.cat = this.value; ui.shown = PAGE; drawTable(); });
$('#stF').addEventListener('change', function () { ui.status = this.value; ui.shown = PAGE; drawTable(); });
$('#sortF').addEventListener('change', function () { ui.sort = this.value; drawTable(); });
$('#moreRows').addEventListener('click', function () { ui.shown += PAGE; drawTable(); });
$('#itemsTbl').addEventListener('input', function (ev) {
  var inp = ev.target.closest('input[data-f]'); if (!inp) return;
  var raw = rawById(inp.closest('tr').getAttribute('data-id')); if (!raw) return;
  var f = inp.getAttribute('data-f'), v = inp.value;
  if (NUMC[f]) {
    // one typed value, read by the kit's reader: a number, or kept as typed (a missing value, never 0) until it reads as one
    var r = DK.readTyped(v, { integer: !!COUNTC[f] });
    raw.raw = raw.raw || {}; delete raw.raw[f];
    raw[f] = r.value !== null && r.value !== undefined ? r.value : (String(v).trim() === '' ? null : String(v));
    inp.classList.toggle('bad', typeof raw[f] === 'string'); if (typeof raw[f] === 'string') { inp.setAttribute('aria-invalid', 'true'); inp.title = DK.t('cellBad'); } else { inp.removeAttribute('aria-invalid'); inp.removeAttribute('title'); }
  } else raw[f] = v === '' ? (f === 'lastSale' ? null : '') : v;
  if (f === 'supplier' && raw.sku && st.source === 'own') { if (v.trim()) mem.sup[raw.sku] = v.trim(); else delete mem.sup[raw.sku]; saveMem(); }
  soon();
});
$('#itemsTbl').addEventListener('change', function (ev) { if (ev.target.closest('input[data-f=supplier]')) drawSup(); });
$('#itemsTbl').addEventListener('click', function (ev) {
  var b = ev.target.closest('[data-del]'); if (!b) return;
  st.items = st.items.filter(function (i) { return i.id !== b.getAttribute('data-del'); });
  drawAll(true); persist(); DK.toast(DK.t('removed'));
});
$('#supList').addEventListener('input', function (ev) {
  var inp = ev.target.closest('input[data-sup]'); if (!inp) return;
  var r = DK.readTyped(inp.value, { integer: true }), s = inp.getAttribute('data-sup');
  if (r.value > 0) mem.lead[s] = r.value; else delete mem.lead[s];
  saveMem(); clearTimeout(tmr); tmr = setTimeout(function () { compute(); drawHero(); drawRead(); drawKpis(); drawAnalyst(); drawPlan(); updateCalc(); expose(); }, 200);
});
$('#supForget').addEventListener('click', function () { mem = { maps: {}, sup: {}, lead: {}, units: {}, months: {}, shape: {}, blocks: {} }; saveMem(); drawAll(false); DK.toast(DK.t('supForgot')); });
$('#addRow').addEventListener('click', function () {
  var cap = st.source === 'own' ? TRIAL_OWN : TRIAL_MAX;
  if (st.items.length >= cap && !DK.gate('limitOwn')) return;
  var id = 'n' + (nextId++) + Date.now().toString(36);
  st.items.unshift({ id: id, sku: '', name: DK.t('newItem'), cat: ui.cat ? (R.cats.filter(function (c) { return c.key === ui.cat; })[0] || {}).label || '' : '', supplier: '', cost: 0, price: 0, qty: 0, sold30: 0, sold90: 0, lastSale: null, lead: 7 });
  ui.q = ''; $('#q').value = ''; ui.status = '';
  drawAll(true); persist();
  var first = $('#itemsTbl tbody tr[data-id="' + id + '"] input[data-f=name]'); if (first) { first.focus(); first.select(); }
});
$('#resetSample').addEventListener('click', function () {
  st = freshSample(st.settings);
  ui.q = ''; ui.cat = ''; ui.status = ''; ui.shown = PAGE; $('#q').value = '';
  drawAll(true); persist();
});
$('#saveBtn').addEventListener('click', function () { if (DK.gate('save')) { DK.save('v-' + Date.now(), st); } });
$('#exportBtn').addEventListener('click', function () {
  if (!DK.gate('export')) return;
  var sn = E.sheetNames(L());
  DK.exportXlsx(DK.t('exportName') + '-' + R.asOf + '.xlsx', E.poSheets(R, L()).concat([
    { name: sn[0], rows: E.exportRows(R, 'reorder', L()) },
    { name: sn[1], rows: E.exportRows(R, 'dead', L()) },
    { name: sn[3], rows: E.exportRows(R, 'excess', L()) },
    { name: sn[2], rows: E.exportRows(R, 'all', L()) }]));
});
$('#printBtn').addEventListener('click', function () { if (DK.gate('print')) window.print(); });
$('#copyPlan').addEventListener('click', function () { DK.copy(E.planText(R, L())); });

/* ---------- the buyer's files: read, map, ask, check, then plan ---------- */
// Every row number shown to the buyer is the row number in their file (keepRows), read by the kit's DK.readFile.
function readBook(file) { return DK.readFile(file, { keepRows: true, fast: true }); } // the kit's reader: encodings, raw CSV cells, true row numbers
function branchName(f) { return String(f).replace(/\.[^.]+$/, '').trim() || f; }
/** A file's columns by kind (number, date, other): a saved mapping is reused only when the headings and this shape both match. */
function shapeOf(P) { return P.cols.map(function (c) { return c.blank ? '_' : c.type === 'number' ? 'n' : c.type === 'date' ? 'd' : 't'; }).join(''); }
function isoDay(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function dayText(d) { var s = isoDay(d); return (+s.slice(8, 10)) + ' ' + E.monthLabel(s, L()); }
function asOfDay() { var m = st.source === 'own' && st.asOf && String(st.asOf).match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? new Date(+m[1], +m[2] - 1, +m[3], 12) : today; }
function prepOf(P, branch) {
  var saved = mem.maps[P.sig], shapeOk = !!saved && mem.shape[P.sig] === shapeOf(P), map = Object.assign({}, P.map), conf = Object.assign({}, P.conf), fromMem = false;
  if (saved && shapeOk) { E.FIELDS.forEach(function (f) { if (saved[f] === undefined) return; var ci = saved[f] === null ? null : P.header.indexOf(saved[f]); if (saved[f] === null || ci >= 0) { map[f] = ci; conf[f] = 1; } }); fromMem = true; }
  // a column named after a calendar month is never offered as the 30- or 90-day sales: the read check deals with it (months rule)
  ['sold30', 'sold90'].forEach(function (f) { if (map[f] !== null && map[f] !== undefined && E.monthOf(P.header[map[f]], P.ctx)) { map[f] = null; conf[f] = 0; } });
  return { P: P, map: map, conf: conf, fromMem: fromMem, shapeOk: shapeOk, notReused: !!saved && !shapeOk, branch: branch, months: P.header.some(function (h) { return !!E.monthOf(h, P.ctx); }) };
}
function blkKey(tabs) { return tabs.map(function (t) { return t.P.sig + '@' + shapeOf(t.P); }).join('#'); }
function tabName(t, g) { return t.title || DK.t('blkT', g + 1); }
function onFiles(files) {
  if (closed || !files.length) return;
  var T0 = performance.now();
  Promise.all(Array.prototype.slice.call(files, 0, 12).map(readBook)).then(function (books) {
    var T1 = performance.now(), tabs = [], others = [];
    books.forEach(function (b) {
      var A = E.prepareAll(b.name, b.sheets);
      A.tables.forEach(function (t) { t.file = b.name; t.many = A.tables.length; tabs.push(t); });
      A.others.forEach(function (o) { o.file = books.length > 1 ? b.name : ''; others.push(o); });
    });
    if (!tabs.length) { DK.toast(DK.t('fileBad')); return; }
    var T2 = performance.now();
    ui.pending = { times: { file: Math.round(T1 - T0), prepare: Math.round(T2 - T1) }, tabs: tabs, others: others, blk: null, manual: {}, ans: { style: {}, order: {}, scaleOff: {}, merge: {}, manual: {}, unit: {}, unitFrom: {}, months: {} }, confirmed: null, asOf: today, multi: books.length > 1 };
    // more than one item table in a file (two branches in one sheet, a table per sheet): the buyer picks before anything is read
    if (tabs.some(function (t) { return t.many > 1; })) {
      var sv = mem.blocks[blkKey(tabs)];
      if (sv && sv.pick.every(function (g) { return g < tabs.length; })) { chooseTables(sv.pick, sv.mode, 'memory'); return; }
      ui.pending.preps = []; drawMap(); $('#mapBox').hidden = false; $('#mapBox').scrollIntoView({ block: 'nearest' });
      var c0 = $('#blkBox input'); if (c0) c0.focus();
      return;
    }
    chooseTables(tabs.map(function (t, g) { return g; }), 'each', null);
  }, function (err) { DK.toast(err.message); });
}
/** The tables the buyer picked become the files read (each a branch, or one list); every other table is named as left out. */
function chooseTables(pick, mode, by) {
  var p = ui.pending; p.blk = { pick: pick.slice(), mode: mode, by: by };
  var picked = p.tabs.filter(function (t, g) { return pick.indexOf(g) >= 0; });
  p.preps = picked.map(function (t) { var g = p.tabs.indexOf(t); return prepOf(t.P, t.many > 1 ? (p.multi ? branchName(t.file) + ' · ' : '') + tabName(t, g) : branchName(t.file)); });
  p.oneList = mode === 'one' && p.preps.length > 1;
  p.same = p.preps.every(function (x) { return x.P.sig === p.preps[0].P.sig; });
  p.left = p.tabs.filter(function (t, g) { return pick.indexOf(g) < 0; }).map(function (t) { return { title: t.title, sheet: t.sheet, first: t.first, last: t.last, rows: t.rows, file: p.multi ? t.file : '', chosen: false }; })
    .concat(p.others.map(function (o) { return Object.assign({}, o, { chosen: null }); }));
  p.ans = { style: {}, order: {}, scaleOff: {}, merge: {}, manual: {}, unit: {}, unitFrom: {}, months: {} }; p.manual = {}; p.cache = null; p.confirmed = null;
  // answers about units, periods and two-digit years given for a file with these columns and this shape before, kept with the mapping
  p.preps.forEach(function (x, idx) {
    if (!x.shapeOk) return;
    var su = mem.units[x.P.sig], tag = 'f' + idx + ':';
    if (su) x.P.header.forEach(function (h, ci) {
      if (su[h]) { p.ans.unit[tag + 'u' + ci] = su[h]; p.ans.unitFrom[tag + 'u' + ci] = 'memory'; }
      if (su['@y:' + h]) { p.ans.unit[tag + 'y' + ci] = su['@y:' + h]; p.ans.unitFrom[tag + 'y' + ci] = 'memory'; }
    });
    if (mem.months[x.P.sig]) p.ans.months[tag + 'mo'] = mem.months[x.P.sig];
  });
  drawMap(); $('#mapBox').hidden = false; $('#mapBox').scrollIntoView({ block: 'nearest' });
  var f0 = $('#mapGrid select'); if (f0 && !p.tabs.some(function (t) { return t.many > 1; })) f0.focus();
}
function exNames(P) { var map = P.map, o = []; for (var k = 0; k < P.body.length && o.length < 2; k++) { var v = map.name !== null && map.name !== undefined ? P.body[k].cells[map.name] : null; if (v !== null && v !== undefined && String(v).trim()) o.push(String(v).trim().slice(0, 24)); } return o.join('، '); }
function drawBlocks() {
  var p = ui.pending, e = DK.esc, box = $('#blkBox'), many = p.tabs.some(function (t) { return t.many > 1; });
  box.hidden = !many; if (!many) { box.innerHTML = ''; return; }
  if (p.blk) {
    var names = p.blk.pick.map(function (g) { return tabName(p.tabs[g], g); }).join('، ');
    box.innerHTML = '<p>' + rawIn(DK.t('blkDone', '\u0001', p.blk.mode === 'one' && p.blk.pick.length > 1), names) + (p.blk.by === 'memory' ? e(DK.t('blkMem')) : '') + ' <button type="button" class="sm" data-blk-change="1">' + e(DK.t('blkChange')) + '</button></p>';
    return;
  }
  box.innerHTML = '<p>' + e(DK.t('blkH', p.tabs.length)) + '</p><div class="blk-list">' + p.tabs.map(function (t, g) {
    return '<label class="blk-row"><input type="checkbox" data-blk="' + g + '" checked> <span>' + rawIn(DK.t('blkRow', { title: t.title ? '\u0001' : '', sheet: '\u0002', first: t.first, last: t.last, rows: t.rows, ex: exNames(t.P) ? '\u0003' : '' }), t.title || '', t.sheet).replace('\u0003', '<bdi data-raw>' + e(exNames(t.P)) + '</bdi>') + (p.multi ? ' · <bdi data-raw>' + e(t.file) + '</bdi>' : '') + '</span></label>';
  }).join('') + '</div><div class="row"><button type="button" class="sm" data-blk-mode="each">' + e(DK.t('blkEach')) + '</button><button type="button" class="sm" data-blk-mode="one">' + e(DK.t('blkOne')) + '</button></div><p class="note" id="blkNote">' + e(DK.t('blkLeftNote')) + '</p>';
}
$('#blkBox').addEventListener('click', function (ev) {
  var p = ui.pending; if (!p) return;
  var ch = ev.target.closest('button[data-blk-change]');
  if (ch) { p.blk = null; p.preps = []; p.C = null; p.ready = false; drawMap(); var c0 = $('#blkBox input'); if (c0) c0.focus(); return; }
  var b = ev.target.closest('button[data-blk-mode]'); if (!b) return;
  var pick = $$('#blkBox input[data-blk]').filter(function (x) { return x.checked; }).map(function (x) { return +x.getAttribute('data-blk'); });
  if (!pick.length) { $('#blkNote').textContent = DK.t('blkPickOne'); return; }
  chooseTables(pick, b.getAttribute('data-blk-mode'), 'buyer');
});

/** The sales periods and the file's date, shown again for every new file before the plan, each with a change; the confirm below covers them. */
function drawPeriods(C) {
  var p = ui.pending, e = DK.esc, box = $('#rcPer');
  var per = C ? C.periods || [] : [], mos = C ? C.months || [] : [];
  if (!per.length && !mos.length) { box.hidden = true; box.innerHTML = ''; return; }
  var day = dayText(p.asOf), by = DK.t('perBy');
  var h = '<p class="mini">' + e(DK.t('perH')) + '</p><p class="per-date"><label>' + e(DK.t('perDate')) + ' <input type="date" id="perDate" value="' + isoDay(p.asOf) + '" max="' + isoDay(today) + '"></label>' + (isoDay(p.asOf) === isoDay(today) ? ' <span class="note">(' + e(DK.t('perToday')) + ')</span>' : p.asOfFile ? ' <span class="note">(' + rawIn(DK.t('perFile', '\u0001'), p.asOfFile) + ')</span>' : '') + '</p><p class="note" id="perWarn"></p>';
  h += per.map(function (x) {
    var open = p.perOpen === x.key;
    return '<div class="per-row"><p data-fig="period">' + rawIn(DK.t('perLine', '\u0001', E.daysText(x.days, L()), day), x.column) + ' <span class="note">(' + e(by[x.by] || by.buyer) + ')</span> <button type="button" class="sm" data-per-open="' + e(x.key) + '">' + e(DK.t('perChange')) + '</button></p>' + (open ? perPicker(x.key) : '') + '</div>';
  }).join('');
  h += mos.map(function (m) { var lab = m.run > 1 ? E.monthLabel(m.from, L()) + ' – ' + E.monthLabel(m.to, L()) : E.monthLabel(m.to, L()); return '<p data-fig="period">' + rawIn(DK.t('perMonth', '\u0001', lab), m.names.join('، ')) + ' <span class="note">(' + e(by[m.by] || by.header) + ')</span></p>'; }).join('');
  box.innerHTML = h; box.hidden = false;
}
function perPicker(key) {
  var e = DK.esc, O = DK.t('scO');
  return '<div class="row per-pick" role="group" aria-label="' + e(DK.t('perPick')) + '">' + ['30', '60', '90'].map(function (op) { return '<button type="button" class="sm" data-per-key="' + e(key) + '" data-per-v="' + op + '">' + e(O[op]) + '</button>'; }).join('') + DK.daysField(key, O.days, DK.t('perOk'), O.days) + '<button type="button" class="sm" data-per-key="' + e(key) + '" data-per-v="month">' + e(O.month) + '</button></div>';
}
$('#rcPer').addEventListener('click', function (ev) {
  var p = ui.pending; if (!p) return;
  var o = ev.target.closest('button[data-per-open]'); if (o) { var k0 = o.getAttribute('data-per-open'); p.perOpen = p.perOpen === k0 ? null : k0; drawPeriods(p.C); return; }
  var b = ev.target.closest('button[data-per-key]'); if (b) { setUnitAns(b.getAttribute('data-per-key'), b.getAttribute('data-per-v')); return; }
  var d = ev.target.closest('button[data-rc-daysok]'); if (d) { var n = DK.daysValue(d); if (n) setUnitAns(d.getAttribute('data-rc-daysok'), String(n)); }
});
$('#rcPer').addEventListener('change', function (ev) {
  var p = ui.pending; if (!p || ev.target.id !== 'perDate') return;
  var m = String(ev.target.value).match(/^(\d{4})-(\d{2})-(\d{2})$/); if (!m) return;
  var d = new Date(+m[1], +m[2] - 1, +m[3], 12);
  if (d > today) { $('#perWarn').textContent = DK.t('perFuture'); ev.target.value = isoDay(p.asOf); return; }
  p.asOf = d; p.asOfFile = null; p.confirmed = null; p.cache = null; readPending();
});
function setUnitAns(key, v) { var p = ui.pending; p.ans.unit[key] = v; delete p.ans.unitFrom[key]; p.perOpen = null; p.confirmed = null; readPending(); }

(function () {
  var el = $('#drop'), input = el.querySelector('input[type=file]');
  el.addEventListener('click', function (e) { if (closed) return; if (e.target !== input) input.click(); });
  el.addEventListener('keydown', function (e) { if (closed) return; if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
  input.addEventListener('change', function () { if (input.files.length) onFiles(input.files); input.value = ''; });
  ['dragenter', 'dragover'].forEach(function (ev) { el.addEventListener(ev, function (e) { e.preventDefault(); if (!closed) el.classList.add('over'); }); });
  ['dragleave', 'drop'].forEach(function (ev) { el.addEventListener(ev, function (e) { e.preventDefault(); el.classList.remove('over'); }); });
  el.addEventListener('drop', function (e) { var f = e.dataTransfer && e.dataTransfer.files; if (f && f.length) onFiles(f); });
})();
function firstVal(P, ci) { if (ci === null || ci === undefined) return ''; for (var k = 0; k < P.body.length && k < 30; k++) { var v = P.body[k].cells[ci]; if (v !== null && v !== undefined && String(v).trim() !== '') return String(v); } return ''; }
function mapGrid(x, gi) {
  var e = DK.esc, P = x.P;
  return E.FIELDS.map(function (f) {
    var ci = x.map[f], conf = ui.pending.manual[gi + ':' + f] ? 'man' : (ci === null ? 'no' : x.fromMem ? 'saved' : (x.conf[f] >= 0.8 ? 'hi' : 'lo'));
    var tone = { hi: 'good', lo: 'warn', no: 'mut', man: 'info', saved: 'good' }[conf];
    var opts = '<option value="">' + e(DK.t('none')) + '</option>' + P.cols.filter(function (c) { return !c.blank; }).map(function (c) { return '<option value="' + c.i + '"' + (ci === c.i ? ' selected' : '') + '>' + e((c.name || '—') + ' · ' + c.letter) + '</option>'; }).join('');
    var ex = firstVal(P, ci);
    return '<label><span class="row"><span>' + e(DK.t('f_' + f)) + '</span><span class="pill ' + tone + '">' + e(DK.t('conf' + conf.charAt(0).toUpperCase() + conf.slice(1))) + '</span></span><div class="field"><select data-map="' + f + '" data-g="' + gi + '">' + opts + '</select></div><span class="ex" data-raw>' + (ex ? e(DK.t('ex') + ex) : '&nbsp;') + '</span></label>';
  }).join('');
}
function drawMap() {
  var p = ui.pending, e = DK.esc;
  drawBlocks();
  // v5: with more than one item table and none chosen yet, nothing else is read or shown
  if (!p.preps || !p.preps.length) { $('#mapInfo').textContent = ''; $('#mapWarn').textContent = ''; $('#mapGrid').innerHTML = ''; $('#rc').hidden = true; $('#rcMo').hidden = true; $('#rcPer').hidden = true; $('#rcProbs').innerHTML = ''; p.ready = false; expose(); return; }
  var groups = p.same ? [p.preps[0]] : p.preps;
  var n = p.preps.reduce(function (a, x) { return a + x.P.body.length; }, 0);
  $('#mapInfo').textContent = p.preps.length > 1 ? DK.t('mapInfoN', DK.fmt(n), p.preps.length) + (p.same ? ' ' + DK.t('mapSame', p.preps.length) : '') : DK.t('mapInfo', DK.fmt(n), { s: p.preps[0].P.sheet, f: p.preps[0].P.file });
  $('#mapGrid').innerHTML = groups.map(function (x, gi) { return (groups.length > 1 ? '<h3 class="mini" data-raw>' + e(x.P.file) + '</h3>' : '') + '<div class="map-grid">' + mapGrid(x, gi) + '</div>'; }).join('');
  readPending();
}
/** Reads the pending files with the current mapping and answers, and shows the read check: questions first, refusals, then the
    read line (rows and stock value) with every data problem and its rows. No figure of the plan appears before the buyer confirms. */
function readPending() {
  var p = ui.pending, e = DK.esc;
  var ok = p.preps.every(function (x) { return x.map.name !== null && x.map.qty !== null && (x.map.cost !== null || x.map.price !== null); });
  $('#mapWarn').textContent = !ok ? DK.t('needCols') : '';
  var holder = $('#rc'), probs = $('#rcProbs');
  if (!ok) { holder.hidden = true; holder.innerHTML = ''; probs.innerHTML = ''; p.ready = false; return; }
  var t0 = performance.now();
  if (!p.asOfSeen) { p.asOfSeen = true; var fd = null; p.preps.forEach(function (x) { var d0 = x.P.ctx && x.P.ctx.date; if (d0 && !fd) fd = d0; });
    if (fd) { var dd = new Date(+fd.iso.slice(0, 4), +fd.iso.slice(5, 7) - 1, +fd.iso.slice(8, 10), 12); if (dd <= today && (today - dd) / 864e5 <= 400) { p.asOf = dd; p.asOfFile = fd.raw; } } }
  var C = E.combine(p.preps.map(function (x) { return { P: x.P, map: x.map, branch: x.branch }; }), p.ans, { asOf: p.asOf || today, memory: mem, cache: p.cache || (p.cache = {}), oneList: !!p.oneList });
  p.C = C;
  // «no sales columns» only when it is true: the file has no sales column and no number column was left unasked
  var noSales = p.preps.some(function (x) { return x.map.sold30 === null && x.map.sold90 === null && !x.months; }) && !C.items.some(function (i) { return i.salesIn.s30 || i.salesIn.s90; });
  var scOpen = C.asks.some(function (a) { return a.kind === 'salesCol'; });
  var unreadS = (C.notes || []).filter(function (x) { return x.kind === 'salesUnread'; });
  if (noSales && !scOpen) $('#mapWarn').textContent = unreadS.length ? DK.t('mapSalesUnread', unreadS.map(function (x) { return x.column; }).join('، ')) : DK.t(C.spare.length ? 'mapNoSalesSaid' : 'mapMissSales');
  if (p.preps.some(function (x) { return x.notReused; })) $('#mapWarn').textContent = ($('#mapWarn').textContent ? $('#mapWarn').textContent + ' ' : '') + DK.t('mapNotReused');
  $('#rcPer').hidden = true;
  if (C.blocks.length) {
    holder.hidden = false; holder.classList.add('dk-rc');
    holder.innerHTML = C.blocks.map(function (b) { return '<p class="dk-rc-bad" role="alert">' + e(b.kind === 'sameWin' ? DK.t('blockWin', b.column, b.other) : DK.t('blockTwin', b.column, b.a, b.b)) + '</p>'; }).join('');
    probs.innerHTML = ''; p.ready = false; expose(); return;
  }
  // sales named after calendar months: asked in their own box (the kit's read check has no question of this kind); no figure meanwhile
  // and number columns not used when the file has no sales column: each named and asked (30 days, 90 days, one month, not sales)
  var OWN = { months: 1, salesCol: 1, yy: 1, pickMonth: 1 };
  var moAsks = C.asks.filter(function (a) { return OWN[a.kind]; }), rcAsks = C.asks.filter(function (a) { return !OWN[a.kind]; });
  var mo = $('#rcMo'), scs = moAsks.filter(function (a) { return a.kind === 'salesCol'; }), groups = [];
  scs.forEach(function (a) { if (groups.indexOf(a.group) < 0) groups.push(a.group); });
  mo.hidden = !moAsks.length;
  mo.innerHTML = moAsks.filter(function (a) { return a.kind === 'months'; }).map(function (q) {
    return '<div class="dk-rc-ask" role="group"><p>' + e(q.stale ? DK.t('moStale', q) : DK.t('moAsk', q)) + '</p><div class="row">' +
      (q.stale ? '<button type="button" class="sm" data-rc-style="mo-off" data-rc-key="' + e(q.key) + '">' + e(DK.t('moOffStale')) + '</button> <a href="template.xlsx" download>' + e(DK.t('rcTemplate')) + '</a>'
        : '<button type="button" class="sm" data-rc-style="mo-yes" data-rc-key="' + e(q.key) + '">' + e(DK.t('moYes', q.L.slice(0, 4))) + '</button><button type="button" class="sm" data-rc-style="mo-off" data-rc-key="' + e(q.key) + '">' + e(DK.t('moOff')) + '</button>') + '</div></div>';
  }).join('') + groups.map(function (g) {
    var qs = scs.filter(function (a) { return a.group === g; }), O = DK.t('scO');
    return '<div class="dk-rc-ask sc-ask" role="group"><p>' + e(DK.t('scH', qs.length)) + '</p>' + qs.map(function (q) {
      return '<div class="sc-col"><p>' + rawIn(DK.t('scCol', '\u0001', q.ex ? '\u0002' : ''), q.column, q.ex) + '</p><div class="row">' + q.options.map(function (op) { if (op === 'days') return DK.daysField(q.key, O.days, DK.t('perOk'), O.days); return '<button type="button" class="sm" data-rc-style="' + e(op) + '" data-rc-key="' + e(q.key) + '">' + e(O[op]) + '</button>'; }).join('') + '</div></div>';
    }).join('') + (qs.length > 1 ? '<div class="row"><button type="button" class="sm" data-rc-style="none-all" data-rc-key="' + e(g) + '">' + e(DK.t('scNone')) + '</button></div>' : '') + '</div>';
  }).join('') + moAsks.filter(function (a) { return a.kind === 'yy'; }).map(function (q) {
    // v5: a two-digit year is the buyer's answer, never placed
    return '<div class="dk-rc-ask" role="group"><p>' + e(DK.t('yyAsk', q)) + '</p><div class="row"><button type="button" class="sm" data-rc-style="h" data-rc-key="' + e(q.key) + '">' + e(DK.t('yyH', q.h)) + '</button><button type="button" class="sm" data-rc-style="g" data-rc-key="' + e(q.key) + '">' + e(DK.t('yyG', q.g)) + '</button></div></div>';
  }).join('') + moAsks.filter(function (a) { return a.kind === 'pickMonth'; }).map(function (q) {
    return '<div class="dk-rc-ask" role="group"><p>' + rawIn(DK.t('pmAsk', '\u0001'), q.column) + '</p><div class="row">' + q.options.map(function (op) { return '<button type="button" class="sm" data-rc-style="' + e(op) + '" data-rc-key="' + e(q.key) + '">' + e(E.monthLabel(op.slice(1) + '-01', L())) + '</button>'; }).join('') + '</div></div>';
  }).join('') + (moAsks.length ? '<p class="note">' + e(DK.t('moWait')) + '</p>' : '');
  if (moAsks.length) { holder.hidden = true; holder.innerHTML = ''; probs.innerHTML = ''; p.ready = false; expose(); return; }
  var asking = C.asks.length || C.conflicts.length;
  if (!asking) drawPeriods(C);
  var Rr = asking ? null : E.analyze(C.items, Object.assign(settings(), { trialRest: 0 }), p.asOf || today, { light: true });
  var costMapped = p.preps.every(function (x) { return x.map.cost !== null; });
  p.ready = DK.readCheck(holder, {
    asks: rcAsks, conflicts: C.conflicts, hijri: C.hijri, scales: C.scales, merges: C.merges.filter(function (m) { return p.ans.merge[m.key] !== false; }),
    rows: Rr ? Rr.totals.count : 0, total: Rr && costMapped ? Rr.totals.stockCost : null, totalLabel: DK.t('rcLabel'), fmtTotal: function (v) { return DK.money(v); },
    checks: DK.t('chk'), notChecked: DK.t('notChk'), template: 'template.xlsx', confirmed: p.confirmed,
    onStyle: function (key, style) { if (style === 'dmy' || style === 'mdy') p.ans.order[key] = style; else if (/:u\d+$/.test(key)) { p.ans.unit[key] = style; delete p.ans.unitFrom[key]; } else p.ans.style[key] = style; p.confirmed = null; readPending(); },
    onScale: function (key) { p.ans.scaleOff[key] = true; p.confirmed = null; readPending(); },
    onMerge: function (column, yes) { C.merges.forEach(function (m) { if (m.column === column) p.ans.merge[m.key] = yes; }); p.confirmed = null; readPending(); },
    onConfirm: function (yes) { p.confirmed = yes; if (yes) applyPending(); else readPending(); }
  });
  $$('#rc .dk-rc-total p').forEach(function (x) { x.setAttribute('data-fig', 'read-total'); });
  probs.innerHTML = Rr ? probsHtml(E.problemLines(Rr, C, L())) + leadNoteHtml(C.units) + (!DK.entitled() && Rr.items.length > TRIAL_OWN ? '<p class="note">' + e(DK.t('rcTrial', Rr.items.length, TRIAL_OWN)) + '</p>' : '') : '';
  p.readMs = performance.now() - t0; if (p.times) p.times.check = Math.round(p.readMs);
  expose();
}
$('#mapGrid').addEventListener('change', function (ev) {
  var s = ev.target.closest('select[data-map]'); if (!s) return;
  var f = s.getAttribute('data-map'), gi = +s.getAttribute('data-g'), v = s.value === '' ? null : +s.value, p = ui.pending;
  var targets = p.same ? p.preps : [p.preps[gi]];
  targets.forEach(function (x) {
    if (v !== null) E.FIELDS.forEach(function (g) { if (g !== f && x.map[g] === v) { x.map[g] = null; p.manual[gi + ':' + g] = true; } });
    x.map[f] = v; x.fromMem = false;
  });
  p.manual[gi + ':' + f] = true; p.ans.manual[f] = true; p.confirmed = null;
  drawMap(); var again = $('#mapGrid select[data-map="' + f + '"][data-g="' + gi + '"]'); if (again) again.focus();
});
$('#rcMo').addEventListener('click', function (ev) {
  var p = ui.pending; if (!p) return;
  var dk = ev.target.closest('button[data-rc-daysok]'); if (dk) { var nd = DK.daysValue(dk); if (nd) { p.ans.unit[dk.getAttribute('data-rc-daysok')] = String(nd); delete p.ans.unitFrom[dk.getAttribute('data-rc-daysok')]; p.confirmed = null; readPending(); } return; }
  var b = ev.target.closest('button[data-rc-key]'); if (!b) return;
  var k = b.getAttribute('data-rc-key'), v = b.getAttribute('data-rc-style');
  if (v === 'mo-yes' || v === 'mo-off') p.ans.months[k] = v === 'mo-yes' ? 'yes' : 'off';
  else if (v === 'none-all') (p.C ? p.C.asks : []).forEach(function (a) { if (a.kind === 'salesCol' && a.group === k) { p.ans.unit[a.key] = 'none'; delete p.ans.unitFrom[a.key]; } });
  else { p.ans.unit[k] = v; delete p.ans.unitFrom[k]; }
  p.confirmed = null; readPending();
});
// a lead time read as days from its values: one tap makes it weeks (before the plan, in the read check)
$('#rcProbs').addEventListener('click', function (ev) {
  var b = ev.target.closest('button[data-lead-unit]'), p = ui.pending; if (!b || !p) return;
  p.ans.unit[b.getAttribute('data-lead-key')] = b.getAttribute('data-lead-unit'); delete p.ans.unitFrom[b.getAttribute('data-lead-key')]; p.confirmed = null; readPending();
});
/** Our words with the buyer's own text (a column name \u0001, a cell \u0002) isolated and marked as theirs. */
function rawIn(t, a, b) { return DK.esc(t).replace('\u0001', '<bdi data-raw>' + DK.esc(a) + '</bdi>').replace('\u0002', '<bdi data-raw>' + DK.esc(b || '') + '</bdi>'); }
/** The line and button for a lead time whose unit came from its values (days), or that the buyer switched with that button. */
function leadNoteHtml(units) {
  return (units || []).filter(function (u) { return u.kind === 'duration' && u.toggle; }).map(function (u) {
    var wk = u.unit === 'week';
    return '<p class="note lead-u"><span>' + rawIn(wk ? DK.t('leadNoteWeek', '\u0001') : DK.t('leadNoteDay', '\u0001', DK.fmt(u.ex)), u.column) + '</span> <button type="button" class="sm" data-lead-key="' + DK.esc(u.key) + '" data-lead-unit="' + (wk ? 'day' : 'week') + '">' + DK.esc(DK.t(wk ? 'leadToDays' : 'leadToWeeks')) + '</button></p>';
  }).join('');
}
/** After the plan is shown: the same one-tap change, applied to the items read from that column (an edited lead time is kept). */
function setLeadUnit(key, unit) {
  var u = ((st.read && st.read.units) || []).filter(function (x) { return x.key === key && x.toggle; })[0]; if (!u || u.unit === unit) return;
  var from = u.unit === 'week' ? 7 : 1, to = unit === 'week' ? 7 : 1;
  st.items.forEach(function (it) { if (it.leadKey === key && it.leadFile !== null && it.leadFile !== undefined && it.lead === it.leadFile * from) it.lead = it.leadFile * to; });
  u.unit = unit; u.factor = to; u.by = 'buyer';
  if (u.sig) { mem.units[u.sig] = mem.units[u.sig] || {}; mem.units[u.sig][u.column] = unit; saveMem(); }
  drawAll(true); persist();
}
$('#planNote').addEventListener('click', function (ev) { var b = ev.target.closest('button[data-lead-unit]'); if (b) setLeadUnit(b.getAttribute('data-lead-key'), b.getAttribute('data-lead-unit')); });
$('#mapCancel').addEventListener('click', function () { ui.pending = null; $('#mapBox').hidden = true; });
function applyPending() {
  var p = ui.pending; if (!p || !p.ready || !p.C) return;
  var all = p.C.items, keep = DK.entitled() ? all : all.slice(0, TRIAL_OWN);
  if (!keep.length) { DK.toast(DK.t('needCols')); return; }
  // the shop's column mapping, remembered on this device for the next file with the same columns
  p.preps.forEach(function (x, idx) {
    var m = {}; E.FIELDS.forEach(function (f) { m[f] = x.map[f] === null ? null : x.P.header[x.map[f]]; }); mem.maps[x.P.sig] = m;
    // the buyer's answers on units and periods go with the mapping, by column heading
    var tag = 'f' + idx + ':', u = {};
    Object.keys(p.ans.unit).forEach(function (k) {
      var v = p.ans.unit[k];
      // a named month is never remembered: next month's file covers another month
      if (k.indexOf(tag + 'u') === 0) { var h = x.P.header[+k.slice(tag.length + 1)]; if (h && !/^m\d{4}-\d{2}$/.test(v)) u[h] = v; }
      else if (k.indexOf(tag + 'y') === 0) { var hy = x.P.header[+k.slice(tag.length + 1)]; if (hy) u['@y:' + hy] = v; }
    });
    mem.shape[x.P.sig] = shapeOf(x.P);
    if (Object.keys(u).length) mem.units[x.P.sig] = u;
    if (p.ans.months[tag + 'mo']) mem.months[x.P.sig] = p.ans.months[tag + 'mo'];
  });
  if (p.blk && p.tabs.some(function (t) { return t.many > 1; })) mem.blocks[blkKey(p.tabs)] = { pick: p.blk.pick, mode: p.blk.mode };
  saveMem();
  st = { items: keep, source: 'own', asOf: isoDay(p.asOf || today), files: p.preps.map(function (x) { return x.P.file; }), read: { skipped: p.C.skipped, notes: p.C.notes, units: p.C.units, months: p.C.months, periods: p.C.periods || [], left: p.left || [] }, trialRest: all.length - keep.length, settings: st.settings };
  ui.pending = null; ui.q = ''; ui.cat = ''; ui.status = ''; ui.shown = PAGE; ui.sort = 'prio'; $('#q').value = ''; $('#mapBox').hidden = true;
  drawAll(true); persist();
  $('#ai').scrollIntoView({ block: 'start' }); // the reading opens with what the file needs, then the order list
}

/* ---------- uploading paused by the store: <html data-own="closed"> ---------- */
function applyOwn() {
  closed = document.documentElement.getAttribute('data-own') === 'closed';
  $('#ownOff').hidden = !closed;
  var d = $('#drop'); d.setAttribute('aria-disabled', String(closed)); d.classList.toggle('off', closed); d.tabIndex = closed ? -1 : 0;
  d.querySelector('input[type=file]').disabled = closed;
  if (closed) { ui.pending = null; $('#mapBox').hidden = true; if (st.source === 'own') { st = freshSample(st.settings); drawAll(true); } }
}
new MutationObserver(applyOwn).observe(document.documentElement, { attributes: true, attributeFilter: ['data-own'] });

/* ---------- read-only figures for the buyer tests (the same numbers the page shows) ---------- */
function expose() {
  window.__shopStock = { source: st.source, read: R.totals.count, unread: R.unread.map(function (i) { return E.srcOf(i); }), stockCost: R.totals.stockCost, noCost: R.totals.noCost,
    reorder: R.reorder.map(function (i) { return { src: E.srcOf(i), qty: i.orderQty }; }), reorderCost: R.totals.reorderCost, dead: R.dead.map(function (i) { return E.srcOf(i); }), deadCost: R.totals.deadCost,
    problems: R.problems.map(function (p) { return { kind: p.kind, rows: p.items.map(function (i) { return E.srcOf(i); }) }; }), skipped: (st.read && st.read.skipped || []).map(function (s) { return { kind: s.kind, n: s.n }; }),
    pending: ui.pending ? { times: ui.pending.times, asks: ui.pending.C ? ui.pending.C.asks.length : 0, askKeys: ui.pending.C ? ui.pending.C.asks.map(function (a) { return a.key; }) : [], conflicts: ui.pending.C ? ui.pending.C.conflicts.length : 0, ready: !!ui.pending.ready, ms: ui.pending.readMs } : null };
}

document.addEventListener('dk:lang', function () { drawSeg(); drawAll(true); if (ui.pending) drawMap(); });
setVals(); drawSeg(); applyOwn(); drawAll(true);
})();
