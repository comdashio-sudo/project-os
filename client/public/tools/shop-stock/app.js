(function () {
'use strict';
var E = window.ShopStockEngine, $ = DK.$, $$ = DK.$$;
var TRIAL_OWN = 30, TRIAL_MAX = 45;
var P = { slug: 'shop-stock', name: { ar: 'مخزون ومبيعات وأرباح المحل', en: 'Shop Stock & Profit' }, tagline: { ar: 'حلول DASHIO الجاهزة', en: 'DASHIO ready solutions' }, status: 'trial',
  full: { ar: ['تصدير Excel: قائمة الطلب، قائمة الراكد، والجدول الكامل بكل الحسابات', 'عدد أصناف غير محدود من ملفك (التجربة: أول 30 صنفاً)', 'حفظ نسخ مسماة من جردك والرجوع إليها', 'طباعة خطة الأسبوع'],
    en: ['Excel export: order list, dead-stock list and the full sheet with every figure', 'Unlimited items from your file (trial: first 30)', 'Save named versions of your stock count and return to them', 'Print the weekly plan'] } };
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
    totalRow: 'المجموع', noReorder: 'لا يحتاج أي صنف إلى طلبية الآن. كل ما يُباع فوق نقطة إعادة الطلب.', noDead: 'لا يوجد صنف راكد بهذه المدة. جرّب مدة أقصر من الإعدادات.', noPrice: 'كل الأسعار فوق أقل هامش اخترته.',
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
    st_out: 'نفد', st_risk: 'سينفد قبل التوريد', st_reorder: 'اطلب الآن', st_ok: 'سليم', st_slow: 'بطيء / فائض', st_dead: 'راكد',
    dayU: function (n) { return n + ' يوم'; }, overYear: 'أكثر من سنة', never: '—', under1: 'أقل من يوم',
    k_cost: 'المخزون بالتكلفة', k_retail: 'المخزون بسعر البيع', k_retailS: function (p) { return 'ربح محتمل ' + p; }, k_margin: 'الهامش الإجمالي', k_marginS: function (g) { return 'كل ريال مخزون يدرّ ' + g + ' ر.س/سنة'; },
    k_slow: 'مال في مخزون بطيء', k_slowS: function (p) { return p + ' من المخزون'; }, k_re: 'يحتاج طلباً', k_reS: function (c) { return 'بتكلفة ' + c; }, k_risk: 'مهدد بالنفاد', k_riskS: function (m) { return 'تأخير أسبوع يكلفك ' + m; }, k_riskOk: 'كل شيء يصل قبل أن ينفد', k_turn: function (d) { return 'يتجدد كل ' + d + ' يوماً'; },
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
    totalRow: 'Total', noReorder: 'Nothing needs ordering now. Everything that sells is above its reorder point.', noDead: 'No dead items for this window. Try a shorter one in the settings.', noPrice: 'Every price is above your lowest margin.',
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
    st_out: 'Out of stock', st_risk: 'Runs out before delivery', st_reorder: 'Reorder now', st_ok: 'Healthy', st_slow: 'Slow / excess', st_dead: 'Dead',
    dayU: function (n) { return n + (n === 1 ? ' day' : ' days'); }, overYear: 'over a year', never: '—', under1: 'under a day',
    k_cost: 'Stock at cost', k_retail: 'Stock at selling price', k_retailS: function (p) { return 'Potential profit ' + p; }, k_margin: 'Gross margin', k_marginS: function (g) { return 'Each riyal of stock earns SAR ' + g + '/yr'; },
    k_slow: 'Cash in slow stock', k_slowS: function (p) { return p + ' of your stock'; }, k_re: 'Need ordering', k_reS: function (c) { return 'Costing ' + c; }, k_risk: 'At risk of running out', k_riskS: function (m) { return 'A week\'s delay costs ' + m; }, k_riskOk: 'Everything arrives before it runs out', k_turn: function (d) { return 'turns every ' + d + ' days'; },
    k_items: function (n) { return n === 1 ? 'item' : 'items'; },
    howH: 'How it works', h1t: 'Reads your file', h1d: 'Recognises Arabic or English columns, Arabic-Indic digits and dates in any format.', h2t: 'Works out every item', h2d: 'Daily sales, days of cover, reorder point, suggested quantity, margin and ABC class.', h3t: 'Compares and spots', h3d: 'Dead stock, excess, items sold at a loss, demand rising or falling, and the category that earns most per riyal.', h4t: 'Recommends a plan', h4d: 'What to order and how much, what to mark down and by how much, which price to fix. Automatic rule-based and statistical analysis in your browser.',
    planCopied: 'This week\'s plan is copied', limitOwn: 'The trial takes up to 30 items from your file'
  }
};
DK.init(P, D);

