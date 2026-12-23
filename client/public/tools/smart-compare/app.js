{
const E = window.SmartCompareEngine;
const P = { slug: 'smart-compare', name: { ar: 'مقارنة عروض الموردين', en: 'Smart Compare' }, tagline: { ar: 'Smart Compare · حلول DASHIO الجاهزة', en: 'Supplier quote comparison · DASHIO' }, status: 'trial',
  full: { ar: ['تصدير المقارنة كاملة إلى Excel', 'مذكرة توصية جاهزة للطباعة أو حفظها PDF', 'عدد غير محدود من الموردين في المقارنة', 'حفظ نسخ من المقارنات والرجوع إليها'],
    en: ['Export the full comparison to Excel', 'A recommendation memo ready to print or save as PDF', 'Any number of suppliers per comparison', 'Save versions of your comparisons and come back to them'] } };
const ar = {
  h1: 'كل مورد يكتب عرضه بطريقته… فأيّ العروض أوفر فعلاً؟',
  lead: 'ألصق عروض الأسعار كما وصلتك: نص من واتساب أو خلايا من Excel أو ملف. DASHIO يطابق البنود حتى لو اختلفت كتابتها، يوحّد الوحدات والضريبة، ثم يقول لك من أين تشتري، وكم توفر، وعلى ماذا تفاوض.',
  c1: 'عربي وإنجليزي في نفس المقارنة', c2: 'طن مقابل كيلو، كرتون مقابل حبة', c3: 'شامل الضريبة أو غير شامل', c4: 'يعمل في متصفحك ولا يرفع بياناتك',
  presetLabel: 'مثال جاهز:', pBuild: 'تشطيب محل', pFood: 'مشتريات مطعم', own: 'ابدأ بعروضك',
  kSingle: 'الأفضل كمورد واحد', kSingleSub: function (v) { return v + ' شامل الضريبة'; }, kSingleNone: 'لا يوجد عرض كامل',
  kSave: 'توفيرك مقابل أغلى عرض كامل', kSaveSub: function (p) { return 'أقل بـ ' + p; },
  kSplit: 'التقسيم الذكي يوفر فوقها', kSplitSub: function (n) { return n === 2 ? 'بين موردَين' : 'بين ' + n + ' موردين'; }, kSplitNo: 'مورد واحد يكفي',
  kLines: 'بنود طابقتها تلقائياً', kLinesSub: function (c, f) { return 'ثقة المطابقة ' + c + ' · ' + f + ' ملاحظة'; },
  inTitle: 'عروض الموردين', addSup: 'أضف مورداً', supName: 'اسم المورد', removeSup: 'احذف المورد',
  pasteLabel: 'ألصق العرض هنا', pasteHelp: 'سطر لكل بند: الاسم ثم الكمية والوحدة ثم السعر. أو انسخ الخلايا من Excel والصقها كما هي.',
  drop: 'أو ارفع ملف العرض', dropSub: 'Excel أو CSV · يُقرأ داخل متصفحك',
  delivery: 'مدة التوريد', payment: 'مهلة الدفع (0 = نقداً)', warranty: 'الضمان', days: 'يوم', months: 'شهر', sar: 'ر.س',
  vatInc: 'أسعار هذا العرض شاملة ضريبة القيمة المضافة 15%',
  readOk: function (n, f) { return 'قرأت ' + n + ' ' + (n === 1 ? 'بنداً' : n === 2 ? 'بندين' : n <= 10 ? 'بنود' : 'بنداً') + ' (' + f + ')'; },
  fText: 'نص', fCells: 'خلايا Excel', fFile: 'ملف', readNone: 'لم أجد بنوداً بعد. اكتب سطراً لكل بند مثل: أسمنت مقاوم 50 كجم 120 كيس × 19',
  metaRead: 'قرأت من العرض:', mDel: function (d) { return 'التوريد ' + d + ' يوم'; }, mPay: function (d) { return d ? 'الدفع بعد ' + d + ' يوم' : 'الدفع نقداً'; }, mWar: function (m) { return 'ضمان ' + m + ' شهر'; }, mVatY: 'شامل الضريبة', mVatN: 'غير شامل الضريبة',
  skipped: function (n) { return n + (n === 1 ? ' سطر لم أفهمه' : ' أسطر لم أفهمها'); },
  supCount: function (n) { return n + ' موردين'; },
  trialNote: 'التجربة المجانية: كل شيء مفتوح على المثال، ويمكنك مقارنة حتى 3 موردين من بياناتك. التصدير والمذكرة وحفظ النسخ والموردون بلا حد في النسخة الكاملة.',
  resTitle: 'المقارنة بنداً بنداً', resSub: function (n, s) { return n + ' بنداً · ' + s + ' موردين · الأسعار قبل الضريبة'; },
  tabCompare: 'المقارنة', tabLinks: 'مراجعة الربط', tabNeg: 'التفاوض', onlyFlags: 'أظهر البنود التي فيها ملاحظات فقط',
  colItem: 'البند', colGap: 'فرق الأعلى عن الأرخص', qty: 'الكمية', per: 'لكل', missing: 'لم يسعّره', forQty: 'للكمية',
  pQty: 'سعّر كمية', qtyDiffT: 'الكميات مختلفة؛ المقارنة محسوبة على أكبر كمية مطلوبة', pBest: 'الأرخص', pCheap: 'منخفض جداً', pHigh: 'أعلى من السوق', pConv: 'وحدة محوّلة', pAssumed: 'وحدة مفترضة', pUnclear: 'وحدة غير واضحة', pConf: 'ربط غير مؤكد', pManual: 'ربط يدوي',
  convFrom: function (u) { return 'من ' + u; }, assumedPack: function (f) { return f > 1 ? 'افترضته لكل ' + f : 'افترضته لكل 1/' + Math.round(1 / f); },
  totalRow: 'الإجمالي قبل الضريبة', covered: function (c, n) { return c + ' من ' + n + ' بنود'; },
  mxNote: 'السعر لكل وحدة البند (المكتوبة تحت اسمه) بعد توحيد الضريبة والوحدات. الخلية المضيئة أرخص عرض في السطر.',
  linksLead: 'طابقتُ البنود حسب المعنى لا الحرف (عربي وإنجليزي، مفرد وجمع، اختصارات الوحدات). إن أخطأت، اختر البند الصحيح أو افصل السطر.',
  relinkAll: 'أعد المطابقة التلقائية', notThere: '— غير موجود عنده —', splitBtn: 'افصل السطر', confHi: 'ثقة عالية', confMid: 'ثقة متوسطة', confLo: 'راجعها', manual: 'عدّلته أنت',
  negFor: 'فاوض:', negLead: 'البنود التي يكون فيها هذا المورد أغلى من أفضل عرض لديك، مرتبة حسب ما توفره لو طابقه.',
  negNone: 'لا يوجد بند أغلى من أفضل عرض: هذا المورد الأرخص في كل ما سعّره.', negRow: function (now, t, by) { return now + ' ← ' + t + ' عند «' + by + '»'; },
  negMsgNote: 'نص تنسخه وترسله بنفسك، لا يُرسل شيء من هنا.', copyMsg: 'انسخ نقاط التفاوض',
  decTitle: 'القرار', planSingle: 'مورد واحد', planPractical: 'التقسيم العملي', planSplit: 'أرخص سعر لكل بند', recommended: 'موصى به',
  planInc: 'شامل الضريبة', planSave: function (v, p) { return 'توفر ' + v + ' (' + p + ')'; }, planVs: function (n) { return 'مقارنة بـ«' + n + '» وحده'; }, planSups: function (n) { return n === 1 ? 'مورد واحد' : n === 2 ? 'موردان' : n + ' موردين'; },
  planWho: 'ماذا تشتري من مَن', planNA: 'لا يوجد مورد سعّر كل البنود', planOh: function (v) { return 'بعد خصم ' + v + ' تكلفة المورد الإضافي'; }, planNoSave: 'لا توفير بعد تكلفة المورد الإضافي', planSame: 'نفس خطة المورد الواحد',
  whoLine: function (n, k, v) { return n + ': ' + k + ' ' + (k === 1 ? 'بند' : k === 2 ? 'بندان' : k <= 10 ? 'بنود' : 'بنداً') + ' · ' + v; },
  supTable: 'الموردون', thSup: 'المورد', thLines: 'البنود', thEx: 'قبل الضريبة', thInc: 'شامل الضريبة', thBasis: 'عرضه مكتوب', thScore: 'التقييم', basisInc: 'شامل الضريبة',
  weights: 'أوزان التقييم (غيّرها حسب أولويتك)', wPrice: 'السعر', wDelivery: 'سرعة التوريد', wPayment: 'مهلة الدفع', wWarranty: 'الضمان',
  overhead: 'تكلفة التعامل مع كل مورد إضافي', overheadSub: 'توصيل ومتابعة وفاتورة إضافية. تدخل في حساب «التقسيم العملي».', scoreTitle: 'التقييم الموزون من 100',
  export: 'صدّر Excel', memo: 'مذكرة التوصية PDF', saveV: 'احفظ نسخة', copySum: 'انسخ الخلاصة',
  gExport: 'تصدير المقارنة إلى Excel', gMemo: 'مذكرة التوصية', gSave: 'حفظ نسخ المقارنة', gMore: 'أكثر من 3 موردين',
  howT: 'كيف يعمل', h1t: '1. يقرأ', h1b: 'نصاً أو خلايا Excel أو ملفاً، فيلتقط البند والكمية والوحدة والسعر، ومعها مدة التوريد والدفع والضمان والضريبة إن كتبها المورد.',
  h2t: '2. يطابق ويوحّد', h2b: 'يعرف أن «اسمنت مقاوم كيس50كغ» هو «Resistant cement 50kg»، ويحوّل الطن إلى كيلو والكرتون إلى حبات، ويخبرك بما لا يستطيع توحيده بدل أن يخمّن.',
  h3t: '3. يقرر', h3b: 'أفضل مورد واحد، أفضل تقسيم بعد تكلفة المورد الإضافي، تقييم موزون بأوزانك، وما الذي تفاوض عليه ومع مَن، مع رسالة جاهزة.',
  honest: 'تحليل آلي يعمل داخل متصفحك (قواعد وإحصاء)، وليس محادثة ذكاء اصطناعي. عرض السعر ليس فاتورة ضريبية، والقرار النهائي لك بعد التأكد من المواصفات.',
  restored: 'استعدت آخر مسودة لك من هذا المتصفح', realigned: 'أعدت مطابقة البنود بعد تعديل العرض', fileOk: function (n, k) { return 'قرأت الملف \u2068' + n + '\u2069: ' + k + ' بنداً'; },
  newSup: function (i) { return 'مورد ' + 'أبجدهوزحطي'.charAt(i); }, ownStarted: 'ألصق أول عرضين للبدء. المثال محفوظ في الأعلى متى أردته.', copiedSum: 'نُسخت الخلاصة', minTwo: 'المقارنة تحتاج موردَين على الأقل',
  memoTitle: 'مذكرة توصية: مقارنة عروض الموردين', memoDate: 'التاريخ', sheetCmp: 'المقارنة', sheetSup: 'الموردون', sheetPlan: 'القرار', sheetNeg: 'التفاوض', sheetMemo: 'المذكرة',
  planBeforeOh: 'قبل تكلفة التعامل مع أكثر من مورد', savedV: 'حُفظت نسخة من المقارنة', colCost: 'تكلفة البند', colUnitP: 'سعر الوحدة', colStatus: 'ملاحظة', colCheapest: 'الأرخص عند'
};
const en = {
  h1: 'Every supplier writes its quote its own way… so which one is really cheaper?',
  lead: 'Paste quotes as they arrive: WhatsApp text, Excel cells or a file. DASHIO matches the same item even when it is spelled differently, normalises units and VAT, then tells you where to buy, how much you save and what to negotiate.',
  c1: 'Arabic and English in one comparison', c2: 'Ton vs kg, carton vs piece', c3: 'With or without VAT', c4: 'Runs in your browser; nothing is uploaded',
  presetLabel: 'Ready example:', pBuild: 'Shop fit-out', pFood: 'Restaurant supplies', own: 'Start with your quotes',
  kSingle: 'Best single supplier', kSingleSub: function (v) { return v + ' incl. VAT'; }, kSingleNone: 'No complete quote',
  kSave: 'You save vs the dearest full quote', kSaveSub: function (p) { return p + ' lower'; },
  kSplit: 'A smart split saves on top', kSplitSub: function (n) { return 'across ' + n + ' suppliers'; }, kSplitNo: 'One supplier is enough',
  kLines: 'Lines matched automatically', kLinesSub: function (c, f) { return 'match confidence ' + c + ' · ' + f + ' notes'; },
  inTitle: 'Supplier quotes', addSup: 'Add a supplier', supName: 'Supplier name', removeSup: 'Remove supplier',
  pasteLabel: 'Paste the quote here', pasteHelp: 'One line per item: name, then quantity and unit, then price. Or copy cells from Excel and paste them as they are.',
  drop: 'Or upload the quote file', dropSub: 'Excel or CSV · read inside your browser',
  delivery: 'Delivery time', payment: 'Payment terms (0 = cash)', warranty: 'Warranty', days: 'days', months: 'months', sar: 'SAR',
  vatInc: 'This quote’s prices include 15% VAT',
  readOk: function (n, f) { return 'Read ' + n + ' ' + (n === 1 ? 'line' : 'lines') + ' (' + f + ')'; },
  fText: 'text', fCells: 'Excel cells', fFile: 'file', readNone: 'No lines yet. Write one line per item, e.g. Resistant cement 50kg 120 bag × 19',
  metaRead: 'Read from the quote:', mDel: function (d) { return 'delivery ' + d + ' days'; }, mPay: function (d) { return d ? 'pay in ' + d + ' days' : 'cash payment'; }, mWar: function (m) { return m + '-month warranty'; }, mVatY: 'incl. VAT', mVatN: 'excl. VAT',
  skipped: function (n) { return n + (n === 1 ? ' line I could not read' : ' lines I could not read'); },
  supCount: function (n) { return n + ' suppliers'; },
  trialNote: 'Free trial: everything is open on the example, and you can compare up to 3 suppliers of your own. Export, the memo, saved versions and any number of suppliers come with the full version.',
  resTitle: 'Line-by-line comparison', resSub: function (n, s) { return n + ' lines · ' + s + ' suppliers · prices before VAT'; },
  tabCompare: 'Compare', tabLinks: 'Review matches', tabNeg: 'Negotiate', onlyFlags: 'Show only lines with notes',
  colItem: 'Item', colGap: 'Dearest vs cheapest', qty: 'Qty', per: 'per', missing: 'Not priced', forQty: 'for the qty',
  pQty: 'Quoted qty', qtyDiffT: 'Quantities differ; the comparison uses the largest quantity', pBest: 'Cheapest', pCheap: 'Very low', pHigh: 'Above market', pConv: 'Unit converted', pAssumed: 'Unit assumed', pUnclear: 'Unit unclear', pConf: 'Uncertain match', pManual: 'Manual link',
  convFrom: function (u) { return 'from ' + u; }, assumedPack: function (f) { return f > 1 ? 'read as per ' + f : 'read as per 1/' + Math.round(1 / f); },
  totalRow: 'Total before VAT', covered: function (c, n) { return c + ' of ' + n + ' lines'; },
  mxNote: 'Price per unit of the line (shown under its name) after VAT and units are normalised. The lit cell is the cheapest offer on the line.',
  linksLead: 'I matched lines by meaning, not spelling (Arabic and English, singular and plural, unit abbreviations). If I got one wrong, pick the right item or split the line.',
  relinkAll: 'Redo automatic matching', notThere: '— not in this quote —', splitBtn: 'Split line', confHi: 'High confidence', confMid: 'Medium confidence', confLo: 'Check it', manual: 'Edited by you',
  negFor: 'Negotiate with:', negLead: 'Lines where this supplier is dearer than your best offer, ranked by what you save if they match it.',
  negNone: 'No line is dearer than your best offer: this supplier is the cheapest on everything it priced.', negRow: function (now, t, by) { return now + ' → ' + t + ' at ' + by; },
  negMsgNote: 'Text for you to copy and send yourself; nothing is sent from here.', copyMsg: 'Copy talking points',
  decTitle: 'Decision', planSingle: 'One supplier', planPractical: 'Practical split', planSplit: 'Cheapest price per line', recommended: 'Recommended',
  planInc: 'incl. VAT', planSave: function (v, p) { return 'Saves ' + v + ' (' + p + ')'; }, planVs: function (n) { return 'against ' + n + ' alone'; }, planSups: function (n) { return n === 1 ? '1 supplier' : n + ' suppliers'; },
  planWho: 'What to buy from whom', planNA: 'No supplier priced every line', planOh: function (v) { return 'after ' + v + ' for the extra supplier'; }, planNoSave: 'No saving after the extra supplier cost', planSame: 'Same as the one-supplier plan',
  whoLine: function (n, k, v) { return n + ': ' + k + (k === 1 ? ' line' : ' lines') + ' · ' + v; },
  supTable: 'Suppliers', thSup: 'Supplier', thLines: 'Lines', thEx: 'Before VAT', thInc: 'Incl. VAT', thBasis: 'Quote written', thScore: 'Score', basisInc: 'incl. VAT',
  weights: 'Scoring weights (set your priorities)', wPrice: 'Price', wDelivery: 'Delivery speed', wPayment: 'Payment terms', wWarranty: 'Warranty',
  overhead: 'Cost of handling each extra supplier', overheadSub: 'Delivery, follow-up, another invoice. Used by the practical split.', scoreTitle: 'Weighted score out of 100',
  export: 'Export Excel', memo: 'Recommendation memo PDF', saveV: 'Save a version', copySum: 'Copy the summary',
  gExport: 'Excel export of the comparison', gMemo: 'Recommendation memo', gSave: 'Saved versions', gMore: 'More than 3 suppliers',
  howT: 'How it works', h1t: '1. Reads', h1b: 'Text, Excel cells or a file: it picks up item, quantity, unit and price, plus delivery, payment, warranty and VAT when the supplier wrote them.',
  h2t: '2. Matches and normalises', h2b: 'It knows «اسمنت مقاوم كيس50كغ» is "Resistant cement 50kg", turns tons into kg and cartons into pieces, and tells you what it cannot normalise instead of guessing.',
  h3t: '3. Decides', h3b: 'Best single supplier, best split after the cost of an extra supplier, a score with your weights, and what to negotiate with whom, with a ready message.',
  honest: 'Automatic analysis in your browser (rules and statistics), not an AI chat. A quotation is not a tax invoice, and the final call is yours after checking specifications.',
  restored: 'Restored your last draft from this browser', realigned: 'Re-matched the lines after the quote changed', fileOk: function (n, k) { return 'Read \u2068' + n + '\u2069: ' + k + ' lines'; },
  newSup: function (i) { return 'Supplier ' + 'ABCDEFGHIJ'.charAt(i); }, ownStarted: 'Paste your first two quotes to start. The examples stay above whenever you want them.', copiedSum: 'Summary copied', minTwo: 'A comparison needs at least two suppliers',
  memoTitle: 'Recommendation memo: supplier quote comparison', memoDate: 'Date', sheetCmp: 'Comparison', sheetSup: 'Suppliers', sheetPlan: 'Decision', sheetNeg: 'Negotiation', sheetMemo: 'Memo',
  planBeforeOh: 'before the cost of handling more suppliers', savedV: 'Comparison version saved', colCost: 'Line cost', colUnitP: 'Unit price', colStatus: 'Note', colCheapest: 'Cheapest at'
};
DK.init(P, { ar: ar, en: en });

const COLORS = ['#2ED3C6', '#7FB2FF', '#FFC857', '#FF9F7A', '#B8E986', '#9DB3C8', '#5AE0A8', '#4E7BA6'];
const TRIAL_MAX = 3;
const st = { preset: 'build', own: false, sups: [], groups: null, edited: false, active: 0, tab: 'compare', negSup: null, overhead: 250, weights: { price: 50, delivery: 20, payment: 15, warranty: 15 }, onlyFlags: false };
let res = null;
const $ = DK.$, esc = DK.esc, T = DK.t;
const F = (k, ...a) => { const v = (DK.lang === 'en' ? en : ar)[k]; return typeof v === 'function' ? v(...a) : v; };
const L = () => DK.lang === 'en' ? 'en' : 'ar';
const money = (n, d) => E.money(n, L(), d);
const unitP = n => DK.fmt(n, Math.abs(n) >= 100 || Math.round(n * 100) % 100 === 0 ? 0 : 2);
const pct = x => DK.fmt(x * 100, Math.abs(x) < 0.1 ? 1 : 0) + '%';
const dot = s => '<i class="sdot" style="background:' + COLORS[s % COLORS.length] + '" aria-hidden="true"></i>';

/* ---------- state ---------- */
function loadSample(key) {
  st.preset = key; st.own = false; st.edited = false; st.active = Math.min(st.active, 2);
  st.sups = E.sample(key, L()).map(s => ({ name: s.name, text: s.text, mode: s.mode, items: s.items, meta: s.meta, read: Object.assign({}, s.meta), skipped: s.skipped, fmt: s.mode === 'cells' ? 'cells' : 'text' }));
  st.overhead = E.SAMPLES[key].overhead; st.negSup = null; st.weights = { price: 50, delivery: 20, payment: 15, warranty: 15 }; if ($('#weights')) $('#weights').dataset.lang = '';
  realign(); syncEditor(); draw();
}
function parseSup(s) {
  const q = E.parseQuote(s.text || '');
  s.items = q.items; s.skipped = q.skipped; s.fmt = s.mode === 'file' ? 'file' : q.format;
  // what the quote itself says fills the fields, unless the user typed over them
  const read = q.meta; s.read = read;
  ['deliveryDays', 'paymentDays', 'warrantyMonths', 'vatIncluded'].forEach(k => { if (read[k] !== undefined && !(s.touched && s.touched[k])) s.meta[k] = read[k]; });
}
function realign() { st.groups = E.align(st.sups.map(s => ({ items: s.items }))); st.edited = false; }
function compute() { res = E.compare(st.sups, st.groups, { overhead: st.overhead, weights: st.weights }); return res; }
function saveDraft() { if (!st.own) return; DK.save('draft', { sups: st.sups.map(s => ({ name: s.name, text: s.text, mode: s.mode, meta: s.meta, touched: s.touched || {} })), overhead: st.overhead, weights: st.weights }); }

/* ---------- supplier editor ---------- */
function drawSupTabs() {
  const tabs = st.sups.map((s, i) => '<button type="button" role="tab" aria-selected="' + (i === st.active) + '" data-sup="' + i + '">' + dot(i) + '<span class="t">' + esc(s.name || F('newSup', i)) + '</span><span class="cnt">' + s.items.length + '</span></button>').join('');
  $('#stabs').innerHTML = tabs + '<button type="button" id="addSup" class="ghost">+ ' + esc(T('addSup')) + '</button>';
  $('#supCount').textContent = F('supCount', st.sups.length);
}
function syncEditor() {
  const s = st.sups[st.active]; if (!s) return;
  $('#supName').value = s.name || '';
  $('#quote').value = s.text || '';
  $('#mDel').value = s.meta.deliveryDays ?? ''; $('#mPay').value = s.meta.paymentDays ?? ''; $('#mWar').value = s.meta.warrantyMonths ?? '';
  $('#mVat').checked = !!s.meta.vatIncluded;
  $('#rmSup').hidden = st.sups.length <= 2;
  drawSupTabs(); drawReadout();
}
function drawReadout() {
  const s = st.sups[st.active]; if (!s) return;
  const f = s.fmt === 'cells' ? T('fCells') : s.fmt === 'file' ? T('fFile') : T('fText');
  let h = s.items.length ? '<span class="pill good">' + esc(F('readOk', s.items.length, f)) + '</span>' : '<span class="pill warn">' + esc(T('readNone')) + '</span>';
  const r = s.read || {}, bits = [];
  if (r.deliveryDays !== undefined) bits.push(F('mDel', DK.fmt(r.deliveryDays)));
  if (r.paymentDays !== undefined) bits.push(F('mPay', r.paymentDays));
  if (r.warrantyMonths !== undefined) bits.push(F('mWar', DK.fmt(r.warrantyMonths)));
  if (r.vatIncluded !== undefined) bits.push(r.vatIncluded ? T('mVatY') : T('mVatN'));
  if (bits.length) h += '<span class="sub">' + esc(T('metaRead')) + ' ' + esc(bits.join(' · ')) + '</span>';
  if (s.skipped && s.skipped.length) h += '<details class="sk"><summary>' + esc(F('skipped', s.skipped.length)) + '</summary><ul>' + s.skipped.slice(0, 8).map(x => '<li>' + esc(x) + '</li>').join('') + '</ul></details>';
  $('#readout').innerHTML = h;
}
let tmr = null;
function onQuoteChange() {
  const s = st.sups[st.active]; s.text = $('#quote').value; if (s.mode === 'file') s.mode = 'text';
  st.own = true; DK.$$('[data-sample]').forEach(el => el.hidden = true);
  clearTimeout(tmr); tmr = setTimeout(() => { const was = st.edited; parseSup(s); realign(); if (was) DK.toast(T('realigned')); syncMetaInputs(); drawSupTabs(); drawReadout(); draw(); saveDraft(); }, 220);
}
function syncMetaInputs() { const s = st.sups[st.active]; $('#mDel').value = s.meta.deliveryDays ?? ''; $('#mPay').value = s.meta.paymentDays ?? ''; $('#mWar').value = s.meta.warrantyMonths ?? ''; $('#mVat').checked = !!s.meta.vatIncluded; }
$('#quote').addEventListener('input', onQuoteChange);
$('#supName').addEventListener('input', () => { st.sups[st.active].name = $('#supName').value; st.own = true; drawSupTabs(); draw(); saveDraft(); });
[['#mDel', 'deliveryDays'], ['#mPay', 'paymentDays'], ['#mWar', 'warrantyMonths']].forEach(([id, k]) => $(id).addEventListener('input', () => {
  const s = st.sups[st.active], v = $(id).value.trim(); s.meta[k] = v === '' ? null : Math.max(0, DK.num(v)); s.touched = Object.assign(s.touched || {}, { [k]: true }); draw(); saveDraft();
}));
$('#mVat').addEventListener('change', () => { setVat(st.active, $('#mVat').checked); });
function setVat(i, v) { const s = st.sups[i]; s.meta.vatIncluded = v; s.touched = Object.assign(s.touched || {}, { vatIncluded: true }); if (i === st.active) $('#mVat').checked = v; draw(); saveDraft(); }
$('#stabs').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.id === 'addSup') return addSup();
  st.active = +b.dataset.sup; syncEditor();
});
$('#stabs').addEventListener('keydown', e => {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  const btns = DK.$$('#stabs [role=tab]'), i = btns.indexOf(document.activeElement); if (i < 0) return;
  const dir = (e.key === 'ArrowLeft') === (DK.lang === 'ar') ? 1 : -1, n = (i + dir + btns.length) % btns.length;
  btns[n].focus(); btns[n].click();
});
function addSup() {
  if (st.sups.length >= TRIAL_MAX && !DK.entitled()) { DK.gate('gMore'); return; }
  st.sups.push({ name: F('newSup', st.sups.length), text: '', mode: 'text', items: [], meta: { vatIncluded: false }, read: {}, skipped: [], fmt: 'text' });
  st.own = true; DK.$$('[data-sample]').forEach(el => el.hidden = true);
  st.active = st.sups.length - 1; realign(); syncEditor(); draw(); $('#quote').focus();
}
$('#rmSup').addEventListener('click', () => {
  if (st.sups.length <= 2) { DK.toast(T('minTwo')); return; }
  st.sups.splice(st.active, 1); st.active = Math.max(0, st.active - 1); st.own = true; st.negSup = null; realign(); syncEditor(); draw(); saveDraft();
});
$('#startOwn').addEventListener('click', () => {
  st.own = true; st.sups = [0, 1].map(i => ({ name: F('newSup', i), text: '', mode: 'text', items: [], meta: { vatIncluded: false }, read: {}, skipped: [], fmt: 'text' }));
  st.active = 0; st.negSup = null; DK.$$('[data-sample]').forEach(el => el.hidden = true); realign(); syncEditor(); draw(); DK.toast(T('ownStarted')); $('#quote').focus();
});
$('#presets').addEventListener('click', e => { const b = e.target.closest('[data-preset]'); if (b) { DK.$$('[data-sample]').forEach(el => el.hidden = false); loadSample(b.dataset.preset); } });
DK.dropzone($('#drop'), f => DK.readFile(f).then(r => {
  const sh = r.sheets.find(x => x.rows.some(row => row && row.some(c => c !== null && c !== ''))) || r.sheets[0];
  const s = st.sups[st.active];
  s.text = sh.rows.filter(row => row && row.some(c => c !== null && c !== '')).map(row => row.map(c => c === null || c === undefined ? '' : String(c)).join('\t')).join('\n');
  s.mode = 'file'; s.fileName = r.name;
  if (/^(مورد|supplier) /i.test(s.name || '') || !s.name) s.name = r.name.replace(/\.(xlsx|xls|csv|txt)$/i, '');
  st.own = true; DK.$$('[data-sample]').forEach(el => el.hidden = true);
  parseSup(s); realign(); syncEditor(); draw(); saveDraft();
  DK.toast(F('fileOk', r.name, s.items.length));
}, err => DK.toast(err.message)));

