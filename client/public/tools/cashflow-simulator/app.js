(function () {
'use strict';
var E = window.CashflowEngine;
var P = { slug: 'cashflow-simulator', name: { ar: 'محاكي التدفق النقدي', en: 'Cashflow Simulator' }, tagline: { ar: 'حلول DASHIO الجاهزة', en: 'DASHIO ready solutions' }, status: 'trial',
  full: { ar: ['تصدير الجدول والتشخيص والسيناريوهات إلى Excel', 'محاكاة 24 و36 شهراً', 'حفظ سيناريوهات بأسماء ومقارنتها على الرسم', 'طباعة تقرير مرتب للشريك أو جهة التمويل'],
    en: ['Excel export of the table, the reading and the scenarios', '24 and 36-month simulations', 'Save named scenarios and compare them on the chart', 'A clean printed report for a partner or a lender'] } };
var D = {
  ar: {
    h1: 'اعرف متى ينفد النقد من شركتك… قبل أن يحدث',
    lead: 'أدخل مبيعاتك ومصاريفك ومتى يدفع عملاؤك، فيرسم المحاكي رصيدك النقدي شهراً بشهر لاثني عشر شهراً: رمضان والصيف، الرواتب والإيجار، الأقساط وضريبة كل ربع. ثم يقول لك بالأرقام متى يحدث العجز ولماذا، وأي إجراء يحميك أكثر.',
    c1: 'موسمية رمضان والصيف', c2: 'تحصيل فوري و30 و60 و90 يوماً', c3: 'ضريبة ربع سنوية تقديرية', c4: 'كل إجراء يُحسب بإعادة تشغيل النموذج',
    mainT: 'رصيدك النقدي شهراً بشهر', scenAria: 'السيناريو', sc_base: 'أساسي', sc_cautious: 'حذر', sc_bad: 'سيئ', sc_custom: 'مخصص',
    d_base: 'أرقامك كما أدخلتها', d_cautious: 'مبيعات −10%، العملاء يتأخرون 15 يوماً، تكاليف +5%', d_bad: 'مبيعات −25%، تأخر 30 يوماً، تكاليف +10%', d_custom: 'من المؤشرات أعلاه',
    slAria: 'مؤشرات السيناريو', slSales: 'تغيّر المبيعات', slDelay: 'العملاء يدفعون متأخرين', slCosts: 'تغيّر التكاليف',
    kLow: 'أدنى رصيد', kRun: 'النقد يكفي', kFin: 'التمويل اللازم', kEnd: 'الرصيد في النهاية',
    hzAria: 'مدة المحاكاة', h12: '12 شهراً', h24: '24 شهراً', h36: '36 شهراً', export: 'صدّر Excel', save: 'احفظ السيناريو', print: 'اطبع التقرير',
    gExport: 'تصدير Excel', gH24: 'محاكاة 24 شهراً', gH36: 'محاكاة 36 شهراً', gSave: 'حفظ السيناريوهات ومقارنتها', gPrint: 'طباعة التقرير',
    inT: 'أرقامك', inSub: 'المبالغ قبل الضريبة. كل تغيير يعيد الحساب فوراً، ومسودتك تبقى في متصفحك.', reset: 'ارجع للمثال', tabsAria: 'أقسام المدخلات',
    tStart: 'البداية', tSales: 'المبيعات', tCol: 'التحصيل', tCost: 'التكاليف', tOb: 'الأقساط والمشتريات',
    fCompany: 'اسم المنشأة', fOpening: 'النقد في البنك اليوم', fMin: 'حد الأمان: أقل رصيد تقبله', fStartM: 'شهر البداية', fStartY: 'السنة', sar: 'ر.س', sarMo: 'ر.س شهرياً', ofSales: '% من المبيعات',
    fExisting: 'منشأة قائمة: لدي فواتير سابقة ستُحصَّل في الأشهر الأولى', fVat: 'مسجّل في ضريبة القيمة المضافة (إقرار كل ربع، 15%)',
    vatNote: 'الضريبة تقدير تقريبي: 15% من المبيعات ناقص 15% من التكاليف الخاضعة، تُسدد في الشهر التالي لنهاية كل ربع. هذا للتخطيط وليس استشارة ضريبية. إن لم تكن مسجلاً فأدخل التكاليف شاملة الضريبة.',
    fBase: 'متوسط المبيعات في الشهر العادي', fPrice: 'تغيير أسعارك من أول المدة', seaT: 'موسمية المبيعات', seaPresetAria: 'نماذج الموسمية', spServices: 'خدمات (صيف قوي)', spRetail: 'تجزئة (ذروة رمضان)', spFlat: 'ثابتة',
    seaHelp: 'اسحب الأعمدة، أو ركّز واستخدم الأسهم. 100% = شهر عادي.', seaManual: 'أدخل النسب يدوياً', seaAria: 'موسمية المبيعات لكل شهر. الأسهم يمين ويسار لاختيار الشهر، وأعلى وأسفل للتعديل.',
    ramadan: 'رمضان', summer: 'الصيف', normal: 'عادي', seaSel: function (m, v) { return m + ': ' + v + ' من الشهر العادي ←'; },
    colSub: 'من كل 100 ريال تبيعها، متى تصلك؟', c0: 'تُدفع عند الفاتورة', c30: 'بعد 30 يوماً', c60: 'بعد 60 يوماً', c90: 'بعد 90 يوماً',
    colOk: 'المجموع 100%', colBad: function (n) { return 'المجموع ' + n + '%: الباقي ديون لا تُحصَّل'; }, colOver: function (n) { return 'المجموع ' + n + '%: سأوزعها لتصبح 100%'; }, colAvg: function (d) { return 'متوسط التحصيل ' + d + ' يوماً'; },
    fCogs: 'تكلفة المبيعات (مواد وعمالة مباشرة)', fSup: 'متى تدفع للموردين', fRent: 'الإيجار', fRentF: 'طريقة دفع الإيجار', fSal: 'الرواتب والتأمينات', fMkt: 'التسويق', fOther: 'مصاريف أخرى (كهرباء، اتصالات، رسوم حكومية)',
    sup0: 'فوراً', sup30: 'بعد 30 يوماً', sup60: 'بعد 60 يوماً', sup90: 'بعد 90 يوماً', rf1: 'شهرياً', rf3: 'كل 3 أشهر مقدماً', rf6: 'كل 6 أشهر مقدماً', rf12: 'سنوياً مقدماً',
    costNote: 'الإيجار والتسويق وتكلفة المبيعات تُعامل كخاضعة للضريبة؛ الرواتب والمصاريف الأخرى غير خاضعة.',
    loansT: 'أقساط التمويل', offT: 'مشتريات لمرة واحدة', addLoan: 'أضف قسطاً', addOff: 'أضف مشترى', rm: 'احذف',
    lName: 'الوصف', lMonthly: 'القسط الشهري', lFrom: 'يبدأ في', lCount: 'عدد الأشهر', oAmount: 'المبلغ قبل الضريبة', oMonth: 'الشهر', oVat: 'عليه ضريبة', newLoan: 'تمويل جديد', newOff: 'مشترى جديد',
    lvT: 'أثر كل إجراء على أدنى رصيد', lvSub: 'كل رقم هنا ناتج عن إعادة تشغيل النموذج كاملاً مع هذا التغيير وحده.', apply: 'طبّق', undo: 'تراجع عن آخر تطبيق', lvNone: 'لا يوجد إجراء يرفع أدنى رصيد بهذه الأرقام.',
    applied: function (t, v) { return 'طُبّق: ' + t + '. أدنى رصيد الآن ' + v; }, undone: 'تم التراجع',
    goT: 'أين يذهب نقدك خلال المدة', netT: 'صافي النقد كل شهر', beT: 'نقطة التعادل النقدية', beSub: function (a, p) { return 'مبيعات شهرية تغطي التكاليف الثابتة والأقساط. متوسطك ' + a + ' (' + p + ').'; }, beAbove: 'أعلى', beBelow: 'أقل', beNone: 'لا توجد: تكلفة المبيعات تساوي السعر أو أكثر',
    oSup: 'الموردون وتكلفة المبيعات', oSal: 'الرواتب', oRent: 'الإيجار', oMkt: 'التسويق', oOther: 'مصاريف أخرى', oLoans: 'أقساط التمويل', oOff: 'مشتريات لمرة واحدة', oVat: 'ضريبة القيمة المضافة',
    tbT: 'الحركة الشهرية', tbAria: 'شكل الجدول', tbShort: 'مختصر', tbFull: 'تفصيلي',
    thMonth: 'الشهر', thSales: 'المبيعات', thIn: 'المحصّل', thOut: 'المدفوع', thNet: 'الصافي', thClose: 'الرصيد الختامي', thAr: 'عند العملاء',
    pNeg: 'عجز', pMin: 'تحت حد الأمان', pVat: 'ضريبة', total: 'الإجمالي',
    months: function (n) { return n === 1 ? 'شهر واحد' : n === 2 ? 'شهران' : n <= 10 ? n + ' أشهر' : n + ' شهراً'; },
    runAll: function (n) { return 'كل الـ' + n + ' شهراً'; }, runSub: function (m) { return 'يبدأ العجز في ' + m; }, runOk: 'لا يوجد عجز', lowSub: function (m) { return 'في ' + m; }, finSub: function (v) { return 'لتبقى فوق ' + v; }, finNone: 'لا تحتاج تمويلاً', endSub: function (m) { return 'نهاية ' + m; },
    chartAria: 'رسم الرصيد النقدي الختامي لكل شهر في السيناريوهات الثلاثة', minLine: 'حد الأمان', negZone: 'منطقة العجز', lowCall: 'أدنى رصيد',
    savedT: 'السيناريوهات المحفوظة', saveName: 'اسم السيناريو', saveBtn: 'احفظ', cmpOn: 'على الرسم', del: 'احذف', savedOk: 'حُفظ السيناريو',
    howT: 'كيف يعمل', how1t: 'أدخل أرقامك', how1: 'أو ابدأ من مثال شركة الخدمات الفنية وعدّل عليه. المبالغ قبل الضريبة.', how2t: 'حرّك السيناريوهات', how2: 'شاهد الأساسي والحذر والسيئ على رسم واحد، ومتى يدخل كل منها منطقة العجز.', how3t: 'اقرأ التشخيص وطبّق', how3: 'قراءة DASHIO تقول متى ولماذا، وتعيد تشغيل النموذج لكل إجراء لتعرف أثره بالريال.',
    honest: 'المحاكي تحليل آلي داخل متصفحك يعتمد على قواعد محاسبية وحسابات مباشرة، وليس نموذجاً لغوياً ولا يرسل بياناتك لأي جهة. الأشهر محسوبة 30 يوماً، والضريبة تقديرية على أساس الفاتورة، ومواعيد رمضان تقريبية. النتائج للتخطيط ولا تغني عن محاسبك.',
    reset_ok: 'رجعنا لبيانات المثال'
  },
  en: {
    h1: 'Know when your business runs out of cash, before it happens',
    lead: 'Enter your sales, your costs and when your customers pay. The simulator draws your cash balance month by month for twelve months, with Ramadan and summer, salaries and rent, loan repayments and quarterly VAT. Then it tells you, in riyals, when the gap comes, why, and which move protects you most.',
    c1: 'Ramadan and summer seasonality', c2: 'Paid now, after 30, 60, 90 days', c3: 'Approximate quarterly VAT', c4: 'Every action is a real re-run of the model',
    mainT: 'Your cash, month by month', scenAria: 'Scenario', sc_base: 'Base', sc_cautious: 'Cautious', sc_bad: 'Bad', sc_custom: 'Custom',
    d_base: 'Your numbers as entered', d_cautious: 'Sales −10%, customers 15 days later, costs +5%', d_bad: 'Sales −25%, 30 days later, costs +10%', d_custom: 'From the sliders above',
    slAria: 'Scenario sliders', slSales: 'Sales change', slDelay: 'Customers pay later by', slCosts: 'Costs change',
    kLow: 'Lowest cash', kRun: 'Cash lasts', kFin: 'Financing needed', kEnd: 'Cash at the end',
    hzAria: 'Simulation length', h12: '12 months', h24: '24 months', h36: '36 months', export: 'Export Excel', save: 'Save scenario', print: 'Print report',
    gExport: 'Excel export', gH24: '24-month simulation', gH36: '36-month simulation', gSave: 'Saving and comparing scenarios', gPrint: 'Printed report',
    inT: 'Your numbers', inSub: 'Amounts before VAT. Every change recalculates at once, and your draft stays in this browser.', reset: 'Back to the sample', tabsAria: 'Input sections',
    tStart: 'Start', tSales: 'Sales', tCol: 'Collection', tCost: 'Costs', tOb: 'Loans and purchases',
    fCompany: 'Business name', fOpening: 'Cash in the bank today', fMin: 'Safety minimum: the lowest balance you accept', fStartM: 'Start month', fStartY: 'Year', sar: 'SAR', sarMo: 'SAR a month', ofSales: '% of sales',
    fExisting: 'Running business: earlier invoices will be collected in the first months', fVat: 'VAT registered (quarterly return, 15%)',
    vatNote: 'VAT is an approximation: 15% of sales minus 15% of vatable costs, paid the month after each quarter ends. It is for planning, not tax advice. If you are not registered, enter costs including VAT.',
    fBase: 'Sales in a normal month', fPrice: 'Change your prices from month 1', seaT: 'Sales seasonality', seaPresetAria: 'Seasonality presets', spServices: 'Services (summer)', spRetail: 'Retail (Ramadan)', spFlat: 'Flat',
    seaHelp: 'Drag the bars, or focus and use the arrow keys. 100% = a normal month.', seaManual: 'Type the percentages', seaAria: 'Sales seasonality per month. Left and right arrows pick a month, up and down change it.',
    ramadan: 'Ramadan', summer: 'Summer', normal: 'normal', seaSel: function (m, v) { return m + ': ' + v + ' of a normal month →'; },
    colSub: 'Of every 100 riyals you sell, when does it reach you?', c0: 'Paid on invoice', c30: 'After 30 days', c60: 'After 60 days', c90: 'After 90 days',
    colOk: 'Total 100%', colBad: function (n) { return 'Total ' + n + '%: the rest is never collected'; }, colOver: function (n) { return 'Total ' + n + '%: I will scale it to 100%'; }, colAvg: function (d) { return 'Average collection ' + d + ' days'; },
    fCogs: 'Cost of sales (materials and direct labour)', fSup: 'When you pay suppliers', fRent: 'Rent', fRentF: 'How rent is paid', fSal: 'Salaries and GOSI', fMkt: 'Marketing', fOther: 'Other costs (power, telecom, government fees)',
    sup0: 'Right away', sup30: 'After 30 days', sup60: 'After 60 days', sup90: 'After 90 days', rf1: 'Monthly', rf3: 'Every 3 months in advance', rf6: 'Every 6 months in advance', rf12: 'Yearly in advance',
    costNote: 'Rent, marketing and cost of sales are treated as vatable; salaries and other costs are not.',
    loansT: 'Loan repayments', offT: 'One-off purchases', addLoan: 'Add a loan', addOff: 'Add a purchase', rm: 'Remove',
    lName: 'Description', lMonthly: 'Monthly repayment', lFrom: 'Starts in', lCount: 'Number of months', oAmount: 'Amount before VAT', oMonth: 'Month', oVat: 'VAT applies', newLoan: 'New loan', newOff: 'New purchase',
    lvT: 'What each action does to your lowest balance', lvSub: 'Every number here comes from re-running the whole model with that one change.', apply: 'Apply', undo: 'Undo last apply', lvNone: 'No action lifts the lowest balance with these numbers.',
    applied: function (t, v) { return 'Applied: ' + t + '. Lowest balance now ' + v; }, undone: 'Undone',
    goT: 'Where your cash goes over the period', netT: 'Net cash each month', beT: 'Cash break-even', beSub: function (a, p) { return 'Monthly sales that cover fixed costs and loan repayments. Your average is ' + a + ' (' + p + ').'; }, beAbove: 'above', beBelow: 'below', beNone: 'None: cost of sales is at or above price',
    oSup: 'Suppliers and cost of sales', oSal: 'Salaries', oRent: 'Rent', oMkt: 'Marketing', oOther: 'Other costs', oLoans: 'Loan repayments', oOff: 'One-off purchases', oVat: 'VAT',
    tbT: 'Month by month', tbAria: 'Table view', tbShort: 'Short', tbFull: 'Detailed',
    thMonth: 'Month', thSales: 'Sales', thIn: 'Collected', thOut: 'Paid out', thNet: 'Net', thClose: 'Closing cash', thAr: 'Owed by customers',
    pNeg: 'Short', pMin: 'Below minimum', pVat: 'VAT', total: 'Total',
    months: function (n) { return n === 1 ? '1 month' : n + ' months'; },
    runAll: function (n) { return 'All ' + n + ' months'; }, runSub: function (m) { return 'Short from ' + m; }, runOk: 'No shortfall', lowSub: function (m) { return 'in ' + m; }, finSub: function (v) { return 'to stay above ' + v; }, finNone: 'No financing needed', endSub: function (m) { return 'end of ' + m; },
    chartAria: 'Chart of the closing cash balance each month in the three scenarios', minLine: 'Safety minimum', negZone: 'Shortfall zone', lowCall: 'Lowest',
    savedT: 'Saved scenarios', saveName: 'Scenario name', saveBtn: 'Save', cmpOn: 'On chart', del: 'Remove', savedOk: 'Scenario saved',
    howT: 'How it works', how1t: 'Enter your numbers', how1: 'Or start from the technical-services sample and edit it. Amounts before VAT.', how2t: 'Move the scenarios', how2: 'See base, cautious and bad on one chart, and when each one enters the shortfall zone.', how3t: 'Read the diagnosis and act', how3: 'The DASHIO reading says when and why, and re-runs the model for each action so you know its effect in riyals.',
    honest: 'The simulator is automatic analysis in your browser, built on accounting rules and direct calculation. It is not a language model and it sends your data nowhere. Months are counted as 30 days, VAT is an invoice-basis estimate and Ramadan dates are approximate. Results are for planning and do not replace your accountant.',
    reset_ok: 'Back to the sample data'
  }
};
DK.init(P, D);
var $ = DK.$, $$ = DK.$$;
var SC = { base: '#2ED3C6', cautious: '#FFC857', bad: '#FF7A7A', custom: '#7FB2FF' };
var OUT_C = ['#2ED3C6', '#7FB2FF', '#FFC857', '#4E7BA6', '#B8E986', '#FF9F7A', '#9DB3C8', '#5AE0A8'];
var state = { model: E.sample(), scen: Object.assign({}, E.PRESETS.base), active: 'base', isSample: true, table: 'short', seaSel: 6, hidden: {}, undo: [] };
var draft = DK.load('draft', null);
if (draft && draft.model) { state.model = draft.model; state.scen = draft.scen || state.scen; state.isSample = false; }
state.model.horizon = DK.entitled() ? (state.model.horizon || 12) : 12;
var M = function (n) { return E.money(n, DK.lang); }, K = function (n) { return E.moneyK(n, DK.lang); };
var ml = function (i, short) { return E.monthLabel(state.model.start, i, DK.lang, short); };
var last = null;

/* ---------- scenario state ---------- */
function presetOf(s) { var k; for (k in E.PRESETS) { var p = E.PRESETS[k]; if (p.sales === s.sales && p.delay === s.delay && p.costs === s.costs) return k; } return 'custom'; }
function setScen(s, keepActive) { state.scen = { sales: +s.sales, delay: +s.delay, costs: +s.costs }; state.active = presetOf(state.scen); syncSliders(); schedule(); }
function syncSliders() {
  $('#sSales').value = state.scen.sales; $('#sDelay').value = state.scen.delay; $('#sCosts').value = state.scen.costs;
  $('#oSales').textContent = (state.scen.sales > 0 ? '+' : '') + state.scen.sales + '%';
  $('#oDelay').textContent = DK.lang === 'en' ? state.scen.delay + ' days' : state.scen.delay + ' يوماً';
  $('#oCosts').textContent = (state.scen.costs > 0 ? '+' : '') + state.scen.costs + '%';
  $$('#scenSeg button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-sc') === state.active)); if (b.getAttribute('data-sc') === 'custom') b.hidden = state.active !== 'custom'; });
}
['sSales', 'sDelay', 'sCosts'].forEach(function (id) { $('#' + id).addEventListener('input', function () { setScen({ sales: $('#sSales').value, delay: $('#sDelay').value, costs: $('#sCosts').value }); }); });
$$('#scenSeg button').forEach(function (b) { b.addEventListener('click', function () { var k = b.getAttribute('data-sc'); if (E.PRESETS[k]) setScen(E.PRESETS[k]); }); });

