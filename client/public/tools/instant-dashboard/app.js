{
const E = window.InstantDashEngine, TRIAL_ROWS = 200;
const P = { slug: 'instant-dashboard', name: { ar: 'الداشبورد الفوري', en: 'Instant Dashboard' }, tagline: { ar: 'داشبورد فوري لملف المبيعات', en: 'A dashboard from any sales file' }, status: 'trial',
  full: { ar: ['تحليل الملف كاملاً بلا حد للصفوف', 'تصدير الداشبورد PDF جاهز للطباعة والإرسال', 'ملف Excel بكل الملخصات: شهري، المنتجات، الفروع، العملاء، القراءة', 'حفظ ربط الأعمدة لملفك ليُفهم تلقائياً كل شهر'],
    en: ['Analyse the whole file, no row limit', 'Export the dashboard as a print-ready PDF', 'An Excel file of every summary: monthly, products, branches, customers, the reading', 'Save the column mapping so next month\'s file is understood instantly'] } };
const D = {
  ar: { eyebrow: 'داشبورد فوري · بدون إعداد', h1a: 'ارفع ملف مبيعاتك…', h1b: 'ويطلع لك داشبورد في ثوانٍ',
    lead: 'ملف Excel أو CSV كما يخرج من نظامك، حتى لو فيه عناوين فوق الجدول وصفوف إجماليات وأرقام هندية. DASHIO يفهم الأعمدة وحده، يبني المؤشرات والرسوم، ثم يقرأ لك النتيجة: من يقود المبيعات، أين التراجع، وما الذي تفعله بعدها.',
    c1: 'بدون قوالب ولا ترتيب مسبق', c2: 'يفهم العناوين العربية والإنجليزية', c3: 'توقع الشهر القادم', c4: 'ملفك لا يغادر جهازك',
    dropAria: 'ارفع ملف المبيعات', drop: 'اسحب ملف المبيعات هنا أو اضغط للاختيار', dropSub: 'Excel ‏(xlsx, xls) أو CSV · أي ترتيب للأعمدة',
    srcTitle: 'مصدر البيانات', nowShowing: 'تعرض الآن', sampleName: 'بيانات تجريبية: سلسلة مقاهي «ركن البن» (3 فروع)', backSample: 'ارجع للبيانات التجريبية', tryMessy: 'ليس عندك ملف؟ جرّب ملفاً فوضوياً', messyName: 'ملف فوضوي تجريبي: نفس بيانات المقاهي بعناوين وإجماليات وأرقام هندية', messyDone: v => 'نظّفت الفوضى كلها: النتيجة نفسها ' + v,
    rowsN: n => n + ' صف', speed: (n, s) => 'فهمت ' + n + ' صف وبنيت الداشبورد في ' + s + ' ثانية',
    mapTitle: 'فهمت ملفك هكذا', mapPill: (a, b) => a + ' من ' + b + ' أعمدة مفهومة', mapNote: 'إن أخطأت في عمود، غيّر دوره من القائمة وسيُعاد بناء الداشبورد فوراً.', saveMap: 'احفظ هذا الربط لملفاتك القادمة', gSave: 'حفظ ربط الأعمدة',
    role: 'الدور', ty_date: 'تاريخ', ty_number: 'رقم', ty_text: 'نص', ty_category: 'قائمة',
    r_date: 'التاريخ', r_amount: 'المبلغ', r_qty: 'الكمية', r_price: 'سعر الوحدة', r_cost: 'التكلفة', r_order: 'رقم الفاتورة', r_product: 'المنتج', r_category: 'الفئة', r_branch: 'الفرع/القناة', r_customer: 'العميل', r_person: 'البائع', r_dim: 'تصنيف آخر', r_ignore: 'تجاهل',
    lgTitle: n => 'وجدت الجدول تحت ' + n + (n === 1 ? ' سطر عنوان' : ' أسطر عنوان'), lgHead1: 'صف العناوين في أول سطر', lgTotals: n => 'تجاهلت صفوف الإجماليات والمجاميع (' + n + ')', lgHeaders: n => 'حذفت صف العناوين المكرر (' + n + ')',
    lgEmpty: n => 'تخطيت الصفوف الفارغة (' + n + ')', lgIndic: n => 'حوّلت الأرقام الهندية (' + n + ' خلية)', lgDates: (a, b) => 'قرأت التواريخ: ' + a + ' بصيغة Excel و' + b + ' مكتوبة كنص', lgTextNum: n => 'قرأت المبالغ المكتوبة كنص بفواصل أو عملة (' + n + ')',
    lgFilled: n => 'أكملت المبالغ الفارغة من الكمية × السعر (' + n + ')', lgNoDate: n => 'استبعدت صفوفاً بلا تاريخ مقروء (' + n + ')', lgNoAmt: n => 'استبعدت صفوفاً بلا مبلغ (' + n + ')', lgQP: 'لا يوجد عمود مبلغ: حسبت المبيعات = الكمية × السعر',
    lgGeneric: k => 'عاملت «' + k + '» كعملاء متفرقين لا كعميل واحد', lgTrial: (a, b) => 'التجربة: حللت أول ' + a + ' صف من ' + b,
    filters: 'التصفية', from: 'من شهر', to: 'إلى شهر', all: 'الكل', reset: 'إلغاء التصفية', clickHint: 'اضغط على أي سطر للتصفية', remove: v => 'إزالة تصفية ' + v,
    kTotal: 'إجمالي المبيعات', kOrders: 'عدد الفواتير', kRows: 'عدد العمليات', kAvg: 'متوسط الفاتورة', kAvgR: 'متوسط العملية', kUnits: 'الوحدات المباعة', kGrowth: 'النمو', kTop: 'أكبر عميل', kNoGrowth: 'يحتاج شهرين كاملين على الأقل',
    kRet: v => 'منها مرتجعات ' + v, kMargin: v => 'هامش إجمالي ' + v, kUnitsNone: 'لا يوجد عمود كمية',
    trend: 'المبيعات الشهرية', lgA: 'فعلي', lgF: 'توقع (اتجاه)', lgO: 'شهر غير معتاد', fcRange: (m, a, b) => 'توقع ' + m + ': من ' + a + ' إلى ' + b, partialNote: (m, d, v, r) => m + ' حتى يوم ' + d + ': ' + v + ' · بنفس الوتيرة ≈ ' + r,
    best: 'أفضل شهر', worst: 'أضعف شهر', avgM: 'متوسط الشهر', noDate: 'لا يوجد عمود تاريخ مفهوم: اختر دور «التاريخ» لأحد الأعمدة أعلاه لترى الاتجاه والتوقع.',
    tProd: 'أعلى المنتجات', tBranch: 'الفروع', tCust: 'أكبر العملاء', tCat: 'توزيع المبيعات حسب ', moreN: n => 'و' + n + ' أخرى', noDim: 'لا يوجد هذا العمود في ملفك. اختره من «فهمت ملفك هكذا» إن وجد.',
    concT: (a, b) => 'أكبر عميل ' + a + ' · أكبر 3 عملاء ' + b, concTop: 'أكبر عميل', conc3: 'العميلان التاليان', concRest: 'بقية العملاء المسمّين', concGen: 'نقدي / متفرق',
    wdTitle: 'حسب يوم الأسبوع', wdSub: 'متوسط مبيعات اليوم', wdNone: 'يحتاج تواريخ يومية في الملف.',
    outTitle: 'عمليات وأشهر غير معتادة', outSub: 'ما يبتعد كثيراً عن المعتاد', outNone: 'لا توجد عمليات أو أشهر بعيدة عن المعتاد بشكل لافت. بياناتك متسقة.', oDate: 'التاريخ', oWhat: 'التفاصيل', oAmt: 'المبلغ', oTimes: 'مقارنة بالمعتاد', times: n => '≈ ' + n + ' عملية معتادة', oMonths: 'أشهر غير معتادة: ',
    noAmount: 'لم أجد عموداً للمبيعات. اختر دور «المبلغ» لأحد الأعمدة الرقمية في «فهمت ملفك هكذا»، أو عمودي الكمية وسعر الوحدة.',
    pdf: 'صدّر الداشبورد PDF', xlsx: 'صدّر ملخصات Excel', copy: 'انسخ قراءة DASHIO', expTitle: 'التصدير', expNote: 'النسخ مجاني. التصدير والحفظ وتحليل الملف كاملاً في النسخة الكاملة.', gPdf: 'تصدير الداشبورد PDF', gXlsx: 'ملف Excel بالملخصات',
    howTitle: 'كيف يعمل', h1t: '١. ارفع الملف كما هو', h1d: 'لا تعدّل شيئاً: العناوين فوق الجدول وصفوف الإجمالي والأرقام الهندية تُعالج تلقائياً.', h2t: '٢. يفهم الأعمدة', h2d: 'يتعرّف على التاريخ والمبلغ والمنتج والفرع والعميل، ويريك ما فهمه لتعدّله بنقرة.',
    h3t: '٣. يبني الداشبورد', h3d: 'مؤشرات، اتجاه شهري مع توقع، أعلى المنتجات والفروع والعملاء، وتصفية بالتاريخ وأي تصنيف.', h4t: '٤. يقرأ لك النتيجة', h4d: 'ملخص بلغة واضحة وأهم 4–6 ملاحظات بأرقامها وما تفعله بعدها. تحليل آلي إحصائي داخل متصفحك.',
    reading: 'قراءة DASHIO', loading: 'يقرأ الملف…', badFile: 'لم أجد جدولاً في هذا الملف. تأكد أن فيه صف عناوين وصفوف بيانات.', copyHead: 'قراءة DASHIO للمبيعات' },
  en: { eyebrow: 'Instant dashboard · no setup', h1a: 'Drop your sales file…', h1b: 'get a dashboard in seconds',
    lead: 'An Excel or CSV file exactly as your system exports it, even with title rows above the table, total rows and Arabic digits. DASHIO works out the columns by itself, builds the KPIs and charts, then reads the result for you: who drives sales, where they drop, and what to do next.',
    c1: 'No templates, no prep', c2: 'Reads Arabic and English headers', c3: 'Next-month forecast', c4: 'Your file never leaves your device',
    dropAria: 'Upload a sales file', drop: 'Drop your sales file here or click to choose', dropSub: 'Excel (xlsx, xls) or CSV · any column order',
    srcTitle: 'Data source', nowShowing: 'Now showing', sampleName: 'Sample data: “Rukn Al Bun” coffee chain (3 branches)', backSample: 'Back to the sample data', tryMessy: 'No file? Try a messy one', messyName: 'Messy demo file: the same café data with title rows, subtotals and Arabic digits', messyDone: v => 'Cleaned all the mess: same result, ' + v,
    rowsN: n => n + ' rows', speed: (n, s) => 'Read ' + n + ' rows and built the dashboard in ' + s + ' s',
    mapTitle: 'How I read your file', mapPill: (a, b) => a + ' of ' + b + ' columns understood', mapNote: 'If I got a column wrong, change its role in the list and the dashboard rebuilds at once.', saveMap: 'Save this mapping for future files', gSave: 'Saving the column mapping',
    role: 'Role', ty_date: 'date', ty_number: 'number', ty_text: 'text', ty_category: 'list',
    r_date: 'Date', r_amount: 'Amount', r_qty: 'Quantity', r_price: 'Unit price', r_cost: 'Cost', r_order: 'Invoice no.', r_product: 'Product', r_category: 'Category', r_branch: 'Branch', r_customer: 'Customer', r_person: 'Sales rep', r_dim: 'Other group', r_ignore: 'Ignore',
    lgTitle: n => 'Found the table under ' + n + ' title row' + (n === 1 ? '' : 's'), lgHead1: 'Header is the first row', lgTotals: n => 'Skipped total and subtotal rows (' + n + ')', lgHeaders: n => 'Removed repeated header rows (' + n + ')',
    lgEmpty: n => 'Skipped empty rows (' + n + ')', lgIndic: n => 'Converted Arabic-Indic digits (' + n + ' cells)', lgDates: (a, b) => 'Read dates: ' + a + ' Excel dates and ' + b + ' typed as text', lgTextNum: n => 'Read amounts typed as text with commas or currency (' + n + ')',
    lgFilled: n => 'Filled empty amounts from quantity × price (' + n + ')', lgNoDate: n => 'Left out rows without a readable date (' + n + ')', lgNoAmt: n => 'Left out rows without an amount (' + n + ')', lgQP: 'No amount column: sales = quantity × price',
    lgGeneric: k => 'Treated “' + k + '” as many walk-in customers, not one', lgTrial: (a, b) => 'Trial: analysed the first ' + a + ' of ' + b + ' rows',
    filters: 'Filters', from: 'From month', to: 'To month', all: 'All', reset: 'Clear filters', clickHint: 'Click a row to filter', remove: v => 'Remove filter ' + v,
    kTotal: 'Total sales', kOrders: 'Invoices', kRows: 'Sales', kAvg: 'Average invoice', kAvgR: 'Average sale', kUnits: 'Units sold', kGrowth: 'Growth', kTop: 'Top customer', kNoGrowth: 'Needs at least two full months',
    kRet: v => 'incl. returns ' + v, kMargin: v => 'gross margin ' + v, kUnitsNone: 'No quantity column',
    trend: 'Monthly sales', lgA: 'Actual', lgF: 'Forecast (trend)', lgO: 'Unusual month', fcRange: (m, a, b) => m + ' forecast: ' + a + ' to ' + b, partialNote: (m, d, v, r) => m + ' to day ' + d + ': ' + v + ' · at this pace ≈ ' + r,
    best: 'Best month', worst: 'Weakest month', avgM: 'Average month', noDate: 'No date column understood: give one column the “Date” role above to see the trend and forecast.',
    tProd: 'Top products', tBranch: 'Branches', tCust: 'Top customers', tCat: 'Sales split by ', moreN: n => 'and ' + n + ' more', noDim: 'Your file has no such column. Pick it under “How I read your file” if it exists.',
    concT: (a, b) => 'Top customer ' + a + ' · top 3 ' + b, concTop: 'Top customer', conc3: 'Next two', concRest: 'Other named customers', concGen: 'Cash / walk-in',
    wdTitle: 'By day of week', wdSub: 'average sales per day', wdNone: 'Needs daily dates in the file.',
    outTitle: 'Unusual sales and months', outSub: 'far from the usual', outNone: 'No sales or months stand far from the usual. Your data is consistent.', oDate: 'Date', oWhat: 'Details', oAmt: 'Amount', oTimes: 'Versus typical', times: n => '≈ ' + n + ' typical sales', oMonths: 'Unusual months: ',
    noAmount: 'I could not find a sales column. Give one numeric column the “Amount” role under “How I read your file”, or the quantity and unit price columns.',
    pdf: 'Export dashboard PDF', xlsx: 'Export Excel summaries', copy: 'Copy the DASHIO reading', expTitle: 'Export', expNote: 'Copying is free. Export, saving and whole-file analysis are in the full version.', gPdf: 'Dashboard PDF export', gXlsx: 'Excel file of summaries',
    howTitle: 'How it works', h1t: '1. Drop the file as it is', h1d: 'Do not tidy it: title rows, total rows and Arabic digits are handled for you.', h2t: '2. It reads the columns', h2d: 'It recognises date, amount, product, branch and customer, and shows you what it understood so you can fix it in one click.',
    h3t: '3. It builds the dashboard', h3d: 'KPIs, a monthly trend with forecast, top products, branches and customers, and filters by date and any grouping.', h4t: '4. It reads the result', h4d: 'A plain summary and the 4–6 points that matter, with numbers and next steps. Automatic statistical analysis in your browser.',
    reading: 'DASHIO reading', loading: 'Reading the file…', badFile: 'I could not find a table in this file. Make sure it has a header row and data rows.', copyHead: 'DASHIO sales reading' }
};
DK.init(P, D);
const S = { source: 'sample', name: '', aoa: null, prep: null, model: null, mapping: null, filters: {}, from: null, to: null, ms: 0, out: null };
const $ = DK.$, esc = DK.esc, L = () => DK.lang, T = (k, ...a) => { const v = D[L()][k]; return typeof v === 'function' ? v(...a) : DK.t(k); };
const money = n => Math.abs(n) >= 1e7 ? (L() === 'en' ? 'SAR ' + DK.compact(n) : DK.compact(n) + ' ر.س') : DK.money(Math.abs(n) >= 100 ? Math.round(n) : Math.round(n * 100) / 100);

function load(aoa, source, name) {
  const t0 = performance.now();
  const limit = source === 'file' && !DK.entitled() ? TRIAL_ROWS : 0;
  const prep = E.prepare(aoa, { limit, lang: L() });
  $('#err').hidden = true;
  if (!prep.ok) { showErr(D[L()].badFile); return false; }
  S.source = source; S.name = name || ''; S.aoa = aoa; S.prep = prep; S.filters = {}; S.from = null; S.to = null;
  S.mapping = prep.mapping;
  if (source === 'file' && DK.entitled()) { const saved = DK.load('map-' + sig(prep.header)); if (saved && saved.length === prep.header.length) saved.forEach((r, i) => { S.mapping = E.setRole(S.mapping, prep.cols, i, r); }); }
  $('#mapDet').open = source !== 'sample';
  rebuild(true);
  S.ms = (performance.now() - t0) / 1000;
  renderSource();
  return true;
}
function sig(h) { return h.map(x => DK.norm(x)).join('|'); }
function rebuild(scan) { S.model = E.build(S.prep, S.mapping); renderMap(scan); renderFilters(); renderDash(); }
function showErr(msg) { const e = $('#err'); e.textContent = msg; e.hidden = false; DK.toast(msg); }

function renderSource() {
  const r = S.prep.report;
  $('#srcName').textContent = S.source === 'sample' ? DK.t('sampleName') : S.source === 'messy' ? DK.t('messyName') : S.name;
  $('#srcBadge').innerHTML = S.source !== 'file' ? '<span class="sample">' + esc(DK.t('sample')) + '</span>' : '<span class="pill info">' + esc(DK.t('rowsN', r.fullRows || r.dataRows)) + '</span>';
  $('#speed').textContent = DK.t('speed', DK.fmt(r.dataRows), DK.fmt(Math.max(0.01, S.ms), 2));
  $('#backSample').hidden = S.source === 'sample'; $('#tryMessy').hidden = S.source === 'messy';
  const lim = $('#limit'); lim.hidden = !r.truncated; if (r.truncated) lim.textContent = DK.t('ownLimit', TRIAL_ROWS);
}

function readAs(i) {
  const role = S.mapping.roles[i], vals = S.prep.rows.map(r => r[i]).filter(v => v !== null && v !== undefined && String(v).trim() !== '');
  let out = [];
  if (role === 'date') out = vals.slice(0, 3).map(v => { const d = DK.toDate(v); return d ? d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') : '?'; });
  else if (['amount', 'qty', 'price', 'cost'].includes(role)) out = vals.slice(0, 3).map(v => DK.fmt(DK.num(v)));
  if (!out.length || out.join(' · ') === vals.slice(0, 3).map(String).join(' · ')) return '';
  return '<div class="rd">→ ' + esc(out.join(' · ')) + '</div>';
}
function renderMap(scan) {
  const p = S.prep, r = S.model.report, m = S.mapping, roles = m.roles, logs = [];
  logs.push(r.titleRows ? DK.t('lgTitle', r.titleRows) : DK.t('lgHead1'));
  if (r.skippedTotals) logs.push(DK.t('lgTotals', r.skippedTotals));
  if (r.skippedHeaders) logs.push(DK.t('lgHeaders', r.skippedHeaders));
  if (r.skippedEmpty) logs.push(DK.t('lgEmpty', r.skippedEmpty));
  if (r.indicDigits) logs.push(DK.t('lgIndic', DK.fmt(r.indicDigits)));
  if (r.serialDates && r.textDates) logs.push(DK.t('lgDates', DK.fmt(r.serialDates), DK.fmt(r.textDates)));
  if (r.textNumbers) logs.push(DK.t('lgTextNum', DK.fmt(r.textNumbers)));
  if (r.filledAmounts) logs.push(DK.t('lgFilled', r.filledAmounts));
  if (r.computedAmount) logs.push(DK.t('lgQP'));
  if (m.customer !== undefined) { const gk = [...new Set(S.model.recs.map(x => x.dims[m.customer]))].filter(k => E.GENERIC_CUSTOMER.test(DK.norm(k))); if (gk.length) logs.push(DK.t('lgGeneric', gk[0])); }
  const warn = [];
  if (r.noDate) warn.push(DK.t('lgNoDate', r.noDate));
  if (r.noAmount) warn.push(DK.t('lgNoAmt', r.noAmount));
  if (r.truncated) warn.push(DK.t('lgTrial', TRIAL_ROWS, DK.fmt(r.fullRows)));
  $('#log').innerHTML = logs.map((x, i) => '<li style="animation-delay:' + i * 70 + 'ms">' + esc(x) + '</li>').join('') + warn.map(x => '<li class="w">' + esc(x) + '</li>').join('');
  const used = roles.filter(x => x !== 'ignore').length;
  $('#mapPill').textContent = DK.t('mapPill', used, roles.length);
  $('#cols').innerHTML = p.cols.map((c, i) => {
    const opts = E.ROLES.map(rr => '<option value="' + rr + '"' + (rr === roles[i] ? ' selected' : '') + '>' + esc(DK.t('r_' + rr)) + '</option>').join('');
    return '<div class="colc ' + (roles[i] === 'ignore' ? 'off' : 'on') + (scan ? ' scan' : '') + '" style="animation-delay:' + (i * 60) + 'ms"><div class="h"><b>' + esc(c.name) + '</b><span class="ty">' + esc(DK.t('ty_' + c.type)) + '</span></div>' +
      '<div class="smp" dir="auto">' + esc(c.samples.join(' · ') || '—') + '</div>' + readAs(i) +
      '<label class="sr" for="role' + i + '">' + esc(DK.t('role') + ': ' + c.name) + '</label><select class="plain" id="role' + i + '" data-col="' + i + '">' + opts + '</select></div>';
  }).join('');
}
$('#cols').addEventListener('change', e => {
  const s = e.target.closest('select[data-col]'); if (!s) return;
  const ci = +s.dataset.col; S.mapping = E.setRole(S.mapping, S.prep.cols, ci, s.value); S.filters = {};
  rebuild(false); const again = $('#role' + ci); if (again) again.focus();
});

function dimCols() { const out = []; S.mapping.roles.forEach((r, i) => { if (['branch', 'category', 'product', 'customer', 'person', 'dim'].includes(r)) out.push(i); }); const order = ['branch', 'category', 'product', 'customer', 'person', 'dim']; return out.sort((a, b) => order.indexOf(S.mapping.roles[a]) - order.indexOf(S.mapping.roles[b])); }
function renderFilters() {
  const ms = S.model.hasDate ? (() => { const set = {}; S.model.recs.forEach(r => set[r.ym] = 1); const k = Object.keys(set).sort(); if (!k.length) return []; const out = []; let x = k[0]; while (x <= k[k.length - 1]) { out.push(x); x = E.nextYm(x); } return out; })() : [];
  const sel = (id, label, options, val) => '<label for="' + id + '">' + esc(label) + '<div class="field"><select id="' + id + '">' + options.map(o => '<option value="' + esc(o[0]) + '"' + (o[0] === val ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select></div></label>';
  let h = '';
  if (ms.length) {
    const mo = ms.map(y => [y, E.monthLabel(y, L())]);
    h += sel('fFrom', DK.t('from'), mo, S.from || ms[0]) + sel('fTo', DK.t('to'), mo, S.to || ms[ms.length - 1]);
  }
  dimCols().forEach(ci => {
    const vals = {}; S.model.recs.forEach(r => { vals[r.dims[ci]] = (vals[r.dims[ci]] || 0) + r.amt; });
    const keys = Object.keys(vals).sort((a, b) => vals[b] - vals[a]).slice(0, 300);
    if (keys.length < 2) return;
    h += sel('fd' + ci, S.prep.header[ci], [['', DK.t('all')]].concat(keys.map(k => [k, k])), S.filters[ci] || '');
  });
  h += '<div class="act"><button type="button" id="fReset" class="sm" style="min-height:44px">' + esc(DK.t('reset')) + '</button></div>';
  $('#fbar').innerHTML = h;
  renderChips();
}
function renderChips() {
  $('#fchips').innerHTML = Object.keys(S.filters).filter(k => S.filters[k]).map(k => '<li><button type="button" data-clear="' + k + '" aria-label="' + esc(DK.t('remove', S.filters[k])) + '">' + esc(S.prep.header[k] + ': ' + S.filters[k]) + ' ×</button></li>').join('');
}
$('#fbar').addEventListener('change', e => {
  const id = e.target.id;
  if (id === 'fFrom') S.from = e.target.value; else if (id === 'fTo') S.to = e.target.value;
  else if (id.startsWith('fd')) { const ci = id.slice(2); if (e.target.value) S.filters[ci] = e.target.value; else delete S.filters[ci]; }
  renderChips(); renderDash();
});
$('#fbar').addEventListener('click', e => { if (e.target.id === 'fReset') { S.filters = {}; S.from = null; S.to = null; renderFilters(); renderDash(); } });
$('#fchips').addEventListener('click', e => { const b = e.target.closest('[data-clear]'); if (!b) return; delete S.filters[b.dataset.clear]; renderFilters(); renderDash(); });
function toggleFilter(ci, key) { if (S.filters[ci] === key) delete S.filters[ci]; else S.filters[ci] = key; const sEl = $('#fd' + ci); if (sEl) sEl.value = S.filters[ci] || ''; renderChips(); renderDash(); }

function chartLabel(ym, first) { const mo = +ym.slice(5); const full = E.monthLabel(ym, L()); return first || mo === 1 ? full : full.split(' ')[0]; }
function spark(values) {
  if (values.length < 2) return '';
  const mx = Math.max(...values, 1), mn = Math.min(...values, 0), W = 200, H = 34, rtl = L() === 'ar';
  const pts = values.map((v, i) => { const x = i * W / (values.length - 1); return ((rtl ? W - x : x).toFixed(1)) + ',' + (H - 2 - (v - mn) / ((mx - mn) || 1) * (H - 6)).toFixed(1); });
  return '<svg class="spark" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true"><polyline points="' + pts.join(' ') + '" fill="none" stroke="#2ED3C6" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>';
}

function renderDash() {
  const m = S.mapping, model = S.model, root = $('#dashRoot');
  if (!model.hasAmount) { $('#kpis').innerHTML = '<div class="card empty" style="grid-column:1/-1">' + esc(DK.t('noAmount')) + '</div>'; $('#dash').hidden = true; DK.analyst($('#ai'), { summary: DK.t('noAmount'), insights: [] }); S.out = null; return; }
  $('#dash').hidden = false;
  const o = E.analyze(model, { lang: L(), from: S.from, to: S.to, filters: S.filters }); S.out = o;
  if (o.empty) { $('#kpis').innerHTML = '<div class="card empty" style="grid-column:1/-1">' + esc(o.summary) + '</div>'; $('#dash').hidden = true; return; }
  const k = o.kpi, ar = L() === 'ar';
  // KPIs
  const series = o.monthly.filter(x => !x.partial).map(x => x.value);
  const tiles = [];
  tiles.push(['kTotal', money(k.total), k.returns > 0 ? DK.t('kRet', money(k.returns)) : (k.margin !== null ? DK.t('kMargin', E.pct(k.margin)) : (o.hasDate ? E.rangeLabel(o.monthly.map(x => x.ym), L()) : '')), '', spark(series)]);
  tiles.push([k.ordersAreRows ? 'kRows' : 'kOrders', DK.fmt(k.orders), o.growth && o.growth.ordersG !== null ? E.spct(o.growth.ordersG) + ' ' + o.growthLabel : '', o.growth && o.growth.ordersG !== null ? (o.growth.ordersG >= 0 ? 'up' : 'down') : '']);
  tiles.push([k.ordersAreRows ? 'kAvgR' : 'kAvg', money(k.avg), o.growth && o.growth.avgG !== null ? E.spct(o.growth.avgG) + ' ' + o.growthLabel : '', o.growth && o.growth.avgG !== null ? (o.growth.avgG >= 0 ? 'up' : 'down') : '']);
  tiles.push(['kUnits', model.hasQty ? DK.fmt(k.units) : '—', model.hasQty ? '' : DK.t('kUnitsNone'), '']);
  tiles.push(['kGrowth', o.growth ? E.spct(o.growth.g) : '—', o.growth ? o.growthLabel : DK.t('kNoGrowth'), o.growth ? (o.growth.g >= 0 ? 'up' : 'down') : '']);
  if (o.concentration) tiles.push(['kTop', E.pct(o.concentration.top.share), o.concentration.top.key, o.concentration.top.share >= 0.15 ? 'down' : '']);
  $('#kpis').innerHTML = tiles.map(t => '<div class="kpi"><span>' + esc(DK.t(t[0])) + '</span><b>' + esc(t[1]) + '</b><i class="' + t[3] + '">' + esc(t[2]) + '</i>' + (t[4] || '') + '</div>').join('');

  // trend + forecast
  const tr = $('#trend'), note = $('#trendNote'), bw = $('#bw');
  if (o.hasDate && o.monthly.length) {
    const labels = o.monthly.map((x, i) => chartLabel(x.ym, i === 0)), act = o.monthly.map(x => x.partial ? null : x.value), fc = o.forecast;
    let dash = labels.map(() => null);
    if (fc) {
      let fi = o.monthly.findIndex(x => x.ym === fc.ym);
      if (fi < 0) { labels.push(chartLabel(fc.ym, false)); act.push(null); dash.push(null); fi = labels.length - 1; }
      const li = (() => { for (let i = fi - 1; i >= 0; i--) if (act[i] !== null) return i; return -1; })();
      if (li >= 0) { dash = labels.map(() => null); dash[li] = act[li]; dash[fi] = fc.value; }
    }
    const marks = o.outMonths.map(x => o.monthly.findIndex(y => y.ym === x.ym)).filter(i => i >= 0);
    DK.lineChart(tr, labels, [{ label: DK.t('lgA'), values: act }, { label: DK.t('lgF'), values: dash, dashed: true }], { height: 250, mark: marks, aria: DK.t('trend') });
    $('#trendSub').textContent = E.rangeLabel(o.monthly.map(x => x.ym), L());
    let nh = '<span><i class="lg-a"></i>' + esc(DK.t('lgA')) + '</span>' + (fc ? '<span><i class="lg-f"></i>' + esc(T('fcRange', fc.label, money(fc.lo), money(fc.hi))) + '</span>' : '') + (marks.length ? '<span><i class="lg-o"></i>' + esc(DK.t('lgO')) + '</span>' : '');
    if (fc && fc.soFar !== undefined) nh += '<span class="pill info">' + esc(T('partialNote', fc.label, fc.day, money(fc.soFar), money(fc.runRate))) + '</span>';
    note.innerHTML = nh;
    bw.innerHTML = o.best ? '<div><span>' + esc(DK.t('best')) + '</span><b>' + esc(money(o.best.value)) + '</b><small>' + esc(o.best.label) + '</small></div><div><span>' + esc(DK.t('worst')) + '</span><b>' + esc(money(o.worst.value)) + '</b><small>' + esc(o.worst.label) + '</small></div><div><span>' + esc(DK.t('avgM')) + '</span><b>' + esc(money(o.avgMonth)) + '</b><small>' + esc(o.complete + (ar ? ' شهر مكتمل' : ' full months')) + '</small></div>' : '';
  } else { tr.innerHTML = '<p class="empty">' + esc(DK.t('noDate')) + '</p>'; note.innerHTML = ''; bw.innerHTML = ''; $('#trendSub').textContent = ''; }

  // rankings (clickable to filter)
  const ranking = (role, ul, more, title, fallbackTitle) => {
    const tp = o.tops[role]; $(title).textContent = tp ? (role === 'product' ? DK.t('tProd') : role === 'branch' ? tp.name : DK.t('tCust')) : fallbackTitle;
    const el = $(ul);
    if (!tp) { el.innerHTML = '<li class="sub" style="display:block">' + esc(DK.t('noDim')) + '</li>'; $(more).textContent = ''; return; }
    const list = tp.list.slice(0, 7);
    DK.barList(el, list.map((x, i) => ({ label: x.key, value: x.value, tone: S.filters[tp.col] === x.key || (!S.filters[tp.col] && i === 0) ? 'on' : '' })), v => money(v));
    [...el.children].forEach((li, i) => { const x = list[i]; li.setAttribute('role', 'button'); li.tabIndex = 0; li.setAttribute('aria-pressed', S.filters[tp.col] === x.key ? 'true' : 'false'); li.dataset.col = tp.col; li.dataset.key = x.key; li.querySelector('.v').insertAdjacentHTML('beforeend', '<span class="sh">' + esc(E.pct(x.share)) + '</span>'); });
    $(more).textContent = tp.list.length > 7 ? DK.t('moreN', tp.list.length - 7) : '';
  };
  ranking('product', '#bProd', '#mProd', '#tProd', DK.t('tProd'));
  ranking('branch', '#bBranch', '#mBranch', '#tBranch', DK.t('tBranch'));
  // customers: concentration meter, named customers only
  const c = o.concentration, cu = o.tops.customer;
  $('#tCust').textContent = DK.t('tCust');
  if (c) {
    const seg = [[c.top.share, '#FF9F7A', DK.t('concTop')], [c.top3 - c.top.share, '#FFC857', DK.t('conc3')], [Math.max(0, 1 - c.top3 - c.genericShare), '#4E7BA6', DK.t('concRest')], [c.genericShare, '#28507A', DK.t('concGen')]];
    $('#conc').innerHTML = '<p class="sub">' + esc(DK.t('concT', E.pct(c.top.share), E.pct(c.top3))) + '</p><div class="meter" role="img" aria-label="' + esc(DK.t('concT', E.pct(c.top.share), E.pct(c.top3))) + '">' + seg.map(s => '<i style="width:' + (s[0] * 100).toFixed(2) + '%;background:' + s[1] + '"></i>').join('') + '</div><ul class="legend" style="margin:0 0 12px">' + seg.map(s => '<li><i style="background:' + s[1] + '"></i>' + esc(s[2]) + ' ' + esc(E.pct(s[0])) + '</li>').join('') + '</ul>';
    const list = c.list.slice(0, 6), el = $('#bCust');
    DK.barList(el, list.map((x, i) => ({ label: x.key, value: x.value, tone: i === 0 ? (x.share >= 0.15 ? 'bad' : 'on') : '' })), v => money(v));
    [...el.children].forEach((li, i) => { const x = list[i]; li.setAttribute('role', 'button'); li.tabIndex = 0; li.setAttribute('aria-pressed', S.filters[cu.col] === x.key ? 'true' : 'false'); li.dataset.col = cu.col; li.dataset.key = x.key; li.querySelector('.v').insertAdjacentHTML('beforeend', '<span class="sh">' + esc(E.pct(x.share)) + '</span>'); });
    $('#mCust').textContent = c.list.length > 6 ? DK.t('moreN', c.list.length - 6) : '';
  } else if (cu) { $('#conc').innerHTML = ''; DK.barList($('#bCust'), cu.list.slice(0, 6).map(x => ({ label: x.key, value: x.value })), v => money(v)); $('#mCust').textContent = ''; }
  else { $('#conc').innerHTML = ''; $('#bCust').innerHTML = '<li class="sub" style="display:block">' + esc(DK.t('noDim')) + '</li>'; $('#mCust').textContent = ''; }
  // donut
  if (o.share) {
    $('#tShare').textContent = DK.t('tCat') + o.share.name;
    const tot = o.share.parts.reduce((s, x) => s + Math.max(0, x.value), 0) || 1, cols = ['#2ED3C6', '#7FB2FF', '#FFC857', '#4E7BA6', '#B8E986', '#9DB3C8'];
    const parts = o.share.parts.map((x, i) => ({ label: x.label, value: x.value, color: cols[i % cols.length] }));
    DK.donut($('#donut'), parts, E.pct(parts[0].value / tot));
    $('#dLegend').innerHTML = parts.map(x => '<li><span><i style="background:' + x.color + '"></i>' + esc(x.label) + '</span><b>' + esc(E.pct(x.value / tot)) + '</b></li>').join('');
  } else { $('#tShare').textContent = DK.t('tCat'); $('#donut').innerHTML = ''; $('#dLegend').innerHTML = ''; }
  // weekday
  if (o.weekday) { const w = o.weekday; DK.barList($('#wd'), w.labels.map((x, i) => ({ label: x, value: w.values[i], tone: w.order[i] === w.top ? 'on' : (w.order[i] === w.low ? 'bad' : '') })), v => money(v)); }
  else $('#wd').innerHTML = '<li class="sub" style="display:block">' + esc(DK.t('wdNone')) + '</li>';
  // unusual
  let oh = '';
  if (o.outMonths.length) oh += '<p class="sub" style="margin-bottom:10px">' + esc(DK.t('oMonths')) + o.outMonths.map(x => '<span class="pill ' + (x.vsMedian > 0 ? 'info' : 'warn') + '">' + esc(x.label + ' ' + E.spct(x.vsMedian)) + '</span>').join(' ') + '</p>';
  if (o.outRows.length) oh += '<div class="scroll"><table class="tbl"><thead><tr><th>' + esc(DK.t('oDate')) + '</th><th>' + esc(DK.t('oWhat')) + '</th><th class="n">' + esc(DK.t('oAmt')) + '</th><th class="n">' + esc(DK.t('oTimes')) + '</th></tr></thead><tbody>' +
    o.outRows.map(r => '<tr><td class="n" style="text-align:start">' + esc(r.date) + '</td><td class="what">' + esc(r.what + (r.order ? ' · ' + r.order : '')) + '</td><td class="n">' + esc(money(r.amt)) + '</td><td class="n">' + esc(DK.t('times', DK.fmt(r.times, 0))) + '</td></tr>').join('') + '</tbody></table></div>';
  $('#outBox').innerHTML = oh || '<p class="sub">' + esc(DK.t('outNone')) + '</p>';
  $('#outSub').textContent = o.medianSale ? (ar ? 'العملية المعتادة ' : 'a typical sale is ') + money(o.medianSale) : '';
  DK.analyst($('#ai'), { summary: o.summary, insights: o.insights });
}
document.addEventListener('click', e => { const li = e.target.closest('.bars li[role=button]'); if (li) toggleFilter(li.dataset.col, li.dataset.key); });
document.addEventListener('keydown', e => { const li = e.target.closest && e.target.closest('.bars li[role=button]'); if (li && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); toggleFilter(li.dataset.col, li.dataset.key); const again = DK.$$('.bars li[role=button]').find(x => x.dataset.col === li.dataset.col && x.dataset.key === li.dataset.key); if (again) again.focus(); } });

// file input
DK.dropzone($('#drop'), f => {
  $('#err').hidden = true; $('#speed').textContent = DK.t('loading');
  DK.readFile(f).then(res => {
    const sh = res.sheets.map(s => ({ s, n: s.rows.filter(r => r && r.some(c => c !== null && c !== '')).length })).sort((a, b) => b.n - a.n)[0];
    if (!sh || !sh.n) return showErr(DK.t('badFile'));
    if (load(sh.s.rows, 'file', res.name + (res.sheets.length > 1 ? ' · ' + sh.s.name : ''))) { $('#mapDet').open = true; }
  }, err => showErr(err.message || DK.t('fileBad')));
});
$('#tryMessy').addEventListener('click', () => { if (load(E.messy(L()), 'messy')) { DK.toast(T('messyDone', money(S.out ? S.out.kpi.total : 0))); $('#mapDet').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); } });
$('#backSample').addEventListener('click', () => { load(E.sample(L()), 'sample'); $('#drop').focus(); });
$('#saveMap').addEventListener('click', () => { if (DK.gate('gSave')) { DK.save('map-' + sig(S.prep.header), S.mapping.roles); DK.toast(DK.t('saveMap') + ' ✓'); } });
$('#pdf').addEventListener('click', () => { if (DK.gate('gPdf')) window.print(); });
$('#xlsx').addEventListener('click', () => {
  if (!DK.gate('gXlsx') || !S.out) return;
  const sheets = E.exportSheets(S.out, L());
  sheets.push({ name: L() === 'ar' ? 'البيانات بعد التنظيف' : 'Clean data', rows: [S.prep.header].concat(S.prep.rows) });
  DK.exportXlsx('dashio-dashboard.xlsx', sheets);
});
$('#copy').addEventListener('click', () => { if (!S.out) return; DK.copy(DK.t('copyHead') + '\n\n' + S.out.summary + '\n\n' + S.out.insights.map(i => '• ' + i.title + '\n' + (i.body || '') + (i.action ? '\n← ' + i.action : '')).join('\n\n')); });
document.addEventListener('dk:lang', () => {
  if (S.source === 'sample') load(E.sample(L()), 'sample');
  else if (S.source === 'messy') load(E.messy(L()), 'messy');
  else { renderSource(); renderMap(false); renderFilters(); renderDash(); }
});
load(E.sample(L()), 'sample');
}