/* ---------- drawing ---------- */
function draw() {
  compute();
  drawKpis(); drawReading(); drawTabs(); drawDecision();
  DK.$$('#presets [data-preset]').forEach(b => b.setAttribute('aria-pressed', String(!st.own && b.dataset.preset === st.preset)));
}
function drawKpis() {
  const r = res, s = r.single, complete = r.sup.filter(x => x.complete);
  const dear = r.dearestComplete, p = r.practical;
  const flags = r.lines.reduce((a, l) => a + l.offers.filter(o => o.flags.length).length + (l.offers.length < st.sups.filter(x => x.items.length).length ? 1 : 0), 0);
  const multi = r.lines.filter(l => l.offers.length > 1), conf = multi.length ? multi.reduce((a, l) => a + l.conf, 0) / multi.length : 1;
  const useSplit = p && p.used.length > 1 && p.saving >= Math.max(100, 0.01 * ((s && s.totalEx) || 0));
  const k = [];
  k.push('<div class="kpi hl"><span>' + esc(T('kSingle')) + '</span><b class="name">' + esc(s && s.complete ? s.name : T('kSingleNone')) + '</b><i>' + (s && s.complete ? esc(F('kSingleSub', money(s.totalInc))) : '&nbsp;') + '</i></div>');
  const save = s && s.complete && dear && dear.s !== s.s ? dear.totalInc - s.totalInc : 0;
  k.push('<div class="kpi"><span>' + esc(T('kSave')) + '</span><b>' + (save > 0 ? esc(money(save)) : '—') + '</b><i class="up">' + (save > 0 ? esc(F('kSaveSub', pct((dear.totalEx - s.totalEx) / dear.totalEx))) : '&nbsp;') + '</i></div>');
  k.push('<div class="kpi"><span>' + esc(T('kSplit')) + '</span><b>' + (useSplit ? esc(money(p.savingInc)) : '—') + '</b><i class="up">' + esc(useSplit ? F('kSplitSub', p.used.length) : T('kSplitNo')) + '</i></div>');
  k.push('<div class="kpi"><span>' + esc(T('kLines')) + '</span><b>' + multi.length + ' / ' + r.lines.length + '</b><i>' + esc(F('kLinesSub', pct(conf), flags)) + '</i></div>');
  $('#kpis').innerHTML = k.join('');
}
function drawReading() { DK.analyst($('#ai'), E.insights(res, L())); }
function drawTabs() {
  DK.$$('#rtabs [role=tab]').forEach(b => { const on = b.dataset.tab === st.tab; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
  ['compare', 'links', 'neg'].forEach(k => $('#pane-' + k).hidden = st.tab !== k);
  $('#resSub').textContent = F('resSub', res.lines.length, st.sups.length);
  if (st.tab === 'compare') drawMatrix(); else if (st.tab === 'links') drawLinks(); else drawNeg();
}
function statusPills(o, l) {
  const p = [];
  if (o.cheapest) p.push('<span class="pill good">' + esc(T('pBest')) + '</span>');
  if (o.flags.indexOf('cheap') >= 0) p.push('<span class="pill warn">' + esc(T('pCheap')) + '</span>');
  if (o.flags.indexOf('high') >= 0) p.push('<span class="pill bad">' + esc(T('pHigh')) + ' +' + pct(o.perRef / l.median - 1) + '</span>');
  if (o.status === 'converted') p.push('<span class="pill info" title="' + esc(F('convFrom', o.item.unit || '')) + '">' + esc(T('pConv')) + ' · ' + esc(o.item.unit || '') + '</span>');
  if (o.status === 'assumedPack') p.push('<span class="pill info">' + esc(F('assumedPack', o.packF)) + '</span>');
  if (o.status === 'unclear') p.push('<span class="pill warn">' + esc(T('pUnclear')) + '</span>');
  if (l.qtyDiff && l.refQty && Math.abs(o.qtyRef - l.refQty) / l.refQty > 0.05) p.push('<span class="pill warn" title="' + esc(T('qtyDiffT')) + '">' + esc(T('pQty')) + ' ' + DK.fmt(o.qtyRef) + '</span>');
  if (o.flags.indexOf('conf') >= 0) p.push('<span class="pill warn">' + esc(T('pConf')) + ' ' + pct(o.conf) + '</span>');
  return p.join('');
}
function drawMatrix() {
  const r = res, n = st.sups.length;
  let h = '<thead><tr><th class="it">' + esc(T('colItem')) + '</th>' + st.sups.map((s, i) => '<th><span class="sh">' + dot(i) + esc(s.name) + '</span></th>').join('') + '<th class="n">' + esc(T('colGap')) + '</th></tr></thead><tbody>';
  r.lines.forEach(l => {
    const noted = l.offers.some(o => o.flags.length || o.status !== 'same') || l.offers.length < st.sups.filter(x => x.items.length).length;
    if (st.onlyFlags && !noted) return;
    h += '<tr><td class="it"><b>' + esc(l.label) + '</b><small>' + esc(T('qty')) + ': ' + DK.fmt(l.refQty) + ' ' + esc(l.refUnit) + (l.manual ? ' · ' + esc(T('pManual')) : '') + '</small></td>';
    for (let s = 0; s < n; s++) {
      const o = l.bySup[s];
      const lab = ' data-s="' + esc(st.sups[s].name) + '" style="--c:' + COLORS[s % COLORS.length] + '"';
      if (!o) { h += '<td class="sp none"' + lab + '><span class="pill bad">' + esc(T('missing')) + '</span></td>'; continue; }
      h += '<td class="sp' + (o.cheapest ? ' best' : '') + '"' + lab + '><span class="pr"><span class="p">' + unitP(o.perRef) + '</span> <small class="per">' + esc(T('per')) + ' ' + esc(l.refUnit || '—') + '</small></span>' +
        '<small class="lc">' + esc(T('forQty')) + ': ' + esc(money(o.cost)) + '</small><span class="nm" dir="auto" title="' + esc(o.item.name) + '">' + esc(o.item.name) + '</span><span class="pl">' + statusPills(o, l) + '</span></td>';
    }
    const us = l.offers.filter(o => o.status !== 'unclear');
    h += '<td class="n gap" data-s="' + esc(T('colGap')) + '">' + (us.length > 1 ? esc(money((l.max - l.min) * l.refQty)) + '<small style="display:block;color:var(--mut)">' + pct(l.min ? (l.max - l.min) / l.min : 0) + '</small>' : '—') + '</td></tr>';
  });
  h += '</tbody><tfoot><tr><td class="it">' + esc(T('totalRow')) + '</td>' + r.sup.map(x => '<td class="ft" data-s="' + esc(x.name) + '" style="--c:' + COLORS[x.s % COLORS.length] + '">' + esc(money(x.totalEx)) + '<small style="display:block;color:var(--mut);font-weight:400">' + esc(F('covered', x.covered, x.lines)) + '</small></td>').join('') + '<td></td></tr></tfoot>';
  $('#matrix').innerHTML = h;
}
function drawLinks() {
  const r = res, n = st.sups.length;
  $('#links').innerHTML = r.lines.map(l => {
    const g = st.groups[l.gi], c = l.conf, multi = l.offers.length > 1;
    const cp = l.manual ? '<span class="pill info">' + esc(T('manual')) + '</span>' : !multi ? '' : c >= 0.8 ? '<span class="pill good">' + esc(T('confHi')) + ' ' + pct(c) + '</span>' : c >= 0.62 ? '<span class="pill info">' + esc(T('confMid')) + ' ' + pct(c) + '</span>' : '<span class="pill warn">' + esc(T('confLo')) + ' ' + pct(c) + '</span>';
    const cells = [];
    for (let s = 0; s < n; s++) {
      const cur = g.members[s], id = 'lk-' + l.gi + '-' + s;
      cells.push('<div><label for="' + id + '">' + dot(s) + '<span>' + esc(st.sups[s].name) + '</span></label><select class="plain" id="' + id + '" data-gi="' + l.gi + '" data-s="' + s + '"><option value="">' + esc(T('notThere')) + '</option>' +
        st.sups[s].items.map((it, i) => '<option value="' + i + '"' + (cur === i ? ' selected' : '') + '>' + esc(it.name) + '</option>').join('') + '</select></div>');
    }
    return '<li><div class="lh"><b>' + esc(l.label) + '</b>' + cp + (multi ? '<button type="button" class="sm" data-split="' + l.gi + '">' + esc(T('splitBtn')) + '</button>' : '') + '</div><div class="ls">' + cells.join('') + '</div></li>';
  }).join('');
}
$('#links').addEventListener('change', e => {
  const sl = e.target.closest('select[data-gi]'); if (!sl) return;
  st.groups = E.relink(st.groups, +sl.dataset.gi, +sl.dataset.s, sl.value === '' ? null : +sl.value); st.edited = true; draw();
  const again = DK.$('select[data-s="' + sl.dataset.s + '"][data-gi="' + sl.dataset.gi + '"]'); if (again) again.focus();
});
$('#links').addEventListener('click', e => { const b = e.target.closest('[data-split]'); if (!b) return; st.groups = E.split(st.groups, +b.dataset.split); st.edited = true; draw(); });
$('#relinkAll').addEventListener('click', () => { realign(); draw(); });
function drawNeg() {
  const r = res;
  if (st.negSup === null || st.negSup >= st.sups.length) st.negSup = r.single ? r.single.s : 0;
  $('#negSeg').innerHTML = st.sups.map((s, i) => '<button type="button" data-neg="' + i + '" aria-pressed="' + (i === st.negSup) + '">' + dot(i) + esc(s.name) + '</button>').join('');
  const list = E.negotiation(r, st.negSup);
  $('#negList').innerHTML = list.length ? list.slice(0, 8).map(n => '<li><b>' + esc(n.label) + '</b><span class="v">' + esc(money(n.gap)) + '</span><small>' + esc(F('negRow', money(n.now) + ' ' + T('per') + ' ' + (n.unit || ''), money(n.target), st.sups[n.by].name)) + '</small></li>').join('') : '<li><b>' + esc(T('negNone')) + '</b></li>';
  $('#negMsg').textContent = E.negotiationText(r, st.negSup, L());
}
$('#negSeg').addEventListener('click', e => { const b = e.target.closest('[data-neg]'); if (b) { st.negSup = +b.dataset.neg; drawNeg(); } });
$('#copyMsg').addEventListener('click', () => DK.copy($('#negMsg').textContent));
$('#rtabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) { st.tab = b.dataset.tab; drawTabs(); } });
$('#rtabs').addEventListener('keydown', e => {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  const ks = ['compare', 'links', 'neg'], i = ks.indexOf(st.tab), dir = (e.key === 'ArrowLeft') === (DK.lang === 'ar') ? 1 : -1;
  st.tab = ks[(i + dir + 3) % 3]; drawTabs(); DK.$('#rtabs [data-tab="' + st.tab + '"]').focus();
});
$('#onlyFlags').addEventListener('change', () => { st.onlyFlags = $('#onlyFlags').checked; drawMatrix(); });

function whoList(plan) {
  const by = {}; plan.pick.forEach(k => { if (k.s === null) return; (by[k.s] = by[k.s] || { k: 0, v: 0 }); by[k.s].k++; by[k.s].v += k.cost; });
  return '<details><summary>' + esc(T('planWho')) + '</summary><ul>' + Object.keys(by).map(Number).sort((a, b) => by[b].v - by[a].v).map(s => '<li>' + esc(F('whoLine', st.sups[s].name, by[s].k, money(by[s].v))) + '</li>').join('') + '</ul></details>';
}
function drawDecision() {
  const r = res, s = r.single, p = r.practical, sp = r.split, base = s && s.complete ? s : null;
  const useSplit = p && p.used.length > 1 && p.saving >= Math.max(100, 0.01 * ((s && s.totalEx) || 0));
  const rec = useSplit ? 'p' : base ? 's' : 'p';
  const tile = (key, title, amt, who, sv, extra) => '<div class="plan' + (rec === key ? ' rec' : '') + '">' + (rec === key ? '<span class="tag">' + esc(T('recommended')) + '</span>' : '') + '<h3>' + esc(title) + '</h3><div class="amt">' + amt + '</div><div class="who">' + who + '</div>' + sv + (extra || '') + '</div>';
  let h = '';
  const terms = x => [x.deliveryDays !== null ? F('mDel', DK.fmt(x.deliveryDays)) : '', x.paymentDays !== null ? F('mPay', x.paymentDays) : '', x.warrantyMonths ? F('mWar', DK.fmt(x.warrantyMonths)) : ''].filter(Boolean).join(' · ');
  h += base ? tile('s', T('planSingle'), esc(money(base.totalInc)), dot(base.s) + ' ' + esc(base.name) + ' · ' + esc(T('planInc')), '<div class="sv no">' + esc(F('planSups', 1)) + '</div><div class="sub">' + esc(terms(base)) + '</div>', '')
    : tile('s', T('planSingle'), '—', esc(T('planNA')), '', '');
  if (p) {
    const same = p.used.length === 1;
    h += tile('p', T('planPractical'), esc(money(p.totalInc)), p.used.map(x => dot(x) + ' ' + esc(st.sups[x].name)).join(' + ') + ' · ' + esc(T('planInc')),
      same ? '<div class="sv no">' + esc(T('planSame')) + '</div>' : (base ? (p.saving > 0 ? '<div class="sv">' + esc(F('planSave', money(p.savingInc), pct(p.savingPct))) + '</div><div class="sub">' + esc(F('planOh', money(p.overheadTotal))) + '</div>' : '<div class="sv no">' + esc(T('planNoSave')) + '</div>') : '<div class="sv no">' + esc(F('planSups', p.used.length)) + '</div>'), whoList(p));
  }
  if (sp) h += tile('x', T('planSplit'), esc(money(sp.totalInc)), esc(F('planSups', sp.used.length)) + ' · ' + esc(T('planInc')), base ? '<div class="sv">' + esc(F('planSave', money(sp.savingInc), pct(sp.savingPct))) + '</div><div class="sub">' + esc(F('planVs', base.name)) + ' · ' + esc(T('planBeforeOh')) + '</div>' : '<div class="sub">' + esc(T('planBeforeOh')) + '</div>', whoList(sp));
  $('#plans').innerHTML = h;
  // suppliers table
  $('#supTable').innerHTML = '<thead><tr><th>' + esc(T('thSup')) + '</th><th class="n">' + esc(T('thLines')) + '</th><th class="n">' + esc(T('thEx')) + '</th><th class="n">' + esc(T('thInc')) + '</th><th>' + esc(T('thBasis')) + '</th><th class="n">' + esc(T('thScore')) + '</th></tr></thead><tbody>' +
    r.sup.map(x => '<tr' + (s && x.s === s.s ? ' class="hl"' : '') + '><td>' + dot(x.s) + ' ' + esc(x.name) + '</td><td class="n">' + x.covered + '/' + x.lines + '</td><td class="n">' + esc(money(x.totalEx)) + '</td><td class="n">' + esc(money(x.totalInc)) + '</td>' +
      '<td><label class="vt"><input type="checkbox" data-vat="' + x.s + '"' + (x.vatIncluded ? ' checked' : '') + '><span>' + esc(T('basisInc')) + '</span></label></td><td class="n"><b>' + x.score + '</b></td></tr>').join('') + '</tbody>';
  // weights
  if (!$('#weights').children.length || $('#weights').dataset.lang !== DK.lang) {
    $('#weights').dataset.lang = DK.lang;
    $('#weights').innerHTML = [['price', 'wPrice'], ['delivery', 'wDelivery'], ['payment', 'wPayment'], ['warranty', 'wWarranty']].map(([k, t]) =>
      '<div class="wrow"><label for="w-' + k + '">' + esc(T(t)) + '</label><input type="range" id="w-' + k + '" min="0" max="100" step="5" value="' + st.weights[k] + '" data-w="' + k + '"><output for="w-' + k + '" id="o-' + k + '">' + st.weights[k] + '</output></div>').join('');
  }
  if (document.activeElement !== $('#overhead')) $('#overhead').value = st.overhead;
  DK.barList($('#scores'), r.ranked.map(x => ({ label: x.name, value: x.score, tone: x === r.ranked[0] ? 'on' : '' })), v => String(v));
}
$('#supTable').addEventListener('change', e => { const c = e.target.closest('[data-vat]'); if (c) setVat(+c.dataset.vat, c.checked); });
$('#weights').addEventListener('input', e => { const w = e.target.closest('[data-w]'); if (!w) return; st.weights[w.dataset.w] = +w.value; $('#o-' + w.dataset.w).textContent = w.value; compute(); drawReading(); drawKpis(); drawDecision(); saveDraft(); });
$('#overhead').addEventListener('input', () => { st.overhead = Math.max(0, DK.num($('#overhead').value)); compute(); drawReading(); drawKpis(); drawDecision(); saveDraft(); });

/* ---------- full version ---------- */
function exportRows() {
  const r = res, rows = [[T('colItem'), T('qty'), ''].concat(st.sups.map(s => s.name + ' · ' + T('colUnitP')), st.sups.map(s => s.name + ' · ' + T('colCost')), [T('colCheapest'), T('colStatus')])];
  r.lines.forEach(l => rows.push([l.label, DK.r2(l.refQty), l.refUnit].concat(l.bySup.map(o => o ? DK.r2(o.perRef) : ''), l.bySup.map(o => o ? DK.r2(o.cost) : ''),
    [l.cheapest !== null ? st.sups[l.cheapest].name : '', l.offers.filter(o => o.flags.length).map(o => st.sups[o.s].name + ': ' + o.flags.join('/')).join('; ')])));
  return rows;
}
$('#export').addEventListener('click', () => {
  if (!DK.gate('gExport')) return;
  const r = res;
  DK.exportXlsx('smart-compare.xlsx', [
    { name: T('sheetCmp'), rows: exportRows() },
    { name: T('sheetSup'), rows: [[T('thSup'), T('thLines'), T('thEx'), T('thInc'), T('thScore')]].concat(r.sup.map(x => [x.name, x.covered + '/' + x.lines, DK.r2(x.totalEx), DK.r2(x.totalInc), x.score])) },
    { name: T('sheetNeg'), rows: [[T('thSup'), T('colItem'), T('colUnitP'), T('colCheapest'), T('colCost')]].concat([].concat.apply([], st.sups.map((s, i) => E.negotiation(r, i).map(n => [s.name, n.label, DK.r2(n.now), DK.r2(n.target), DK.r2(n.gap)])))) },
    { name: T('sheetMemo'), rows: E.memo(r, L()).map(x => [x]) }]);
});
$('#memoBtn').addEventListener('click', () => {
  if (!DK.gate('gMemo')) return;
  const lines = E.memo(res, L());
  $('#memo').innerHTML = '<h2>' + esc(T('memoTitle')) + '</h2><p>' + esc(T('memoDate')) + ': ' + new Date().toLocaleDateString(DK.lang === 'en' ? 'en-GB' : 'ar-SA-u-nu-latn') + '</p>' + lines.map(x => '<p>' + esc(x) + '</p>').join('');
  window.print();
});
$('#saveV').addEventListener('click', () => {
  if (!DK.gate('gSave')) return;
  const all = DK.load('versions', []); all.push({ at: Date.now(), sups: st.sups.map(s => ({ name: s.name, text: s.text, meta: s.meta })), overhead: st.overhead, weights: st.weights }); DK.save('versions', all.slice(-30)); DK.toast(T('savedV'));
});
$('#copySum').addEventListener('click', () => { const i = E.insights(res, L()); DK.copy([i.summary].concat(i.insights.map(x => '• ' + x.title + ': ' + (x.body || '') + (x.action ? ' ' + x.action : ''))).join('\n')); });

/* ---------- start ---------- */
document.addEventListener('dk:lang', () => {
  if (!st.own) loadSample(st.preset); else { syncEditor(); draw(); }
});
const draft = DK.load('draft', null);
if (draft && draft.sups && draft.sups.length >= 2) {
  st.own = true; st.overhead = draft.overhead || 0; st.weights = Object.assign(st.weights, draft.weights || {});
  st.sups = draft.sups.slice(0, DK.entitled() ? 99 : TRIAL_MAX).map(s => { const o = { name: s.name, text: s.text, mode: s.mode || 'text', meta: Object.assign({ vatIncluded: false }, s.meta), touched: s.touched || {}, items: [], read: {}, skipped: [] }; parseSup(o); return o; });
  DK.$$('[data-sample]').forEach(el => el.hidden = true);
  realign(); syncEditor(); draw(); DK.toast(T('restored'));
} else loadSample('build');
}