/* ---------- inputs ---------- */
function setV(el, v) { if (document.activeElement !== el) el.value = DK.fmt(Math.round(v * 100) / 100); }
function monthOptions(sel, val) { var h = ''; for (var i = 0; i < state.model.horizon; i++) h += '<option value="' + i + '"' + (i === val ? ' selected' : '') + '>' + DK.esc(ml(i)) + '</option>'; sel.innerHTML = h; }
function fillInputs() {
  var m = state.model;
  $('#fCompany').value = (m.company && m.company[DK.lang]) || (typeof m.company === 'string' ? m.company : '');
  $$('[data-k]').forEach(function (el) { setV(el, m[el.getAttribute('data-k')]); });
  $$('[data-c]').forEach(function (el) { setV(el, m.collect[+el.getAttribute('data-c')]); });
  setV($('#fPrice'), (m.priceFactor - 1) * 100);
  var ms = ''; for (var k = 1; k <= 12; k++) ms += '<option value="' + k + '"' + (k === m.start.m ? ' selected' : '') + '>' + DK.esc(DK.monthName(new Date(2027, k - 1, 1), true)) + '</option>';
  $('#fStartM').innerHTML = ms;
  var ys = ''; for (var y = 2026; y <= 2029; y++) ys += '<option' + (y === m.start.y ? ' selected' : '') + '>' + y + '</option>'; $('#fStartY').innerHTML = ys;
  $('#fExisting').checked = m.existing !== false; $('#fVat').checked = m.vat !== false;
  $('#fSup').innerHTML = [0, 30, 60, 90].map(function (d) { return '<option value="' + d + '"' + (d === Math.round(m.supplierDays) ? ' selected' : '') + '>' + DK.t('sup' + d) + '</option>'; }).join('');
  if ([0, 30, 60, 90].indexOf(Math.round(m.supplierDays)) < 0) $('#fSup').insertAdjacentHTML('beforeend', '<option selected value="' + m.supplierDays + '">' + m.supplierDays + '</option>');
  $('#fRentF').innerHTML = [1, 3, 6, 12].map(function (f) { return '<option value="' + f + '"' + (f === m.rentFreq ? ' selected' : '') + '>' + DK.t('rf' + f) + '</option>'; }).join('');
  drawItems(); drawSeasonGrid(); drawCollect();
}
function edited() { state.isSample = false; schedule(); }
$$('[data-k]').forEach(function (el) { el.addEventListener('input', function () { state.model[el.getAttribute('data-k')] = DK.num(el.value); edited(); }); el.addEventListener('blur', function () { setV(el, state.model[el.getAttribute('data-k')]); }); });
$$('[data-c]').forEach(function (el) { el.addEventListener('input', function () { state.model.collect[+el.getAttribute('data-c')] = Math.max(0, DK.num(el.value)); drawCollect(); edited(); }); });
$('#fPrice').addEventListener('input', function () { state.model.priceFactor = Math.max(0.05, 1 + DK.num($('#fPrice').value) / 100); edited(); });
$('#fCompany').addEventListener('input', function () { var v = $('#fCompany').value; state.model.company = { ar: v, en: v }; drawCompany(); edited(); });
$('#fStartM').addEventListener('change', function () { state.model.start.m = +$('#fStartM').value; drawItems(); edited(); });
$('#fStartY').addEventListener('change', function () { state.model.start.y = +$('#fStartY').value; drawItems(); edited(); });
$('#fExisting').addEventListener('change', function () { state.model.existing = $('#fExisting').checked; edited(); });
$('#fVat').addEventListener('change', function () { state.model.vat = $('#fVat').checked; edited(); });
$('#fSup').addEventListener('change', function () { state.model.supplierDays = +$('#fSup').value; edited(); });
$('#fRentF').addEventListener('change', function () { state.model.rentFreq = +$('#fRentF').value; edited(); });