/* ---------- state ---------- */
var COLS = ['sku', 'name', 'cat', 'cost', 'price', 'qty', 'sold30', 'sold90', 'lastSale', 'lead'];
var NUMC = { cost: 1, price: 1, qty: 1, sold30: 1, sold90: 1, lead: 1 };
var DEAD_OPTS = [30, 60, 90, 120, 180];
var today = new Date();
var st = DK.load('draft', null);
if (!st || !st.items || !st.items.length) st = { items: E.sample(today), source: 'sample', file: '', settings: { deadDays: 90, safetyDays: 5, cycleDays: 7, budget: '', minMargin: 10 } };
var ui = { tab: 'reorder', q: '', cat: '', status: '', sort: 'prio', pending: null };
var R = null, nextId = 1000;
function L() { return DK.lang; }
function nm(v) { return E.label(v, L()); }
function setVals() { var s = st.settings; $('#safety').value = s.safetyDays; $('#cycle').value = s.cycleDays; $('#budget').value = s.budget || ''; $('#minMargin').value = s.minMargin; }
function settings() { var s = st.settings; return { deadDays: s.deadDays, safetyDays: DK.num(s.safetyDays, 5), cycleDays: DK.num(s.cycleDays, 7), budget: DK.num(s.budget, 0), minMargin: DK.num(s.minMargin, 10) / 100 }; }
function persist() { DK.save('draft', st); }
function compute() { R = E.analyze(st.items, settings(), today); }
function cover(c) { if (!isFinite(c)) return DK.t('never'); if (c < 1) return DK.t('under1'); if (c > 365) return DK.t('overYear'); return E.daysText(Math.floor(c), L()); }
function money0(x) { return DK.money(Math.round(x)); }
function pill(status) { var tone = { out: 'bad', risk: 'bad', reorder: 'warn', ok: 'good', slow: 'info', dead: 'dead' }[status]; return '<span class="pill ' + tone + '">' + DK.esc(DK.t('st_' + status)) + '</span>'; }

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
  $('#srcPill').hidden = !own; if (own) $('#srcPill').textContent = DK.t('srcPill', st.file);
}
function kpi(label, value, sub, cls) { return '<div class="kpi"><span>' + DK.esc(label) + '</span><b class="num">' + value + '</b><i class="' + (cls || '') + '">' + DK.esc(sub) + '</i></div>'; }
function drawKpis() {
  var t = R.totals, riskWeek = R.items.filter(function (i) { return i.status === 'risk' || i.status === 'out'; }).reduce(function (a, i) { return a + i.lostWeek; }, 0);
  $('#kpis').innerHTML = [
    kpi(DK.t('k_cost'), DK.esc(DK.money(t.stockCost)), t.count + ' ' + DK.t('k_items', t.count) + (t.turnDays ? ' · ' + DK.t('k_turn', DK.fmt(Math.round(t.turnDays))) : '')),
    kpi(DK.t('k_retail'), DK.esc(DK.money(t.stockRetail)), DK.t('k_retailS', DK.money(t.potential)), 'up'),
    kpi(DK.t('k_margin'), DK.esc(t.margin === null ? '—' : DK.pct(t.margin, 0)), t.gmroi === null ? '' : DK.t('k_marginS', DK.fmt(t.gmroi, 1))),
    kpi(DK.t('k_slow'), DK.esc(DK.money(t.slowCash)), DK.t('k_slowS', DK.pct(t.slowCash / (t.stockCost || 1), 0)), t.slowCash / (t.stockCost || 1) > 0.15 ? 'down' : ''),
    kpi(DK.t('k_re'), DK.esc(DK.fmt(t.reorderCount)) + ' <small>' + DK.esc(DK.t('k_items', t.reorderCount)) + '</small>', DK.t('k_reS', DK.money(t.reorderCost))),
    kpi(DK.t('k_risk'), DK.esc(DK.fmt(t.riskCount)) + ' <small>' + DK.esc(DK.t('k_items', t.riskCount)) + '</small>', riskWeek ? DK.t('k_riskS', money0(riskWeek)) : DK.t('k_riskOk'), t.riskCount ? 'down' : 'up')
  ].join('');
}
function drawAnalyst() { DK.analyst($('#ai'), E.insights(R, L())); }
function drawPlan() {
  $('#tab-reorder').textContent = DK.t('tabReorder', R.reorder.length);
  $('#tab-clear').textContent = DK.t('tabClear', R.dead.length);
  $('#tab-price').textContent = DK.t('tabPrice', R.pricing.length);
  $$('#planTabs [role=tab]').forEach(function (b) { b.setAttribute('aria-selected', String(b.getAttribute('data-tab') === ui.tab)); b.tabIndex = b.getAttribute('data-tab') === ui.tab ? 0 : -1; });
  $('#pane').setAttribute('aria-labelledby', 'tab-' + ui.tab);
  $('#planAsOf').textContent = DK.t('asOf', R.asOf);
  var h = '', e = DK.esc, money = DK.money, budget = settings().budget > 0;
  if (ui.tab === 'reorder') {
    if (!R.reorder.length) h = '<p class="plan-empty">' + e(DK.t('noReorder')) + '</p>';
    else h = '<div class="scroll"><table class="tbl"><thead><tr><th>' + e(DK.t('thItem')) + '</th><th class="n">' + e(DK.t('thHave')) + '</th><th class="n">' + e(DK.t('thCover')) + '</th><th class="n">' + e(DK.t('thOrder')) + '</th><th class="n">' + e(DK.t('thCost')) + '</th>' + (budget ? '<th class="n">' + e(DK.t('thFund')) + '</th>' : '') + '</tr></thead><tbody>' +
      R.reorder.map(function (i) { return '<tr class="' + (i.status === 'risk' || i.status === 'out' ? 'bad' : '') + '"><td class="nm"><b dir="auto">' + e(nm(i.name)) + '</b><br>' + pill(i.status) + '</td><td class="n">' + DK.fmt(i.qty) + '</td><td class="n">' + e(cover(i.cover)) + '</td><td class="n"><b>' + DK.fmt(i.orderQty) + '</b></td><td class="n">' + e(money0(i.orderCost)) + '</td>' + (budget ? '<td class="n">' + DK.fmt(i.fundQty) + '</td>' : '') + '</tr>'; }).join('') +
      '</tbody><tfoot><tr><td>' + e(DK.t('totalRow')) + '</td><td></td><td></td><td></td><td class="n">' + e(money0(R.totals.reorderCost)) + '</td>' + (budget ? '<td class="n">' + e(money0(R.totals.fundedCost)) + '</td>' : '') + '</tr></tfoot></table></div>';
  } else if (ui.tab === 'clear') {
    if (!R.dead.length) h = '<p class="plan-empty">' + e(DK.t('noDead')) + '</p>';
    else h = '<div class="scroll"><table class="tbl"><thead><tr><th>' + e(DK.t('thItem')) + '</th><th class="n">' + e(DK.t('thDays')) + '</th><th class="n">' + e(DK.t('thTied')) + '</th><th class="n">' + e(DK.t('thCut')) + '</th><th class="n">' + e(DK.t('thNew')) + '</th><th class="n">' + e(DK.t('thBack')) + '</th></tr></thead><tbody>' +
      R.dead.map(function (i) { return '<tr><td class="nm"><b dir="auto">' + e(nm(i.name)) + '</b><br><span class="muted">' + DK.fmt(i.qty) + ' × ' + e(money(i.price, Math.round(i.price) === i.price ? 0 : 2)) + '</span></td><td class="n">' + (i.daysPlus ? '+' : '') + e(E.daysText(i.daysPlus ? i.daysSince - 1 : i.daysSince, L())) + '</td><td class="n">' + e(money0(i.stockCost)) + '</td><td class="n"><b>' + e(DK.pct(i.clear.pct, 0)) + '</b></td><td class="n">' + e(money(i.clear.price, Math.round(i.clear.price) === i.clear.price ? 0 : 2)) + '</td><td class="n">' + e(money0(i.clear.cashBack)) + '</td></tr>'; }).join('') +
      '</tbody><tfoot><tr><td>' + e(DK.t('totalRow')) + '</td><td></td><td class="n">' + e(money0(R.totals.deadCost)) + '</td><td></td><td></td><td class="n">' + e(money0(R.totals.clearCash)) + '</td></tr></tfoot></table></div>';
  } else {
    if (!R.pricing.length) h = '<p class="plan-empty">' + e(DK.t('noPrice')) + '</p>';
    else h = '<div class="scroll"><table class="tbl"><thead><tr><th>' + e(DK.t('thItem')) + '</th><th class="n">' + e(DK.t('thCost')) + '</th><th class="n">' + e(DK.t('thPrice')) + '</th><th class="n">' + e(DK.t('thMargin')) + '</th><th class="n">' + e(DK.t('thFix')) + '</th><th class="n">' + e(DK.t('thGain')) + '</th></tr></thead><tbody>' +
      R.pricing.map(function (i) { return '<tr class="' + (i.belowCost ? 'bad' : '') + '"><td class="nm"><b dir="auto">' + e(nm(i.name)) + '</b></td><td class="n">' + e(money(i.cost, 2)) + '</td><td class="n">' + e(money(i.price, 2)) + '</td><td class="n">' + e(DK.pct(i.marginPct, 0)) + '</td><td class="n"><b>' + e(i.fixPrice ? money(i.fixPrice, 2) : '—') + '</b></td><td class="n">' + e(money0(i.fixGain)) + '</td></tr>'; }).join('') + '</tbody></table></div>';
  }
  $('#pane').innerHTML = h;
}
function drawCats() {
  var cs = R.cats.filter(function (c) { return c.stockCost > 0; });
  var best = cs.length ? cs[0].key : null;
  DK.barList($('#catBars'), cs.map(function (c) { return { label: nm(c.label) || '—', value: Math.max(0, c.gmroi || 0), tone: c.key === best ? 'on' : (c.gmroi !== null && c.gmroi < 1 ? 'bad' : '') }; }), function (v) { return DK.t('perRiyal', DK.fmt(v, 1)); });
  var tp = R.abc.reduce(function (a, g) { return a + g.profit; }, 0) || 1;
  DK.donut($('#abcDonut'), R.abc.map(function (g) { return { label: g.g, value: g.profit, color: { A: '#2ED3C6', B: '#7FB2FF', C: '#4E7BA6' }[g.g] }; }), DK.pct((R.abc[0].profit) / tp, 0));
  $('#abcList').innerHTML = R.abc.map(function (g) { return '<li><i class="c-' + g.g + '"></i><b><bdi>' + DK.esc(DK.t('abcG')) + ' ' + g.g + '</bdi> · ' + DK.esc(DK.t('abcLine', g.count + ' ' + DK.t('k_items', g.count), DK.pct(g.profit / tp, 0))) + '</b><span>' + DK.esc(DK.t('abc' + g.g + 'd')) + '</span></li>'; }).join('');
}