function drawCollect() {
  var c = state.model.collect, tot = c.reduce(function (a, b) { return a + b; }, 0), cols = ['#2ED3C6', '#7FB2FF', '#FFC857', '#FF9F7A'];
  var scale = Math.max(100, tot);
  $('#colStk').innerHTML = c.map(function (v, i) { return '<i style="width:' + (v / scale * 100).toFixed(2) + '%;background:' + cols[i] + '"></i>'; }).join('');
  var r = Math.round(tot * 10) / 10;
  $('#colSum').innerHTML = Math.abs(tot - 100) < 0.5 ? '<span class="pill good">' + DK.esc(DK.t('colOk')) + '</span>' : '<span class="pill ' + (tot < 100 ? 'bad' : 'warn') + '">' + DK.esc(tot < 100 ? DK.t('colBad', r) : DK.t('colOver', r)) + '</span>';
  var sh = E.shares(c), p = sh.p.reduce(function (a, b) { return a + b; }, 0) || 1, d = [0, 30, 60, 90].reduce(function (a, b, i) { return a + sh.p[i] * b; }, 0) / p;
  $('#colAvg').textContent = DK.t('colAvg', Math.round(d));
}

/* loans and one-off purchases */
function drawItems() {
  var m = state.model, L = DK.lang;
  $('#loans').innerHTML = m.loans.map(function (l, j) {
    return '<div class="cf-item"><label class="wide"><span>' + DK.esc(DK.t('lName')) + '</span><input class="plain" style="margin-top:4px" data-l="' + j + '" data-f="label" value="' + DK.esc((l.label && l.label[L]) || l.label || '') + '"></label>' +
      '<label><span>' + DK.esc(DK.t('lMonthly')) + '</span><div class="field"><input inputmode="decimal" data-l="' + j + '" data-f="monthly" value="' + DK.fmt(l.monthly) + '"></div></label>' +
      '<label><span>' + DK.esc(DK.t('lFrom')) + '</span><div class="field"><select data-l="' + j + '" data-f="from"></select></div></label>' +
      '<label><span>' + DK.esc(DK.t('lCount')) + '</span><div class="field"><input inputmode="numeric" data-l="' + j + '" data-f="count" value="' + l.count + '"></div></label>' +
      '<button type="button" class="ghost sm rm" data-rml="' + j + '">' + DK.esc(DK.t('rm')) + '</button></div>';
  }).join('');
  $('#offs').innerHTML = m.oneoffs.map(function (o, j) {
    return '<div class="cf-item"><label class="wide"><span>' + DK.esc(DK.t('lName')) + '</span><input class="plain" style="margin-top:4px" data-o="' + j + '" data-f="label" value="' + DK.esc((o.label && o.label[L]) || o.label || '') + '"></label>' +
      '<label><span>' + DK.esc(DK.t('oAmount')) + '</span><div class="field"><input inputmode="decimal" data-o="' + j + '" data-f="amount" value="' + DK.fmt(o.amount) + '"></div></label>' +
      '<label><span>' + DK.esc(DK.t('oMonth')) + '</span><div class="field"><select data-o="' + j + '" data-f="month"></select></div></label>' +
      '<label class="toggle"><input type="checkbox" data-o="' + j + '" data-f="vatable"' + (o.vatable ? ' checked' : '') + '><span>' + DK.esc(DK.t('oVat')) + '</span></label>' +
      '<button type="button" class="ghost sm rm" data-rmo="' + j + '">' + DK.esc(DK.t('rm')) + '</button></div>';
  }).join('');
  $$('#loans select').forEach(function (s) { monthOptions(s, m.loans[+s.getAttribute('data-l')].from); });
  $$('#offs select').forEach(function (s) { monthOptions(s, m.oneoffs[+s.getAttribute('data-o')].month); });
}
function itemInput(e) {
  var el = e.target, f = el.getAttribute('data-f'); if (!f) return;
  var isL = el.hasAttribute('data-l'), list = isL ? state.model.loans : state.model.oneoffs, it = list[+el.getAttribute(isL ? 'data-l' : 'data-o')];
  if (f === 'label') it.label = { ar: el.value, en: el.value };
  else if (f === 'vatable') it.vatable = el.checked;
  else it[f] = Math.max(0, Math.round(DK.num(el.value) * (f === 'monthly' || f === 'amount' ? 100 : 1)) / (f === 'monthly' || f === 'amount' ? 100 : 1));
  edited();
}
['loans', 'offs'].forEach(function (id) { $('#' + id).addEventListener('input', itemInput); $('#' + id).addEventListener('change', itemInput); $('#' + id).addEventListener('click', function (e) {
  var b = e.target.closest('button'); if (!b) return;
  if (b.hasAttribute('data-rml')) state.model.loans.splice(+b.getAttribute('data-rml'), 1);
  if (b.hasAttribute('data-rmo')) state.model.oneoffs.splice(+b.getAttribute('data-rmo'), 1);
  drawItems(); edited();
}); });
$('#addLoan').addEventListener('click', function () { state.model.loans.push({ label: { ar: DK.t('newLoan'), en: DK.t('newLoan') }, monthly: 5000, from: 0, count: 12 }); drawItems(); edited(); var f = $$('#loans input[data-f=label]').pop(); if (f) f.focus(); });
$('#addOff').addEventListener('click', function () { state.model.oneoffs.push({ label: { ar: DK.t('newOff'), en: DK.t('newOff') }, month: 3, amount: 20000, vatable: true }); drawItems(); edited(); var f = $$('#offs input[data-f=label]').pop(); if (f) f.focus(); });

/* tabs (keyboard: arrows move between tabs) */
var tabs = $$('[role=tab]');
function selectTab(t, focus) { tabs.forEach(function (x) { var on = x === t; x.setAttribute('aria-selected', String(on)); x.tabIndex = on ? 0 : -1; $('#' + x.getAttribute('aria-controls')).hidden = !on; }); if (focus) t.focus(); if (t.id === 't-sales') drawSeason(); }
tabs.forEach(function (t, i) { t.addEventListener('click', function () { selectTab(t); }); t.addEventListener('keydown', function (e) {
  var d = { ArrowRight: DK.lang === 'ar' ? -1 : 1, ArrowLeft: DK.lang === 'ar' ? 1 : -1 }[e.key]; if (d) { e.preventDefault(); selectTab(tabs[(i + d + tabs.length) % tabs.length], true); } }); });

/* ---------- seasonality editor: drag bars, or keyboard ---------- */
var NS = 'http://www.w3.org/2000/svg', sea = { svg: null, bars: [], vals: [], w: 0 };
function sv(tag, a) { var e = document.createElementNS(NS, tag); for (var k in a) e.setAttribute(k, a[k]); return e; }
function seaGeom() { var W = Math.max(260, $('#sea').clientWidth - 8), H = 190, top = 26, bot = 26, mx = Math.max(2, Math.ceil(Math.max.apply(null, state.model.season) * 4) / 4); return { W: W, H: H, top: top, bot: bot, mx: mx, cw: W / 12, Y: function (v) { return top + (mx - v) * (H - top - bot) / mx; } }; }
function colX(g, c) { var x = c * g.cw; return DK.lang === 'ar' ? g.W - x - g.cw : x; }
function drawSeason() {
  var h = $('#sea'); if (!h.clientWidth) return;
  var g = seaGeom(), s = state.model.season, rm = E.ramadanMonths(state.model.start.y), wide = g.cw >= 46;
  h.innerHTML = ''; var svg = sv('svg', { viewBox: '0 0 ' + g.W + ' ' + g.H, width: g.W, height: g.H, 'aria-hidden': 'true' });
  function band(list, txt) { if (!list.length) return; list = list.slice().sort(function (a, b) { return a - b; }); var groups = [[list[0]]]; for (var i = 1; i < list.length; i++) { if (list[i] === list[i - 1] + 1) groups[groups.length - 1].push(list[i]); else groups.push([list[i]]); }
    groups.forEach(function (gr) { var x0 = Math.min(colX(g, gr[0] - 1), colX(g, gr[gr.length - 1] - 1)), w = g.cw * gr.length; svg.appendChild(sv('rect', { x: x0 + 1, y: 2, width: w - 2, height: g.H - g.bot - 2, rx: 8, class: 'band' })); var t = sv('text', { x: x0 + w / 2, y: 16, 'text-anchor': 'middle', class: 'band-t' }); t.textContent = txt; svg.appendChild(t); }); }
  band(rm.ramadan.concat(rm.eid && rm.ramadan.indexOf(rm.eid) < 0 ? [rm.eid] : []), DK.t('ramadan'));
  band([6, 7, 8].filter(function (x) { return rm.ramadan.indexOf(x) < 0; }), DK.t('summer'));
  var y1 = g.Y(1); svg.appendChild(sv('line', { x1: 0, x2: g.W, y1: y1, y2: y1, class: 'one' }));
  sea.bars = []; sea.vals = [];
  for (var c = 0; c < 12; c++) {
    var x = colX(g, c), bw = g.cw * 0.56, bx = x + (g.cw - bw) / 2, yv = g.Y(s[c]);
    var r = sv('rect', { x: bx, y: yv, width: bw, height: Math.max(1, g.Y(0) - yv), rx: 5, class: 'b' + (c === state.seaSel ? ' on' : '') });
    var hd = sv('rect', { x: bx - 2, y: yv - 3, width: bw + 4, height: 6, rx: 3, class: 'h', opacity: c === state.seaSel ? 1 : 0.35 });
    svg.appendChild(r); svg.appendChild(hd);
    var vt = sv('text', { x: x + g.cw / 2, y: yv - 8, 'text-anchor': 'middle' }); vt.textContent = Math.round(s[c] * 100) + '%'; vt.style.display = wide || c === state.seaSel ? '' : 'none'; svg.appendChild(vt);
    var lt = sv('text', { x: x + g.cw / 2, y: g.H - 8, 'text-anchor': 'middle' }); lt.textContent = wide ? DK.monthName(new Date(2027, c, 1), true) : String(c + 1); svg.appendChild(lt);
    sea.bars.push({ r: r, hd: hd, vt: vt }); 
  }
  h.appendChild(svg); sea.svg = svg; sea.g = g;
  h.setAttribute('aria-label', DK.t('seaAria'));
  seaReadout();
}
function seaUpdate() { // update bars in place (keeps pointer capture while dragging)
  var g = sea.g, s = state.model.season, wide = g.cw >= 46; if (!g) return;
  if (Math.max.apply(null, s) > g.mx || g.mx > 2 && Math.max.apply(null, s) < g.mx - 0.5) { drawSeason(); return; }
  sea.bars.forEach(function (b, c) { var yv = g.Y(s[c]); b.r.setAttribute('y', yv); b.r.setAttribute('height', Math.max(1, g.Y(0) - yv)); b.r.setAttribute('class', 'b' + (c === state.seaSel ? ' on' : '')); b.hd.setAttribute('y', yv - 3); b.hd.setAttribute('opacity', c === state.seaSel ? 1 : 0.35); b.vt.setAttribute('y', yv - 8); b.vt.textContent = Math.round(s[c] * 100) + '%'; b.vt.style.display = wide || c === state.seaSel ? '' : 'none'; });
  seaReadout();
}
function seaReadout() { var c = state.seaSel, v = state.model.season[c]; $('#seaRo').innerHTML = '<span>' + DK.esc(DK.t('seaSel', DK.monthName(new Date(2027, c, 1), true), Math.round(v * 100) + '%')) + '</span><b>' + DK.esc(M(state.model.baseSales * v)) + '</b>'; var gi = $$('#seaGrid input')[c]; if (gi && document.activeElement !== gi) gi.value = Math.round(v * 100); }
function seaSet(c, v) { state.seaSel = c; state.model.season[c] = Math.round(Math.max(0, Math.min(3, v)) * 20) / 20; state.isSample = false; seaUpdate(); markPreset(); schedule(); }
(function () {
  var el = $('#sea'), drag = false;
  function at(e) { var b = sea.svg.getBoundingClientRect(), g = sea.g, x = (e.clientX - b.left) * g.W / b.width, y = (e.clientY - b.top) * g.H / b.height;
    var c = Math.floor(x / g.cw); if (DK.lang === 'ar') c = 11 - c; c = Math.max(0, Math.min(11, c)); var v = (g.Y(0) - y) / (g.Y(0) - g.Y(1)); return { c: c, v: v }; }
  el.addEventListener('pointerdown', function (e) { if (!sea.svg) return; drag = true; try { el.setPointerCapture(e.pointerId); } catch (x) { } var p = at(e); seaSet(p.c, p.v); e.preventDefault(); });
  el.addEventListener('pointermove', function (e) { if (!drag) return; var p = at(e); seaSet(p.c, p.v); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (ev) { el.addEventListener(ev, function () { drag = false; }); });
  el.addEventListener('keydown', function (e) {
    var c = state.seaSel, v = state.model.season[c], fwd = DK.lang === 'ar' ? -1 : 1;
    if (e.key === 'ArrowRight') { state.seaSel = (c + fwd + 12) % 12; seaUpdate(); }
    else if (e.key === 'ArrowLeft') { state.seaSel = (c - fwd + 12) % 12; seaUpdate(); }
    else if (e.key === 'ArrowUp') seaSet(c, v + 0.05); else if (e.key === 'ArrowDown') seaSet(c, v - 0.05);
    else if (e.key === 'PageUp') seaSet(c, v + 0.2); else if (e.key === 'PageDown') seaSet(c, v - 0.2); else return;
    e.preventDefault();
  });
})();
function drawSeasonGrid() {
  $('#seaGrid').innerHTML = state.model.season.map(function (v, c) { return '<label><span>' + DK.esc(DK.monthName(new Date(2027, c, 1), true)) + '</span><div class="field"><input inputmode="decimal" data-sm="' + c + '" value="' + Math.round(v * 100) + '"><span>%</span></div></label>'; }).join('');
}
$('#seaGrid').addEventListener('input', function (e) { var c = e.target.getAttribute('data-sm'); if (c === null) return; state.seaSel = +c; state.model.season[+c] = Math.max(0, Math.min(3, DK.num(e.target.value) / 100)); state.isSample = false; seaUpdate(); markPreset(); schedule(); });
function markPreset() { var y = state.model.start.y; $$('#seaSeg button').forEach(function (b) { var p = E.seasonPreset(b.getAttribute('data-sp'), y); b.setAttribute('aria-pressed', String(p.every(function (v, i) { return Math.abs(v - state.model.season[i]) < 0.001; }))); }); }
$$('#seaSeg button').forEach(function (b) { b.addEventListener('click', function () { state.model.season = E.seasonPreset(b.getAttribute('data-sp'), state.model.start.y); state.isSample = false; drawSeason(); drawSeasonGrid(); markPreset(); schedule(); }); });

/* ---------- main chart: three scenarios, shortfall zone, safety line, lowest point, tooltip ---------- */
function drawChart(series, res) {
  var h = $('#chart'); var W = Math.max(280, h.clientWidth), narrow = W < 560, H = narrow ? 250 : 320, padL = narrow ? 46 : 60, padR = 14, padT = 18, padB = 30, n = series[0].values.length, rtl = DK.lang === 'ar', mb = state.model.minBalance;
  var all = [0, mb]; series.forEach(function (s) { if (!s.hide) all = all.concat(s.values); });
  var mx = Math.max.apply(null, all), mn = Math.min.apply(null, all), span = mx - mn || 1; mx += span * 0.08; mn -= span * 0.08;
  var stepV = nice(span / 4); mx = Math.ceil(mx / stepV) * stepV; mn = Math.floor(mn / stepV) * stepV;
  function X(i) { var x = padL + (n <= 1 ? 0 : i * (W - padL - padR) / (n - 1)); return rtl ? W - x : x; }
  function Y(v) { return padT + (mx - v) * (H - padT - padB) / ((mx - mn) || 1); }
  var svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, 'aria-hidden': 'true' });
  var defs = sv('defs', {}), gr = sv('linearGradient', { id: 'cfA', x1: 0, y1: 0, x2: 0, y2: 1 }), act = series.filter(function (s) { return s.active; })[0];
  gr.appendChild(sv('stop', { offset: '0%', 'stop-color': act.color, 'stop-opacity': '.28' })); gr.appendChild(sv('stop', { offset: '100%', 'stop-color': act.color, 'stop-opacity': '0' })); defs.appendChild(gr); svg.appendChild(defs);
  var xa = rtl ? padR : padL, xb = rtl ? W - padL : W - padR;
  if (mn < 0) { svg.appendChild(sv('rect', { x: Math.min(xa, xb), y: Y(0), width: Math.abs(xb - xa), height: Y(mn) - Y(0), class: 'negzone' })); var nt = sv('text', { x: rtl ? xa + 6 : xb - 6, y: Y(mn) - 8, 'text-anchor': 'end', class: 'neg-t' }); nt.textContent = DK.t('negZone'); svg.appendChild(nt); }
  for (var v = mn; v <= mx + 1e-6; v += stepV) { var y = Y(v); svg.appendChild(sv('line', { x1: xa, x2: xb, y1: y, y2: y, class: Math.abs(v) < 1e-6 ? 'zero' : 'grid' })); var t = sv('text', { x: rtl ? W - 4 : 4, y: y + 4, 'text-anchor': 'start' }); t.textContent = axis(v); svg.appendChild(t); }
  if (mb > 0) { svg.appendChild(sv('line', { x1: xa, x2: xb, y1: Y(mb), y2: Y(mb), class: 'minl' })); var mt = sv('text', { x: rtl ? xa + 6 : xb - 6, y: Y(mb) - 6, 'text-anchor': 'end', class: 'minl-t' }); mt.textContent = DK.t('minLine') + ' ' + axis(mb); svg.appendChild(mt); }
  var labs = series[0].labels, step = Math.max(1, Math.ceil(n / Math.max(2, Math.floor((W - padL) / (narrow ? 52 : 64)))));
  labs.forEach(function (l, i) { if (i % step && i !== n - 1) return; if (i === n - 1 && i % step && (n - 1) % step < step / 2) return; var tx = sv('text', { x: X(i), y: H - 9, 'text-anchor': 'middle' }); tx.textContent = l; svg.appendChild(tx); });
  var ordered = series.filter(function (s) { return !s.active && !s.hide; }).concat([act]);
  ordered.forEach(function (s) {
    var d = s.values.map(function (val, i) { return (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(val).toFixed(1); }).join('');
    if (s.active) svg.appendChild(sv('path', { d: d + 'L' + X(n - 1) + ' ' + Y(Math.max(mn, 0)) + 'L' + X(0) + ' ' + Y(Math.max(mn, 0)) + 'Z', fill: 'url(#cfA)' }));
    svg.appendChild(sv('path', { d: d, class: 'ln', stroke: s.color, 'stroke-width': s.active ? 3 : 1.8, opacity: s.active ? 1 : 0.75, 'stroke-dasharray': s.dash ? '6 5' : '' }));
    if (s.active) s.values.forEach(function (val, i) { if (val < 0) svg.appendChild(sv('circle', { cx: X(i), cy: Y(val), r: 3.5, fill: '#FF7A7A' })); });
  });
  // lowest point of the active scenario
  var li = res.lowest.i, lv = res.lowest.value, lx = X(li), ly = Y(lv);
  svg.appendChild(sv('circle', { cx: lx, cy: ly, r: 9, fill: 'none', stroke: lv < 0 ? '#FF7A7A' : act.color, 'stroke-width': 2 }));
  svg.appendChild(sv('circle', { cx: lx, cy: ly, r: 4, fill: '#fff' }));
  var below = ly < H - padB - 40, ct = sv('text', { x: lx, y: below ? ly + 26 : ly - 16, 'text-anchor': 'middle', class: 'callout' });
  ct.textContent = DK.t('lowCall') + ' ' + axisMoney(lv); svg.appendChild(ct);
  var bb = null; h.innerHTML = ''; h.appendChild(svg);
  try { bb = ct.getBBox(); if (bb.x < 2) ct.setAttribute('x', lx + (2 - bb.x)); else if (bb.x + bb.width > W - 2) ct.setAttribute('x', lx - (bb.x + bb.width - W + 2)); } catch (e) { }
  var guide = sv('line', { x1: 0, x2: 0, y1: padT, y2: H - padB, class: 'guide', visibility: 'hidden' }); svg.appendChild(guide);
  var tip = document.createElement('div'); tip.className = 'cf-tip'; tip.hidden = true; h.appendChild(tip);
  function show(i) {
    i = Math.max(0, Math.min(n - 1, i)); h._cur = i; var x = X(i); guide.setAttribute('x1', x); guide.setAttribute('x2', x); guide.setAttribute('visibility', 'visible');
    tip.innerHTML = '<b>' + DK.esc(ml(i)) + '</b>' + series.filter(function (s) { return !s.hide; }).map(function (s) { return '<div><span><i style="background:' + s.color + '"></i>' + DK.esc(s.name) + '</span><span>' + DK.esc(M(s.values[i])) + '</span></div>'; }).join('');
    tip.hidden = false; var tw = tip.offsetWidth, px = x * h.clientWidth / W, left = px > h.clientWidth / 2 ? px - tw - 14 : px + 14; tip.style.left = Math.max(0, Math.min(h.clientWidth - tw, left)) + 'px';
  }
  function hide() { tip.hidden = true; guide.setAttribute('visibility', 'hidden'); }
  function idx(e) { var b = svg.getBoundingClientRect(), x = (e.clientX - b.left) * W / b.width; var f = ((rtl ? W - x : x) - padL) / ((W - padL - padR) / Math.max(1, n - 1)); return Math.round(f); }
  svg.addEventListener('pointermove', function (e) { show(idx(e)); }); svg.addEventListener('pointerdown', function (e) { show(idx(e)); }); svg.addEventListener('pointerleave', hide);
  h.onkeydown = function (e) { var d = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1 }[e.key]; if (d) { e.preventDefault(); show((h._cur === undefined ? res.lowest.i : h._cur) + d); } else if (e.key === 'Escape') hide(); };
  h.onblur = hide;
  h.setAttribute('aria-label', DK.t('chartAria') + '. ' + DK.t('lowCall') + ' ' + M(lv) + ' ' + ml(li));
}
function nice(x) { if (x <= 0) return 1; var p = Math.pow(10, Math.floor(Math.log10(x))), f = x / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; }
function axis(v) { var a = Math.abs(v), s; if (a >= 1e6) s = DK.fmt(v / 1e6, a >= 1e7 ? 0 : 1) + (DK.lang === 'en' ? 'M' : ' مليون'); else if (a >= 1000) s = DK.fmt(Math.round(v / 1000), 0) + (DK.lang === 'en' ? 'K' : ' ألف'); else s = DK.fmt(Math.round(v), 0); return v < 0 && DK.lang === 'ar' ? '\u2066' + s.replace(/ (ألف|مليون)$/, '') + '\u2069' + (a >= 1e6 ? ' مليون' : a >= 1000 ? ' ألف' : '') : s; }
function axisMoney(v) { return K(v); }