/* ---------- items table ---------- */
var PRIO = { out: 0, risk: 1, reorder: 2, dead: 3, slow: 4, ok: 5 };
function viewItems() {
  var q = DK.norm(ui.q), byId = {};
  R.items.forEach(function (i) { byId[i.id] = i; });
  var list = st.items.map(function (raw) { return byId[raw.id]; }).filter(function (i) {
    if (!i) return false;
    if (q && DK.norm(nm(i.name) + ' ' + i.sku + ' ' + nm(i.cat)).indexOf(q) < 0) return false;
    if (ui.cat && E.catKey(i.cat) !== ui.cat) return false;
    if (ui.status && i.status !== ui.status && !(ui.status === 'risk' && i.status === 'out')) return false;
    return true;
  });
  var s = ui.sort;
  if (s === 'prio') list.sort(function (a, b) { return PRIO[a.status] - PRIO[b.status] || b.stockCost - a.stockCost; });
  else if (s === 'name') list.sort(function (a, b) { return nm(a.name).localeCompare(nm(b.name), L()); });
  else if (s === 'value') list.sort(function (a, b) { return b.stockCost - a.stockCost; });
  else if (s === 'profit') list.sort(function (a, b) { return b.profit90 - a.profit90; });
  else if (s === 'days') list.sort(function (a, b) { return (b.daysSince === null ? -1 : b.daysSince) - (a.daysSince === null ? -1 : a.daysSince); });
  return list;
}
function drawFilters() {
  var cats = R.cats.map(function (c) { return [c.key, nm(c.label) || '—']; }).sort(function (a, b) { return a[1].localeCompare(b[1], L()); });
  $('#catF').innerHTML = '<option value="">' + DK.esc(DK.t('all')) + '</option>' + cats.map(function (c) { return '<option value="' + DK.esc(c[0]) + '"' + (c[0] === ui.cat ? ' selected' : '') + '>' + DK.esc(c[1]) + '</option>'; }).join('');
  if (ui.cat && !cats.some(function (c) { return c[0] === ui.cat; })) ui.cat = '';
  $('#stF').innerHTML = ['', 'risk', 'reorder', 'dead', 'slow', 'ok'].map(function (k) { return '<option value="' + k + '"' + (k === ui.status ? ' selected' : '') + '>' + DK.esc(k ? DK.t('st_' + k) : DK.t('all')) + '</option>'; }).join('');
  $('#sortF').innerHTML = [['prio', 'sortPrio'], ['value', 'sortValue'], ['profit', 'sortProfit'], ['days', 'sortDays'], ['name', 'sortName']].map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === ui.sort ? ' selected' : '') + '>' + DK.esc(DK.t(o[1])) + '</option>'; }).join('');
}
function drawTable() {
  var e = DK.esc;
  $('#itemsTbl thead').innerHTML = '<tr>' + COLS.concat(['status', 'del']).map(function (c) { return '<th class="' + (NUMC[c] ? 'n' : '') + '">' + e(DK.t('th_' + c)) + '</th>'; }).join('') + '</tr>';
  var list = viewItems();
  $('#itemsTbl tbody').innerHTML = list.map(function (i) {
    var raw = rawById(i.id), name = nm(raw.name) || '';
    return '<tr data-id="' + e(i.id) + '">' + COLS.map(function (c) {
      var v = raw[c], label = DK.t('th_' + c) + (name ? ' · ' + name : '');
      if (c === 'name' || c === 'cat') v = nm(v);
      if (v === null || v === undefined) v = '';
      var cls = { sku: 'w-sku', name: '', cat: 'w-cat', lastSale: 'w-date', lead: 'w-sm', sold30: 'w-sm', sold90: 'w-sm' }[c];
      if (cls === undefined) cls = 'w-num';
      var type = c === 'lastSale' ? 'date' : 'text', im = NUMC[c] ? ' inputmode="decimal"' : '';
      return '<td class="' + (c === 'name' ? 'nm' : '') + '"><input class="cell ' + cls + '" type="' + type + '"' + im + ' data-f="' + c + '"' + (c === 'name' || c === 'cat' ? ' dir="auto"' : '') + ' value="' + e(v) + '" aria-label="' + e(label) + '"' + (c === 'cat' ? ' list="catList"' : '') + '></td>';
    }).join('') + '<td class="calc" data-c="status"></td><td><button type="button" class="del" data-del="' + e(i.id) + '" aria-label="' + e(DK.t('del', name)) + '">×</button></td></tr>';
  }).join('');
  var dl = $('#catList'); if (!dl) { dl = document.createElement('datalist'); dl.id = 'catList'; document.body.appendChild(dl); }
  dl.innerHTML = R.cats.map(function (c) { return '<option value="' + e(nm(c.label)) + '">'; }).join('');
  updateCalc();
}
function updateCalc() {
  var byId = {}; R.items.forEach(function (i) { byId[i.id] = i; });
  $$('#itemsTbl tbody tr').forEach(function (tr) {
    var i = byId[tr.getAttribute('data-id')]; if (!i) return;
    tr.querySelector('[data-c=status]').innerHTML = pill(i.status) + '<span class="abcb" title="ABC">' + i.abc + '</span><span class="sub2">' + DK.esc(DK.t('lasts', cover(i.cover))) + '</span>';
    tr.className = i.status === 'risk' || i.status === 'out' ? 'bad' : '';
  });
  var shown = $$('#itemsTbl tbody tr').length;
  $('#itemsCount').textContent = DK.t('itemsCount', shown, st.items.length);
}
function rawById(id) { for (var k = 0; k < st.items.length; k++) if (st.items[k].id === id) return st.items[k]; return null; }

/* ---------- the whole page ---------- */
function drawSeg() {
  $('#deadSeg').innerHTML = DEAD_OPTS.map(function (n) { return '<button type="button" data-dead="' + n + '" aria-pressed="' + (st.settings.deadDays === n) + '">' + DK.esc(DK.t('seg', n)) + '</button>'; }).join('');
}
function drawAll(withTable) {
  compute(); drawHero(); drawKpis(); drawAnalyst(); drawPlan(); drawCats();
  if (withTable) { drawFilters(); drawTable(); } else updateCalc();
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
  var tabs = ['reorder', 'clear', 'price'], k = tabs.indexOf(ui.tab), fwd = (ev.key === 'ArrowLeft') === (DK.lang === 'ar');
  ui.tab = tabs[(k + (fwd ? 1 : -1) + 3) % 3]; drawPlan(); $('#tab-' + ui.tab).focus(); ev.preventDefault();
});
$('#q').addEventListener('input', function () { ui.q = this.value; drawTable(); });
$('#catF').addEventListener('change', function () { ui.cat = this.value; drawTable(); });
$('#stF').addEventListener('change', function () { ui.status = this.value; drawTable(); });
$('#sortF').addEventListener('change', function () { ui.sort = this.value; drawTable(); });
$('#itemsTbl').addEventListener('input', function (ev) {
  var inp = ev.target.closest('input[data-f]'); if (!inp) return;
  var raw = rawById(inp.closest('tr').getAttribute('data-id')); if (!raw) return;
  var f = inp.getAttribute('data-f'), v = inp.value;
  if (NUMC[f]) raw[f] = String(v).trim() === '' ? ((f === 'sold30' || f === 'sold90' || f === 'lead') ? null : 0) : DK.num(v);
  else raw[f] = v === '' ? (f === 'lastSale' ? null : '') : v;
  soon();
});
$('#itemsTbl').addEventListener('click', function (ev) {
  var b = ev.target.closest('[data-del]'); if (!b) return;
  st.items = st.items.filter(function (i) { return i.id !== b.getAttribute('data-del'); });
  drawAll(true); persist(); DK.toast(DK.t('removed'));
});
$('#addRow').addEventListener('click', function () {
  var cap = st.source === 'own' ? TRIAL_OWN : TRIAL_MAX;
  if (st.items.length >= cap && !DK.gate('limitOwn')) return;
  var id = 'n' + (nextId++) + Date.now().toString(36);
  st.items.unshift({ id: id, sku: '', name: DK.t('newItem'), cat: ui.cat ? (R.cats.filter(function (c) { return c.key === ui.cat; })[0] || {}).label || '' : '', cost: 0, price: 0, qty: 0, sold30: 0, sold90: 0, lastSale: null, lead: 7 });
  ui.q = ''; $('#q').value = ''; ui.status = '';
  drawAll(true); persist();
  var first = $('#itemsTbl tbody tr[data-id="' + id + '"] input[data-f=name]'); if (first) { first.focus(); first.select(); }
});
$('#resetSample').addEventListener('click', function () {
  st = { items: E.sample(today), source: 'sample', file: '', settings: st.settings };
  ui.q = ''; ui.cat = ''; ui.status = ''; $('#q').value = '';
  drawAll(true); persist();
});
$('#saveBtn').addEventListener('click', function () { if (DK.gate('save')) { DK.save('v-' + Date.now(), st); } });
$('#exportBtn').addEventListener('click', function () {
  if (!DK.gate('export')) return;
  var ar = L() === 'ar';
  DK.exportXlsx(DK.t('exportName') + '-' + R.asOf + '.xlsx', [
    { name: ar ? 'اطلب الآن' : 'Order now', rows: E.exportRows(R, 'reorder', L()) },
    { name: ar ? 'الراكد' : 'Dead stock', rows: E.exportRows(R, 'dead', L()) },
    { name: ar ? 'كل الأصناف' : 'All items', rows: E.exportRows(R, 'all', L()) }]);
});
$('#printBtn').addEventListener('click', function () { if (DK.gate('print')) window.print(); });
$('#copyPlan').addEventListener('click', function () { DK.copy(E.planText(R, L())); });