/* ---------- KPIs, comparison, levers, outflows, table ---------- */
function kpi(label, val, sub, cls, alert) { return '<div class="kpi' + (alert ? ' alert' : '') + '"><span>' + DK.esc(label) + '</span><b class="' + (cls || '') + '">' + DK.esc(val) + '</b><i>' + DK.esc(sub) + '</i></div>'; }
function drawKpis(r) {
  var m = r.model, N = r.horizon;
  $('#kpis').innerHTML = kpi(DK.t('kLow'), M(r.lowest.value), DK.t('lowSub', ml(r.lowest.i)), r.lowest.value < 0 ? 'neg' : (r.lowest.value < m.minBalance ? '' : 'ok'), r.lowest.value < 0) +
    kpi(DK.t('kRun'), r.firstNeg < 0 ? DK.t('runAll', N) : DK.t('months', r.firstNeg), r.firstNeg < 0 ? DK.t('runOk') : DK.t('runSub', ml(r.firstNeg)), r.firstNeg < 0 ? 'ok' : 'neg') +
    kpi(DK.t('kFin'), r.financeNeeded > 0 ? M(r.financeNeeded) : '0', r.financeNeeded > 0 ? DK.t('finSub', M(m.minBalance)) : DK.t('finNone'), r.financeNeeded > 0 ? '' : 'ok') +
    kpi(DK.t('kEnd'), M(r.endCash), DK.t('endSub', ml(N - 1)), r.endCash < 0 ? 'neg' : '');
}
function drawCompare(runs) {
  $('#cmp').innerHTML = ['base', 'cautious', 'bad'].map(function (k) { var r = runs[k];
    return '<button type="button" data-cmp="' + k + '" aria-pressed="' + (state.active === k) + '" style="--c:' + SC[k] + '"><span class="nm"><i></i>' + DK.esc(DK.t('sc_' + k)) + '</span><span class="d">' + DK.esc(DK.t('d_' + k)) + '</span>' +
      '<span class="v' + (r.lowest.value < 0 ? ' neg' : '') + '">' + DK.esc(M(r.lowest.value)) + '</span><span class="s">' + DK.esc(DK.t('kLow') + ' · ' + ml(r.lowest.i)) + '</span><span class="s">' + DK.esc(DK.t('kFin') + ': ' + (r.financeNeeded > 0 ? M(r.financeNeeded) : '0')) + '</span></button>'; }).join('');
}
$('#cmp').addEventListener('click', function (e) { var b = e.target.closest('[data-cmp]'); if (b) setScen(E.PRESETS[b.getAttribute('data-cmp')]); });
function drawLegend(series) {
  $('#legend').innerHTML = series.map(function (s) { return '<li><button type="button" class="lg" data-lg="' + s.key + '" aria-pressed="' + (!s.hide) + '"><i style="background:' + s.color + '"></i>' + DK.esc(s.name) + '</button></li>'; }).join('') +
    (state.model.minBalance > 0 ? '<li class="mn"><i style="background:var(--warn);height:3px;width:16px;border-radius:2px"></i>' + DK.esc(DK.t('minLine')) + '</li>' : '');
}
$('#legend').addEventListener('click', function (e) { var b = e.target.closest('[data-lg]'); if (!b) return; var k = b.getAttribute('data-lg'); if (k === state.active) return; state.hidden[k] = !state.hidden[k]; schedule(); });
function drawLevers(levers, res) {
  var ul = $('#levers'); if (!levers.length) { ul.innerHTML = '<li><span class="t">' + DK.esc(DK.t('lvNone')) + '</span></li>'; return; }
  var mx = Math.max.apply(null, levers.map(function (l) { return Math.max(l.gain, 1); }));
  ul.innerHTML = levers.map(function (l, i) {
    return '<li class="' + (i < 3 ? 'top' : '') + '"><span class="t">' + (i < 3 ? '<span class="rk">' + (i + 1) + '</span>' : '') + DK.esc(E.leverText(l, res, DK.lang)) + '</span><span class="g">+' + DK.esc(K(l.gain)) + '</span>' +
      '<button type="button" class="sm ap" data-ap="' + i + '">' + DK.esc(DK.t('apply')) + '</button>' +
      '<span class="bar"><i style="width:' + (Math.max(l.gain, 0) / mx * 100).toFixed(1) + '%"></i></span>' +
      '<span class="why">' + DK.esc((DK.lang === 'en' ? 'Lowest balance becomes ' : 'أدنى رصيد يصبح ') + M(l.newLowest)) + '</span></li>';
  }).join('');
  ul._levers = levers; ul._res = res;
}
$('#levers').addEventListener('click', function (e) {
  var b = e.target.closest('[data-ap]'); if (!b) return; var ul = $('#levers'), l = ul._levers[+b.getAttribute('data-ap')];
  state.undo.push(JSON.stringify(state.model)); var keepH = state.model.horizon, keepCo = state.model.company;
  state.model = JSON.parse(JSON.stringify(l.model)); state.model.horizon = keepH; state.model.company = keepCo; state.isSample = false;
  fillInputs(); drawSeason(); markPreset(); compute(); $('#bUndo').hidden = false;
  DK.toast(DK.t('applied', E.leverText(l, ul._res, DK.lang), M(last.result.lowest.value)));
});
$('#bUndo').addEventListener('click', function () { var s = state.undo.pop(); if (!s) return; state.model = JSON.parse(s); fillInputs(); drawSeason(); markPreset(); compute(); $('#bUndo').hidden = !state.undo.length; DK.toast(DK.t('undone')); });
function drawOut(r) {
  var T = r.totals, items = [['oSup', T.cogsPaid], ['oSal', T.salaries], ['oVat', T.vat], ['oRent', T.rent], ['oOff', T.oneoffs], ['oLoans', T.loans], ['oOther', T.other], ['oMkt', T.marketing]]
    .filter(function (x) { return x[1] > 0.5; }).sort(function (a, b) { return b[1] - a[1]; });
  var tot = items.reduce(function (a, x) { return a + x[1]; }, 0) || 1;
  DK.barList($('#outBars'), items.map(function (x, i) { return { label: DK.t(x[0]), value: x[1], tone: i === 0 ? 'on' : '' }; }), function (v) { return K(v) + ' · ' + Math.round(v / tot * 100) + '%'; });
  drawNet(r);
  var be = r.breakEven.cash, h = '';
  if (!isFinite(be)) h = '<div><span class="sub">' + DK.esc(DK.t('beT')) + '</span><br><b class="neg" style="color:var(--bad);font-size:16px">' + DK.esc(DK.t('beNone')) + '</b></div>';
  else {
    var p = Math.round(Math.abs(r.avgSales / be - 1) * 100) + '% ' + (r.avgSales >= be ? DK.t('beAbove') : DK.t('beBelow')), scale = Math.max(be, r.avgSales) * 1.15 || 1;
    h = '<div><span class="sub">' + DK.esc(DK.t('beT')) + '</span><br><b>' + DK.esc(M(be)) + '</b></div><span class="pill ' + (r.avgSales >= be ? 'good' : 'bad') + '">' + DK.esc(p) + '</span>' +
      '<div class="m"><i style="width:' + (r.avgSales / scale * 100).toFixed(1) + '%"></i><s style="inset-inline-start:' + (be / scale * 100).toFixed(1) + '%"></s></div><p class="sub" style="grid-column:1/-1">' + DK.esc(DK.t('beSub', M(r.avgSales), p)) + '</p>';
  }
  $('#be').innerHTML = h;
}
function drawNet(r) { // monthly net bars; SVG text in RTL: anchor 'start' puts the right edge at x
  var h = $('#netChart'), W = Math.max(260, h.clientWidth), H = 170, padL = 50, padR = 6, padT = 10, padB = 24, n = r.rows.length, rtl = DK.lang === 'ar';
  var vals = r.rows.map(function (x) { return x.net; }), mx = Math.max.apply(null, vals.concat([0])), mn = Math.min.apply(null, vals.concat([0])), st = nice((mx - mn || 1) / 3);
  mx = Math.ceil(mx / st) * st; mn = Math.floor(mn / st) * st; if (mx === mn) mx = mn + st;
  var Y = function (v) { return padT + (mx - v) * (H - padT - padB) / (mx - mn); }, bw = (W - padL - padR) / n;
  var svg = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, role: 'img', 'aria-label': DK.t('netT') });
  for (var v = mn; v <= mx + 1e-6; v += st) { var y = Y(v); svg.appendChild(sv('line', { x1: rtl ? padR : padL, x2: rtl ? W - padL : W - padR, y1: y, y2: y, class: Math.abs(v) < 1e-6 ? 'zero' : 'grid' })); var t = sv('text', { x: rtl ? W - 2 : 2, y: y + 4, 'text-anchor': 'start' }); t.textContent = axis(v); svg.appendChild(t); }
  var step = Math.max(1, Math.ceil(n / Math.floor((W - padL) / 46)));
  vals.forEach(function (v, i) { var x0 = padL + i * bw + bw * 0.2, x = rtl ? W - x0 - bw * 0.6 : x0;
    svg.appendChild(sv('rect', { x: x, y: Y(Math.max(v, 0)), width: bw * 0.6, height: Math.max(1, Math.abs(Y(v) - Y(0))), rx: 3, fill: v < 0 ? '#FF7A7A' : '#2ED3C6' }));
    if (i % step === 0) { var tx = sv('text', { x: x + bw * 0.3, y: H - 7, 'text-anchor': 'middle' }); tx.textContent = ml(i, true); svg.appendChild(tx); } });
  h.innerHTML = ''; h.appendChild(svg);
}
function drawTable(r) {
  var full = state.table === 'full', m = r.model, cols = full ? ['close', 'net', 'cashIn', 'cashOut', 'sales', 'cogsPaid', 'salaries', 'rent', 'marketing', 'other', 'loans', 'oneoffs', 'vat', 'ar'] : ['close', 'net', 'cashIn', 'cashOut', 'sales'];
  var names = { sales: 'thSales', cashIn: 'thIn', cashOut: 'thOut', net: 'thNet', close: 'thClose', ar: 'thAr', cogsPaid: 'oSup', salaries: 'oSal', rent: 'oRent', marketing: 'oMkt', other: 'oOther', loans: 'oLoans', oneoffs: 'oOff', vat: 'oVat' };
  var h = '<thead><tr><th>' + DK.esc(DK.t('thMonth')) + '</th>' + cols.map(function (c) { return '<th class="n' + (c === 'close' ? ' cl' : '') + '">' + DK.esc(DK.t(names[c])) + '</th>'; }).join('') + '</tr></thead><tbody>';
  r.rows.forEach(function (x) {
    var cls = x.close < 0 ? 'bad' : (x.close < m.minBalance ? 'warn' : ''), pills = (x.close < 0 ? '<span class="pill bad">' + DK.esc(DK.t('pNeg')) + '</span>' : (x.close < m.minBalance ? '<span class="pill warn">' + DK.esc(DK.t('pMin')) + '</span>' : '')) + (x.vatMonth ? '<span class="pill info">' + DK.esc(DK.t('pVat')) + '</span>' : '');
    h += '<tr class="' + cls + '"><td style="white-space:nowrap">' + DK.esc(ml(x.i)) + pills + '</td>' + cols.map(function (c) { var v = x[c]; return '<td class="n' + (c === 'close' ? ' cl' : '') + ((c === 'close' || c === 'net') && v < 0 ? ' neg' : '') + '"><bdi dir="ltr">' + DK.esc(DK.fmt(Math.round(v))) + '</bdi></td>'; }).join('') + '</tr>';
  });
  h += '</tbody><tfoot><tr><td>' + DK.esc(DK.t('total')) + '</td>' + cols.map(function (c) { var v = c === 'close' ? r.endCash : c === 'ar' ? r.rows[r.rows.length - 1].ar : r.rows.reduce(function (a, x) { return a + x[c]; }, 0); return '<td class="n' + (c === 'close' ? ' cl' : '') + '"><bdi dir="ltr">' + DK.esc(DK.fmt(Math.round(v))) + '</bdi></td>'; }).join('') + '</tr></tfoot>';
  $('#tbl').innerHTML = h;
}
$$('#tbSeg button').forEach(function (b) { b.addEventListener('click', function () { state.table = b.getAttribute('data-v'); $$('#tbSeg button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); drawTable(last.result); }); });
function drawCompany() { var c = state.model.company; $('#co').textContent = (c && (c[DK.lang] || c.ar)) || ''; var sb = $('#sampleBadge'); if (sb) sb.hidden = !state.isSample; }

/* ---------- compute + render ---------- */
var raf = 0;
function schedule() { if (raf) return; raf = requestAnimationFrame(function () { raf = 0; compute(); }); }
function compute() {
  var m = state.model, runs = {};
  ['base', 'cautious', 'bad'].forEach(function (k) { runs[k] = E.run(m, E.PRESETS[k]); });
  var rd = E.read(m, state.scen, DK.lang); last = rd; var res = rd.result;
  var labels = res.rows.map(function (x) { return ml(x.i, true) + (res.horizon > 12 && (x.m === 1 || x.i === 0) ? ' ' + String(x.y).slice(2) : ''); });
  var series = ['base', 'cautious', 'bad'].map(function (k) { return { key: k, name: DK.t('sc_' + k), color: SC[k], values: runs[k].rows.map(function (x) { return x.close; }), labels: labels, active: state.active === k, hide: state.active !== k && !!state.hidden[k] }; });
  if (state.active === 'custom') series.push({ key: 'custom', name: DK.t('sc_custom'), color: SC.custom, values: res.rows.map(function (x) { return x.close; }), labels: labels, active: true });
  (DK.load('saved', []) || []).forEach(function (s) { if (!s.on || !DK.entitled()) return; var r = E.run(Object.assign({}, s.model, { horizon: res.horizon }), s.scen); series.push({ key: 'sv-' + s.name, name: s.name, color: '#9DB3C8', dash: true, values: r.rows.map(function (x) { return x.close; }), labels: labels }); });
  drawKpis(res); drawChart(series, res); drawLegend(series.filter(function (s) { return s.key.indexOf('sv-') !== 0; })); drawCompare(runs);
  DK.analyst($('#ai'), { summary: rd.summary, insights: rd.insights });
  drawLevers(rd.levers, res); drawOut(res); drawTable(res); drawCompany(); syncSliders();
  DK.save('draft', { model: state.isSample ? null : m, scen: state.scen });
  if (state.isSample) try { localStorage.removeItem('dk-' + P.slug + '-draft'); } catch (e) { }
}

/* ---------- full version (locked in the trial) ---------- */
$$('#hzSeg button').forEach(function (b) { b.addEventListener('click', function () {
  var hz = +b.getAttribute('data-h'); if (hz > 12 && !DK.gate(hz === 24 ? 'gH24' : 'gH36')) return;
  state.model.horizon = hz; $$('#hzSeg button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); drawItems(); compute(); }); });
$('#bExport').addEventListener('click', function () {
  if (!DK.gate('gExport')) return;
  var L = DK.lang, r = last.result, rows = [[DK.t('mainT'), (state.model.company && state.model.company[L]) || ''], [], [last.summary], []].concat(last.insights.map(function (i) { return [i.title, i.body + (i.action ? ' ' + i.action : '')]; }));
  var cmp = [[DK.t('sc_base'), DK.t('kLow'), DK.t('kFin'), DK.t('kEnd')]].concat(['base', 'cautious', 'bad'].map(function (k) { var x = E.run(state.model, E.PRESETS[k]); return [DK.t('sc_' + k), Math.round(x.lowest.value), Math.round(x.financeNeeded), Math.round(x.endCash)]; }));
  cmp[0][0] = L === 'en' ? 'Scenario' : 'السيناريو';
  DK.exportXlsx('cashflow-' + r.model.start.y + '.xlsx', [{ name: L === 'en' ? 'Months' : 'الأشهر', rows: E.table(r, L) }, { name: L === 'en' ? 'Reading' : 'القراءة', rows: rows }, { name: L === 'en' ? 'Scenarios' : 'السيناريوهات', rows: cmp }]);
});
$('#bPrint').addEventListener('click', function () { if (DK.gate('gPrint')) window.print(); });
$('#bSave').addEventListener('click', function () { if (!DK.gate('gSave')) return; drawSaved(true); });
function drawSaved(open) {
  var box = $('#saved'), list = DK.load('saved', []) || []; box.hidden = !open && !list.length;
  box.innerHTML = '<p class="sec-h">' + DK.esc(DK.t('savedT')) + '</p><div class="row"><div class="field" style="flex:1;margin:0"><input id="svName" data-t-ph="saveName" placeholder="' + DK.esc(DK.t('saveName')) + '" aria-label="' + DK.esc(DK.t('saveName')) + '"></div><button type="button" class="primary sm" id="svGo">' + DK.esc(DK.t('saveBtn')) + '</button></div>' +
    list.map(function (s, i) { return '<div class="row"><label class="toggle" style="flex:1"><input type="checkbox" data-svon="' + i + '"' + (s.on ? ' checked' : '') + '><span>' + DK.esc(s.name) + ' · ' + DK.esc(DK.t('cmpOn')) + '</span></label><button type="button" class="ghost sm" data-svdel="' + i + '">' + DK.esc(DK.t('del')) + '</button></div>'; }).join('');
  $('#svGo').onclick = function () { var nm = $('#svName').value.trim() || (DK.t('sc_' + state.active) + ' ' + (list.length + 1)); list.push({ name: nm.slice(0, 40), model: JSON.parse(JSON.stringify(state.model)), scen: state.scen, on: true }); DK.save('saved', list); DK.toast(DK.t('savedOk')); drawSaved(true); compute(); };
  box.onchange = function (e) { var i = e.target.getAttribute('data-svon'); if (i === null) return; list[+i].on = e.target.checked; DK.save('saved', list); compute(); };
  box.onclick = function (e) { var i = e.target.getAttribute('data-svdel'); if (i === null) return; list.splice(+i, 1); DK.save('saved', list); drawSaved(true); compute(); };
}
$('#bReset').addEventListener('click', function () { state.model = E.sample(); state.scen = Object.assign({}, E.PRESETS.base); state.active = 'base'; state.isSample = true; state.undo = []; state.seaSel = 6; $('#bUndo').hidden = true; fillInputs(); drawSeason(); markPreset(); compute(); DK.toast(DK.t('reset_ok')); });

/* ---------- start ---------- */
document.addEventListener('dk:lang', function () { if (state.isSample) state.model.company = E.sample().company; fillInputs(); drawSeason(); compute(); });
var ro = window.ResizeObserver ? new ResizeObserver(function () { var w = $('#chart').clientWidth; if (Math.abs(w - (ro._w || 0)) > 4) { ro._w = w; if (last) compute(); } var sw = $('#sea').clientWidth; if (sw && Math.abs(sw - (ro._s || 0)) > 4) { ro._s = sw; drawSeason(); } }) : null;
state.active = presetOf(state.scen);
fillInputs(); markPreset(); compute(); drawSeason();
if (ro) { ro.observe($('#chart')); ro.observe($('#sea')); }
if (DK.entitled() && (DK.load('saved', []) || []).length) drawSaved(false);
})();