/* ---------- file upload with column mapping ---------- */
DK.dropzone($('#drop'), function (file) {
  DK.readFile(file).then(function (wb) {
    var best = null;
    wb.sheets.forEach(function (sh) {
      var S = DK.sense(sh.rows); if (!S.rows.length) return;
      var M = E.mapColumns(S);
      if (!best || M.score > best.M.score) best = { sheet: sh.name, S: S, M: M };
    });
    if (!best) { DK.toast(DK.t('fileBad')); return; }
    ui.pending = { file: file.name, sheet: best.sheet, S: best.S, map: Object.assign({}, best.M.map), conf: best.M.conf, manual: {} };
    drawMap(); $('#mapBox').hidden = false; $('#mapBox').scrollIntoView({ block: 'nearest' });
    var f0 = $('#mapGrid select'); if (f0) f0.focus();
  }, function (err) { DK.toast(err.message); });
});
function firstVal(ci) { if (ci === null || ci === undefined) return ''; var rows = ui.pending.S.rows; for (var k = 0; k < rows.length && k < 20; k++) { var v = rows[k][ci]; if (v !== null && v !== undefined && String(v).trim() !== '') { var d = typeof v === 'number' && v > 20000 && v < 80000 ? DK.toDate(v) : null; return d ? E.iso(d) : String(v); } } return ''; }
function drawMap() {
  var p = ui.pending, e = DK.esc, n = p.S.rows.filter(function (r) { var c = p.map.name; return c !== null && r[c] !== null && r[c] !== undefined && String(r[c]).trim() !== ''; }).length;
  $('#mapInfo').textContent = DK.t('mapInfo', DK.fmt(n), { s: p.sheet, f: p.file }) + (n > TRIAL_OWN && !DK.entitled() ? ' ' + DK.t('ownLimit', TRIAL_OWN) : '');
  $('#mapGrid').innerHTML = E.FIELDS.map(function (f) {
    var ci = p.map[f], conf = p.manual[f] ? 'man' : (ci === null ? 'no' : (p.conf[f] >= 0.8 ? 'hi' : 'lo'));
    var tone = { hi: 'good', lo: 'warn', no: 'mut', man: 'info' }[conf];
    var opts = '<option value="">' + e(DK.t('none')) + '</option>' + p.S.header.map(function (h, i) { return '<option value="' + i + '"' + (ci === i ? ' selected' : '') + '>' + e(h) + '</option>'; }).join('');
    var ex = firstVal(ci);
    return '<label><span class="row"><span>' + e(DK.t('f_' + f)) + '</span><span class="pill ' + tone + '">' + e(DK.t('conf' + conf.charAt(0).toUpperCase() + conf.slice(1))) + '</span></span><div class="field"><select data-map="' + f + '">' + opts + '</select></div><span class="ex">' + (ex ? e(DK.t('ex') + ex) : '&nbsp;') + '</span></label>';
  }).join('');
  var ok = p.map.name !== null && p.map.qty !== null && (p.map.cost !== null || p.map.price !== null);
  $('#mapApply').disabled = !ok;
  $('#mapWarn').textContent = !ok ? DK.t('needCols') : (p.map.sold30 === null && p.map.sold90 === null ? DK.t('mapMissSales') : '');
}
$('#mapGrid').addEventListener('change', function (ev) {
  var s = ev.target.closest('select[data-map]'); if (!s) return;
  var f = s.getAttribute('data-map'), v = s.value === '' ? null : +s.value, p = ui.pending;
  if (v !== null) E.FIELDS.forEach(function (g) { if (g !== f && p.map[g] === v) { p.map[g] = null; p.manual[g] = true; } });
  p.map[f] = v; p.manual[f] = true; drawMap(); var again = $('#mapGrid select[data-map="' + f + '"]'); if (again) again.focus();
});
$('#mapCancel').addEventListener('click', function () { ui.pending = null; $('#mapBox').hidden = true; });
$('#mapApply').addEventListener('click', function () {
  var p = ui.pending; if (!p) return;
  var F = E.fromRows(p.S.rows, p.map, today, DK.entitled() ? 0 : TRIAL_OWN);
  if (!F.items.length) { DK.toast(DK.t('needCols')); return; }
  st = { items: F.items, source: 'own', file: p.file, settings: st.settings };
  ui.pending = null; ui.q = ''; ui.cat = ''; ui.status = ''; $('#q').value = ''; $('#mapBox').hidden = true;
  drawAll(true); persist();
  DK.toast(F.total > F.items.length ? DK.t('ownLimit', TRIAL_OWN) : DK.t('loaded', F.items.length));
  $('#kpis').scrollIntoView({ block: 'start' });
});

document.addEventListener('dk:lang', function () { drawSeg(); drawAll(true); if (ui.pending) drawMap(); });
setVals(); drawSeg(); drawAll(true);
})();
