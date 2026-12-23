(function () {
'use strict';
var QE = window.QuoteEngine;
var P = { slug: 'quote-builder', name: { ar: 'منشئ عروض الأسعار', en: 'Quote Builder' }, tagline: { ar: 'حلول DASHIO الجاهزة', en: 'DASHIO ready solutions' }, status: 'trial',
  full: { ar: ['تحميل العرض PDF بمقاس A4 جاهز للطباعة والإرسال', 'تصدير Word لتعديله في مكتبك', 'حفظ العروض وفتحها لاحقاً، مع سجل ترقيم تلقائي', 'قائمة عملائك المحفوظة', 'شعار منشأتك على العرض', 'بدون علامة النسخة التجريبية'],
    en: ['Download the quote as an A4 PDF, ready to print and send', 'Word export to edit in your office', 'Save quotes and reopen them, with automatic numbering history', 'Your saved client list', 'Your logo on the quote', 'No trial watermark'] } };
var D = {
  ar: {
    h1a: 'اكتب البنود كما ترسلها على الواتساب،', h1b: 'واستلم عرض سعر جاهز للإرسال',
    lead: 'يفهم الكمية والوحدة والسعر من كلامك، يحسب الخصم والضريبة ويكتب المبلغ بالحروف، ثم يراجع العرض قبل أن يراه عميلك: هامش ربحك، شروط الدفع، والأسعار غير المعتادة.',
    c1: 'يفهم العربي والإنجليزي والأرقام الهندية', c2: 'تفقيط عربي وإنجليزي', c3: 'مراجعة جاهزية قبل الإرسال', c4: 'تكلفتك لا تظهر للعميل',
    smartT: 'الإدخال الذكي', smartL: 'الصق البنود كما تكتبها، سطراً لكل بند', exT: 'جرّب:', add: 'أضف إلى العرض', replace: 'استبدل البنود الحالية',
    smartNote: 'القراءة تجري في متصفحك بقواعد ثابتة، وليست محادثة مع ذكاء اصطناعي. راجع أي بند معلَّم بالأصفر أو الأحمر.',
    parsedHead: function (n, ig) { return n ? 'فهمت <b>' + n + '</b> ' + (n === 1 ? 'بنداً' : n <= 10 ? 'بنود' : 'بنداً') + (ig ? ' وتجاهلت ' + ig + ' ' + (ig === 1 ? 'سطراً بلا أرقام' : 'أسطر بلا أرقام') : '') : 'اكتب سطراً فيه كمية أو سعر'; },
    high: 'واثق', mid: 'راجع', low: 'أكمل', edit: 'معدّل',
    fl_noPrice: 'لم أجد سعراً', fl_priceGuess: 'السعر مستنتج من موقعه', fl_qtyDefault: 'لا كمية: اعتبرتها 1', fl_qtyGuess: 'الكمية مستنتجة', fl_unitGuess: 'الوحدة مستنتجة', fl_pairGuess: 'أيهما الكمية وأيهما السعر؟', fl_extraNumbers: 'أرقام إضافية لم أفهمها', fl_noDesc: 'الوصف قصير', fl_fromTotal: 'السعر = الإجمالي ÷ الكمية',
    scoreT: 'جاهزية العرض', kTotal: 'الإجمالي', kProfit: 'ربحك المتوقع', kPrivate: 'لك فقط، لا يُطبع', kMargin: 'الهامش', kLines: 'البنود', inclVat: 'شامل الضريبة', exVat: 'بدون ضريبة', noCost: 'أضف التكلفة',
    linesBelow: function (n) { return n ? n + ' تحت التكلفة' : 'لا بند تحت التكلفة'; }, linesUnsure: function (n) { return n ? n + ' للمراجعة' : 'كلها واضحة'; },
    wordsT: 'بالحروف', fix: 'أصلح', apply: 'طبّق',
    linesT: 'بنود العرض', privNote: 'خانة «تكلفتك» للحساب فقط ولا تُطبع', addLine: 'بند جديد', cDesc: 'الوصف', cQty: 'الكمية', cUnit: 'الوحدة', cPrice: 'سعر الوحدة', cCost: 'تكلفتك', cAmt: 'الإجمالي', cMg: 'الهامش',
    up: 'انقل البند للأعلى', down: 'انقل البند للأسفل', del: 'احذف البند', lineN: 'البند', noUnit: 'غير محدد', newQuote: 'عرض جديد فارغ', resetSample: 'أعد المثال',
    sSub: 'المجموع', sDisc: 'الخصم', sNet: 'الصافي', sVat: 'الضريبة 15%', sTot: 'الإجمالي',
    detT: 'تفاصيل العرض', lgSeller: 'منشأتك', sName: 'اسم المنشأة', sCity: 'المدينة', sPhone: 'الجوال (اختياري)', sEmail: 'البريد', lgClient: 'العميل', cName: 'اسم العميل', cContact: 'الشخص المسؤول', cPhone: 'جوال العميل (اختياري)',
    lgQuote: 'العرض', qNo: 'رقم العرض', qDate: 'التاريخ', validDays: 'مدة الصلاحية', days: 'يوماً', validUntil: 'ساري حتى', subject: 'الموضوع',
    lgExec: 'مدة التنفيذ أو التوريد', periodN: 'المدة', periodU: 'الوحدة', periodS: 'تبدأ', pu_wday: 'أيام عمل', pu_day: 'أيام', pu_week: 'أسابيع', pu_month: 'أشهر',
    lgTerms: 'شروط الدفع', t_adv100: '100% مقدماً', t_5050: '50 / 50', t_304030: '30 / 40 / 30', t_custom: 'مخصّص', addStage: 'أضف دفعة', stageL: 'موعد الدفعة', stagePct: 'النسبة %', delStage: 'احذف الدفعة',
    stSum: function (s) { return 'المجموع ' + s + '%'; },
    lgMoney: 'الخصم والضريبة واللون', discT: 'نوع الخصم', discAmt: 'مبلغ', discPct: 'نسبة', discV: 'قيمة الخصم', vatT: 'أضف ضريبة القيمة المضافة 15%', accentT: 'لون العرض', accentReset: 'لون DASHIO',
    lgNotes: 'ملاحظات وشروط تظهر في العرض',
    prevT: 'معاينة العرض A4', prevSub: 'تتحدث مع كل تعديل', pdf: 'حمّل PDF', word: 'Word', save: 'احفظ العرض', logo: 'شعارك',
    coverT: 'رسالة مرافقة مقترحة', copy: 'انسخ', coverNote: 'تتغير مع العرض. انسخها وأرسلها مع ملف العرض من جوالك أو بريدك.',
    zoom: 'كبّر المعاينة', unzoom: 'صغّر المعاينة', oksH: 'مكتمل:', histT: 'عروضك وعملاؤك', histTrial: 'في النسخة الكاملة تُحفظ عروضك مع سجل ترقيم تلقائي وقائمة عملاء. في التجربة تبقى مسودتك الحالية على هذا الجهاز فقط.', histFull: function (n, next) { var w = n === 1 ? 'عرض واحد محفوظ' : n === 2 ? 'عرضان محفوظان' : n <= 10 ? n + ' عروض محفوظة' : n + ' عرضاً محفوظاً'; return (n ? w + '. ' : 'لا عروض محفوظة بعد. ') + 'الرقم التالي: ' + next; },
    openHist: 'عروضي المحفوظة', clients: 'قائمة العملاء', open: 'افتح', saved: 'حُفظ العرض', logoBig: 'الشعار أكبر من 600 كيلوبايت', draftBack: 'استعدت مسودتك الأخيرة',
    howT: 'كيف يعمل', h1t: 'الصق', h1d: 'البنود كما تكتبها لعميلك في الواتساب، بالعربي أو الإنجليزي.', h2t: 'افهم', h2d: 'يستخرج الكمية والوحدة والسعر ويعلّم ما لم يتأكد منه.', h3t: 'راجع', h3d: 'هامش كل بند، الدفعات مقابل تكلفتك، الأسعار الشاذة، والتقريب.', h4t: 'أرسل', h4d: 'عرض A4 مرتب برقم وصلاحية وشروط ومبلغ بالحروف، مع رسالة مرافقة.',
    gPdf: 'تحميل PDF', gWord: 'تصدير Word', gSave: 'حفظ العروض', gLogo: 'رفع الشعار', gHist: 'سجل العروض', gClients: 'قائمة العملاء',
    // the paper
    pTitle: 'عرض سعر', pAlt: 'QUOTATION', pNo: 'رقم العرض', pDate: 'التاريخ', pValid: 'ساري حتى', pPeriod: 'مدة التنفيذ', pTo: 'مقدَّم إلى', pSubj: 'الموضوع:', pI: '#', pDesc: 'الوصف', pQty: 'الكمية', pUnit: 'الوحدة', pPrice: 'سعر الوحدة', pAmt: 'الإجمالي',
    pWords: 'المبلغ بالحروف', pSub: 'المجموع', pDisc: 'الخصم', pNet: 'الصافي قبل الضريبة', pVat: 'ضريبة القيمة المضافة 15%', pTot: 'الإجمالي المستحق', pTotNoVat: 'الإجمالي', pPay: 'شروط الدفع', pExec: 'التنفيذ والصلاحية', pValidFor: function (d, u) { return 'العرض ساري ' + d + ' حتى ' + u; },
    pSign: 'اعتماد العميل', pSignN: 'الاسم', pSignS: 'التوقيع والختم', pSignD: 'التاريخ', pNotInv: 'هذا عرض سعر وليس فاتورة ضريبية.', pBy: 'أُعدّ بأداة DASHIO', pEmpty: 'أضف بنداً ليظهر هنا', wm: 'نسخة تجريبية · DASHIO',
    validDaysTxt: function (n) { return n === 1 ? 'يوماً واحداً' : n === 2 ? 'يومين' : n <= 10 ? n + ' أيام' : n + ' يوماً'; }
  },
  en: {
    h1a: 'Type your items the way you send them on WhatsApp,', h1b: 'get a quotation ready to send',
    lead: 'It reads quantity, unit and price from your words, works out discount and VAT, writes the amount in words, then reviews the quote before your client sees it: your margin, payment terms and unusual prices.',
    c1: 'Reads Arabic, English and Arabic-Indic digits', c2: 'Amount in Arabic and English words', c3: 'Readiness review before sending', c4: 'Your costs never reach the client',
    smartT: 'Smart entry', smartL: 'Paste your items as you would type them, one per line', exT: 'Try:', add: 'Add to quote', replace: 'Replace current lines',
    smartNote: 'Reading happens in your browser with fixed rules; it is not an AI chat. Check any line marked amber or red.',
    parsedHead: function (n, ig) { return n ? 'Understood <b>' + n + '</b> ' + (n === 1 ? 'line' : 'lines') + (ig ? ', skipped ' + ig + ' without numbers' : '') : 'Type a line with a quantity or a price'; },
    high: 'Sure', mid: 'Check', low: 'Complete', edit: 'Edited',
    fl_noPrice: 'No price found', fl_priceGuess: 'Price guessed from position', fl_qtyDefault: 'No quantity: set to 1', fl_qtyGuess: 'Quantity guessed', fl_unitGuess: 'Unit guessed', fl_pairGuess: 'Which is quantity, which is price?', fl_extraNumbers: 'Extra numbers not understood', fl_noDesc: 'Description too short', fl_fromTotal: 'Price = total ÷ quantity',
    scoreT: 'Quote readiness', kTotal: 'Total', kProfit: 'Expected profit', kPrivate: 'For you only, not printed', kMargin: 'Margin', kLines: 'Lines', inclVat: 'incl. VAT', exVat: 'no VAT', noCost: 'Add costs',
    linesBelow: function (n) { return n ? n + ' below cost' : 'none below cost'; }, linesUnsure: function (n) { return n ? n + ' to check' : 'all clear'; },
    wordsT: 'In words', fix: 'Fix', apply: 'Apply',
    linesT: 'Quote lines', privNote: '"Your cost" is for your maths only and is never printed', addLine: 'New line', cDesc: 'Description', cQty: 'Qty', cUnit: 'Unit', cPrice: 'Unit price', cCost: 'Your cost', cAmt: 'Amount', cMg: 'Margin',
    up: 'Move line up', down: 'Move line down', del: 'Delete line', lineN: 'Line', noUnit: 'Not set', newQuote: 'New blank quote', resetSample: 'Reload the example',
    sSub: 'Subtotal', sDisc: 'Discount', sNet: 'Net', sVat: 'VAT 15%', sTot: 'Total',
    detT: 'Quote details', lgSeller: 'Your business', sName: 'Business name', sCity: 'City', sPhone: 'Mobile (optional)', sEmail: 'Email', lgClient: 'Client', cName: 'Client name', cContact: 'Contact person', cPhone: 'Client mobile (optional)',
    lgQuote: 'Quotation', qNo: 'Quote number', qDate: 'Date', validDays: 'Valid for', days: 'days', validUntil: 'Valid until', subject: 'Subject',
    lgExec: 'Delivery or execution period', periodN: 'Period', periodU: 'Unit', periodS: 'Starts', pu_wday: 'working days', pu_day: 'days', pu_week: 'weeks', pu_month: 'months',
    lgTerms: 'Payment terms', t_adv100: '100% upfront', t_5050: '50 / 50', t_304030: '30 / 40 / 30', t_custom: 'Custom', addStage: 'Add payment', stageL: 'When it is due', stagePct: 'Share %', delStage: 'Delete payment',
    stSum: function (s) { return 'Total ' + s + '%'; },
    lgMoney: 'Discount, VAT and colour', discT: 'Discount type', discAmt: 'Amount', discPct: 'Percent', discV: 'Discount', vatT: 'Add 15% VAT', accentT: 'Quote colour', accentReset: 'DASHIO colour',
    lgNotes: 'Notes and terms shown on the quote',
    prevT: 'A4 preview', prevSub: 'Updates with every change', pdf: 'Download PDF', word: 'Word', save: 'Save quote', logo: 'Your logo',
    coverT: 'Suggested cover message', copy: 'Copy', coverNote: 'It follows the quote. Copy it and send it with the quote file from your phone or email.',
    zoom: 'Enlarge preview', unzoom: 'Fit preview', oksH: 'In place:', histT: 'Your quotes and clients', histTrial: 'The full version saves your quotes with automatic numbering and a client list. In the trial only your current draft stays on this device.', histFull: function (n, next) { return (n ? n + ' saved quotes. ' : 'No saved quotes yet. ') + 'Next number: ' + next; },
    openHist: 'My saved quotes', clients: 'Client list', open: 'Open', saved: 'Quote saved', logoBig: 'The logo is larger than 600 KB', draftBack: 'Your last draft is back',
    howT: 'How it works', h1t: 'Paste', h1d: 'your items as you would type them to a client on WhatsApp, in Arabic or English.', h2t: 'Understand', h2d: 'it pulls out quantity, unit and price, and marks what it is unsure of.', h3t: 'Review', h3d: 'margin per line, payments against your costs, odd prices and rounding.', h4t: 'Send', h4d: 'a clean A4 quote with number, validity, terms and amount in words, plus a cover message.',
    gPdf: 'PDF download', gWord: 'Word export', gSave: 'Saving quotes', gLogo: 'Logo upload', gHist: 'Quote history', gClients: 'Client list',
    pTitle: 'Quotation', pAlt: 'عرض سعر', pNo: 'Quote no.', pDate: 'Date', pValid: 'Valid until', pPeriod: 'Delivery', pTo: 'Prepared for', pSubj: 'Subject:', pI: '#', pDesc: 'Description', pQty: 'Qty', pUnit: 'Unit', pPrice: 'Unit price', pAmt: 'Amount',
    pWords: 'Amount in words', pSub: 'Subtotal', pDisc: 'Discount', pNet: 'Net before VAT', pVat: 'VAT 15%', pTot: 'Total due', pTotNoVat: 'Total', pPay: 'Payment terms', pExec: 'Delivery and validity', pValidFor: function (d, u) { return 'Valid for ' + d + ', until ' + u; },
    pSign: 'Client approval', pSignN: 'Name', pSignS: 'Signature and stamp', pSignD: 'Date', pNotInv: 'This is a quotation, not a tax invoice.', pBy: 'Prepared with DASHIO', pEmpty: 'Add a line to see it here', wm: 'TRIAL · DASHIO',
    validDaysTxt: function (n) { return n === 1 ? '1 day' : n + ' days'; }
  }
};
DK.init(P, D);
var t = DK.t, $ = DK.$, $$ = DK.$$, esc = DK.esc;
var DEFAULT_ACCENT = '#2ED3C6';
var SAMPLE = {
  ar: { text: 'تركيب 3 مكيفات سبليت 2 طن بسعر 2400 للوحدة\nتمديد نحاس 15 متر × 45\nعدد 3 قواعد تثبيت حديد الواحدة 120\nتمديد كهرباء 3 نقاط بسعر 150\nعقد صيانة 4 زيارات بـ ٣٥٠ للزيارة\nرافعة لرفع الوحدات الخارجية مقطوعية 900\nتمديد نحاس إضافي 5 متر × 85\nثرموستات ذكي 2 حبة ب 180',
    seller: { name: 'مؤسسة نسيم البرودة للتكييف', city: 'الرياض', phone: '', email: 'sales@naseem-cooling.example.test' }, client: { name: 'مطعم الورد', contact: 'أ. أحمد', phone: '' },
    subject: 'توريد وتركيب مكيفات سبليت مع التمديدات وعقد صيانة', notes: 'الأسعار بالريال السعودي. يشمل العرض التركيب والتشغيل التجريبي.\nأي أعمال خارج البنود أعلاه تُسعَّر بعرض مستقل.',
    ex: ['دهان جدران 120 م² @ 18', '5 ساعات برمجة بـ 250 للساعة', 'توريد 10 لفات كيبل بإجمالي 4500'] },
  en: { text: 'Install 3 split AC units 2 ton @ 2400 each\nCopper piping 15 m x 45\n3 steel mounting brackets at 120 each\nElectrical wiring 3 points @ 150\nMaintenance contract 4 visits @ 350 per visit\nCrane to lift outdoor units lump sum 900\nExtra copper piping 5 m x 85\nSmart thermostat 2 pcs @ 180',
    seller: { name: 'Naseem Cooling Est.', city: 'Riyadh', phone: '', email: 'sales@naseem-cooling.example.test' }, client: { name: 'Al Ward Restaurant', contact: 'Mr. Ahmed', phone: '' },
    subject: 'Supply and installation of split AC units with piping and a maintenance contract', notes: 'Prices in Saudi riyals. Includes installation and test run.\nAny work outside the lines above is quoted separately.',
    ex: ['Paint 120 m2 @ 18', '5 hours coding at 250/hr', '10 rolls of cable total 4500'] }
};
var COSTS = [1900, 28, 70, 60, 200, 850, 28, 210];
function todayISO() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function clone(o) { return JSON.parse(JSON.stringify(o)); }
function sampleState(lang) {
  var S = SAMPLE[lang];
  var items = QE.parseText(S.text).items;
  return { sample: true, text: S.text, q: { no: 'QT-' + new Date().getFullYear() + '-0142', date: todayISO(), validDays: 14, subject: S.subject, seller: clone(S.seller), client: clone(S.client),
    terms: { preset: '304030', custom: [] }, period: { n: 5, unit: 'wday', start: 'adv' }, discount: { type: 'amt', value: 0 }, vat: true, accent: DEFAULT_ACCENT, notes: S.notes, logo: null,
    lines: items.map(function (it, i) { return { desc: it.desc, qty: it.qty, unit: it.unit, price: it.price, cost: COSTS[i] || 0, level: it.level, flags: it.flags }; }) } };
}
var state = sampleState(DK.lang);
var draft = DK.load('draft', null);
if (draft && draft.q && Array.isArray(draft.q.lines)) { state = draft; state.sample = false; setTimeout(function () { DK.toast(t('draftBack')); }, 400); }
var parsed = { items: [], ignored: [] }, A = null;

/* ---------- smart entry ---------- */
var ta = $('#smartText');
function confBadge(level, flags) {
  var lv = level || 'edit', tip = (flags || []).map(function (f) { return t('fl_' + f); }).join('، ');
  return '<span class="cf ' + lv + '"' + (tip ? ' title="' + esc(tip) + '"' : '') + '>' + esc(t(lv)) + '</span>';
}
function drawParsed() {
  parsed = QE.parseText(ta.value);
  $('#parsedHead').innerHTML = t('parsedHead', parsed.items.length, parsed.ignored.length);
  $('#parsed').innerHTML = parsed.items.map(function (it) {
    var notes = it.flags.filter(function (f) { return f !== 'unitGuess' || it.level !== 'high'; }).map(function (f) { return t('fl_' + f); });
    return '<li>' + confBadge(it.level, it.flags) + '<span class="what"><bdi>' + esc(DK.fmt(it.qty)) + '</bdi> <i>' + esc(QE.unitLabel(it.unit, DK.lang) || '—') + ' ×</i> ' + esc(it.desc || '—') + ' <i>@ ' + esc(DK.money(it.price)) + '</i></span><span class="amt">' + esc(DK.money(QE.r2(it.qty * it.price))) + '</span>' +
      (it.level !== 'high' && notes.length ? '<small>' + esc(notes.join('، ')) + '</small>' : '') + '</li>';
  }).join('');
  $('#addParsed').disabled = $('#replaceParsed').disabled = !parsed.items.length;
}
var parseTimer;
ta.addEventListener('input', function () { state.text = ta.value; clearTimeout(parseTimer); parseTimer = setTimeout(function () { drawParsed(); persist(); }, 120); });
function toLines(items) { return items.map(function (it) { return { desc: it.desc, qty: it.qty, unit: it.unit, price: it.price, cost: 0, level: it.level, flags: it.flags }; }); }
$('#addParsed').addEventListener('click', function () { drawParsed(); if (!parsed.items.length) return; var start = state.q.lines.length; state.q.lines = state.q.lines.concat(toLines(parsed.items)); touched(); drawLines(); update(); flashLine(start); });
$('#replaceParsed').addEventListener('click', function () { drawParsed(); if (!parsed.items.length) return; state.q.lines = toLines(parsed.items); touched(); drawLines(); update(); flashLine(0); });
$$('[data-ex]').forEach(function (b) { b.addEventListener('click', function () { var line = SAMPLE[DK.lang].ex[+b.getAttribute('data-ex')]; ta.value = ta.value.replace(/\s*$/, '') + (ta.value.trim() ? '\n' : '') + line; state.text = ta.value; drawParsed(); ta.focus(); }); });

/* ---------- line editor ---------- */
var ICON = { up: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5l-7 7h4v7h6v-7h4z" fill="currentColor"/></svg>', down: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19l7-7h-4V5H9v7H5z" fill="currentColor"/></svg>', del: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 7h12l-1 13H7zM9 4h6l1 2H8z" fill="currentColor"/></svg>' };
function numStr(v) { var n = DK.num(v); return v === '' || v === null || v === undefined ? '' : String(Math.round(n * 1000) / 1000); }
function unitOptions(sel) { return '<option value="">' + esc(t('noUnit')) + '</option>' + QE.UNIT_KEYS.map(function (k) { return '<option value="' + k + '"' + (k === sel ? ' selected' : '') + '>' + esc(QE.unitLabel(k, DK.lang)) + '</option>'; }).join(''); }
function drawLines() {
  var n = state.q.lines.length;
  $('#lines').innerHTML = state.q.lines.map(function (l, i) {
    var k = t('lineN') + ' ' + (i + 1) + ': ';
    return '<div class="ln" data-i="' + i + '"><div class="no"><b>' + (i + 1) + '</b><span data-o="cf">' + confBadge(l.level, l.flags) + '</span></div>' +
      '<label class="desc"><span class="lbl">' + esc(t('cDesc')) + '</span><input class="cell" data-f="desc" aria-label="' + esc(k + t('cDesc')) + '" value="' + esc(l.desc) + '" dir="auto"></label>' +
      '<label class="qty"><span class="lbl">' + esc(t('cQty')) + '</span><input class="cell" data-f="qty" aria-label="' + esc(k + t('cQty')) + '" inputmode="decimal" value="' + esc(numStr(l.qty)) + '"></label>' +
      '<label class="unit"><span class="lbl">' + esc(t('cUnit')) + '</span><select class="cell" data-f="unit" aria-label="' + esc(k + t('cUnit')) + '">' + unitOptions(l.unit) + '</select></label>' +
      '<label class="price"><span class="lbl">' + esc(t('cPrice')) + '</span><input class="cell" data-f="price" aria-label="' + esc(k + t('cPrice')) + '" inputmode="decimal" value="' + esc(numStr(l.price)) + '"></label>' +
      '<label class="cost"><span class="lbl">' + esc(t('cCost')) + '</span><input class="cell" data-f="cost" aria-label="' + esc(k + t('cCost')) + '" inputmode="decimal" value="' + esc(l.cost ? numStr(l.cost) : '') + '" placeholder="—"></label>' +
      '<div class="amtc"><span class="lbl">' + esc(t('cAmt')) + '</span><div class="out" data-o="amt"></div></div>' +
      '<div class="mg"><span class="lbl">' + esc(t('cMg')) + '</span><span data-o="mg"></span></div>' +
      '<div class="act"><button type="button" data-a="up" aria-label="' + esc(t('up') + ' ' + (i + 1)) + '"' + (i === 0 ? ' disabled' : '') + '>' + ICON.up + '</button><button type="button" data-a="down" aria-label="' + esc(t('down') + ' ' + (i + 1)) + '"' + (i === n - 1 ? ' disabled' : '') + '>' + ICON.down + '</button><button type="button" data-a="del" aria-label="' + esc(t('del') + ' ' + (i + 1)) + '">' + ICON.del + '</button></div></div>';
  }).join('');
}
function lineOutputs() {
  var T = A.totals;
  $$('#lines .ln').forEach(function (row) {
    var i = +row.getAttribute('data-i'), L = T.lines[i]; if (!L) return;
    row.querySelector('[data-o=amt]').textContent = DK.money(L.amount, L.amount % 1 ? 2 : 0);
    var mg = row.querySelector('[data-o=mg]');
    if (L.margin === null) mg.innerHTML = '<span class="mini">—</span>';
    else { var tone = L.price < L.cost ? 'bad' : L.margin < 0.1 ? 'warn' : 'good'; mg.innerHTML = '<span class="pill ' + tone + '">' + esc(DK.pct(L.margin)) + '</span>'; }
    row.classList.toggle('below', L.hasCost && L.price < L.cost);
    row.querySelector('[data-o=cf]').innerHTML = confBadge(state.q.lines[i].level, state.q.lines[i].flags);
  });
  var M = function (n) { return '<b>' + esc(DK.money(n, n % 1 ? 2 : 0)) + '</b>'; };
  $('#lnsum').innerHTML = '<span>' + esc(t('sSub')) + ' ' + M(T.sub) + '</span>' + (T.disc ? '<span>' + esc(t('sDisc')) + ' ' + M(T.disc) + '</span>' : '') + '<span>' + esc(t('sNet')) + ' ' + M(T.net) + '</span>' + (state.q.vat !== false ? '<span>' + esc(t('sVat')) + ' ' + M(T.vat) + '</span>' : '') + '<span>' + esc(t('sTot')) + ' ' + M(T.total) + '</span>';
}
$('#lines').addEventListener('input', function (e) {
  var f = e.target.getAttribute('data-f'); if (!f) return;
  var i = +e.target.closest('.ln').getAttribute('data-i'), l = state.q.lines[i];
  l[f] = f === 'desc' || f === 'unit' ? e.target.value : DK.num(e.target.value);
  if (l.level) { l.level = null; l.flags = []; }
  touched(); schedule();
});
$('#lines').addEventListener('change', function (e) { if (e.target.getAttribute('data-f') === 'unit') { var i = +e.target.closest('.ln').getAttribute('data-i'); state.q.lines[i].unit = e.target.value; state.q.lines[i].level = null; touched(); update(); } });
$('#lines').addEventListener('click', function (e) {
  var b = e.target.closest('button[data-a]'); if (!b) return;
  var i = +b.closest('.ln').getAttribute('data-i'), L = state.q.lines, a = b.getAttribute('data-a'), to = i;
  if (a === 'up' && i > 0) { L.splice(i - 1, 0, L.splice(i, 1)[0]); to = i - 1; }
  else if (a === 'down' && i < L.length - 1) { L.splice(i + 1, 0, L.splice(i, 1)[0]); to = i + 1; }
  else if (a === 'del') { L.splice(i, 1); to = Math.min(i, L.length - 1); }
  touched(); drawLines(); update();
  var row = $('#lines .ln[data-i="' + to + '"]'); if (row) { var btn = row.querySelector('button[data-a="' + a + '"]:not([disabled])') || row.querySelector('input'); if (btn) btn.focus(); }
});
$('#addLine').addEventListener('click', function () { state.q.lines.push({ desc: '', qty: 1, unit: 'unit', price: 0, cost: 0, level: null, flags: [] }); touched(); drawLines(); update(); var r = $('#lines .ln:last-child input[data-f=desc]'); if (r) r.focus(); });
function flashLine(i) { var row = $('#lines .ln[data-i="' + i + '"]'); if (row) { row.classList.remove('flash'); void row.offsetWidth; row.classList.add('flash'); row.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } }

/* ---------- details form ---------- */
function getK(path) { return path.split('.').reduce(function (o, k) { return o ? o[k] : undefined; }, state.q); }
function setK(path, v) { var ks = path.split('.'), o = state.q; ks.slice(0, -1).forEach(function (k) { if (!o[k] || typeof o[k] !== 'object') o[k] = {}; o = o[k]; }); o[ks[ks.length - 1]] = v; }
var NUMK = { validDays: 1, 'period.n': 1, 'discount.value': 1 };
function fillForm() {
  $('#periodU').innerHTML = ['wday', 'day', 'week', 'month'].map(function (u) { return '<option value="' + u + '">' + esc(t('pu_' + u)) + '</option>'; }).join('');
  $('#periodS').innerHTML = ['adv', 'approve', 'site'].map(function (s) { return '<option value="' + s + '">' + esc(QE.START[s][DK.lang]) + '</option>'; }).join('');
  $$('[data-k]').forEach(function (el) { var v = getK(el.getAttribute('data-k')); el.value = v === undefined || v === null ? '' : (NUMK[el.getAttribute('data-k')] ? numStr(v) : v); });
  $$('#terms button').forEach(function (b) { b.textContent = t('t_' + b.getAttribute('data-p')); });
  $('#vat').checked = state.q.vat !== false;
  $('#accent').value = state.q.accent || DEFAULT_ACCENT;
  drawSegs(); drawStages();
}
document.addEventListener('input', function (e) {
  var k = e.target.getAttribute && e.target.getAttribute('data-k'); if (!k || e.target.closest('#lines')) return;
  setK(k, NUMK[k] ? DK.num(e.target.value) : e.target.value); touched(); schedule();
});
document.addEventListener('change', function (e) { var k = e.target.getAttribute && e.target.getAttribute('data-k'); if (k && e.target.tagName === 'SELECT') { setK(k, e.target.value); touched(); update(); } });
$('#vat').addEventListener('change', function () { state.q.vat = this.checked; touched(); update(); });
$('#accent').addEventListener('input', function () { state.q.accent = this.value; touched(); schedule(); });
$('#accentReset').addEventListener('click', function () { state.q.accent = DEFAULT_ACCENT; $('#accent').value = DEFAULT_ACCENT; touched(); update(); });
function drawSegs() {
  var p = (state.q.terms && state.q.terms.preset) || 'custom';
  $$('#terms button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-p') === p)); });
  var d = (state.q.discount && state.q.discount.type) || 'amt';
  $$('#discType button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-d') === d)); });
  $('#discUnit').textContent = d === 'pct' ? '%' : (DK.lang === 'en' ? 'SAR' : 'ر.س');
}
$('#terms').addEventListener('click', function (e) {
  var b = e.target.closest('button[data-p]'); if (!b) return; var p = b.getAttribute('data-p');
  if (p === 'custom' && state.q.terms.preset !== 'custom') state.q.terms.custom = QE.stagesOf(state.q).map(function (s) { return { label: QE.stageLabel(s, DK.lang), pct: s.pct }; });
  state.q.terms.preset = p; touched(); drawSegs(); drawStages(); update();
});
$('#discType').addEventListener('click', function (e) { var b = e.target.closest('button[data-d]'); if (!b) return; state.q.discount.type = b.getAttribute('data-d'); touched(); drawSegs(); update(); });
function drawStages() {
  var custom = state.q.terms.preset === 'custom', st = QE.stagesOf(state.q);
  $('#stages').innerHTML = st.map(function (s, i) {
    return '<div class="stage" data-s="' + i + '"><label><span class="sr">' + esc(t('stageL') + ' ' + (i + 1)) + '</span><div class="field" style="margin:0"><input data-sf="label" value="' + esc(QE.stageLabel(s, DK.lang)) + '" placeholder="' + esc(t('stageL')) + '"></div></label>' +
      '<label><span class="sr">' + esc(t('stagePct') + ' ' + (i + 1)) + '</span><div class="field" style="margin:0"><input data-sf="pct" inputmode="decimal" value="' + esc(numStr(s.pct)) + '"><span>%</span></div></label><span class="amt" data-o="st"></span>' +
      '<button type="button" data-del aria-label="' + esc(t('delStage') + ' ' + (i + 1)) + '"' + (custom && st.length > 1 ? '' : ' disabled') + '>' + ICON.del + '</button></div>';
  }).join('');
  $('#addStage').hidden = !custom;
}
$('#stages').addEventListener('input', function (e) {
  var f = e.target.getAttribute('data-sf'); if (!f) return;
  if (state.q.terms.preset !== 'custom') { state.q.terms.custom = QE.stagesOf(state.q).map(function (s) { return { label: QE.stageLabel(s, DK.lang), pct: s.pct }; }); state.q.terms.preset = 'custom'; drawSegs(); $('#addStage').hidden = false; $$('#stages [data-del]').forEach(function (b) { b.disabled = state.q.terms.custom.length < 2; }); }
  var i = +e.target.closest('.stage').getAttribute('data-s'); state.q.terms.custom[i][f] = f === 'pct' ? DK.num(e.target.value) : e.target.value; touched(); schedule();
});
$('#stages').addEventListener('click', function (e) { var b = e.target.closest('[data-del]'); if (!b || b.disabled) return; state.q.terms.custom.splice(+b.closest('.stage').getAttribute('data-s'), 1); touched(); drawStages(); update(); });
$('#addStage').addEventListener('click', function () { var c = state.q.terms.custom, left = Math.max(0, 100 - c.reduce(function (a, s) { return a + DK.num(s.pct); }, 0)); c.push({ label: '', pct: left }); touched(); drawStages(); update(); var ins = $$('#stages input[data-sf=label]'); ins[ins.length - 1].focus(); });

/* ---------- the A4 paper ---------- */
function inkFor(hex) { var m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return '#04211F'; var n = parseInt(m[1], 16), r = n >> 16 & 255, g = n >> 8 & 255, b = n & 255; var l = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; return l > 0.55 ? '#071A2B' : '#FFFFFF'; }
function initials(name) { var w = String(name || '').replace(/^(مؤسسة|شركة|مكتب|مصنع|محل|est\.?|co\.?)\s+/i, '').trim().split(/\s+/).filter(Boolean); if (!w.length) return 'D'; if (/[\u0600-\u06FF]/.test(w[0])) return w[0].replace(/^ال/, '').charAt(0); return (w[0].charAt(0) + (w[1] ? w[1].charAt(0) : '')).toUpperCase(); }
function paperHTML(full) {
  var q = state.q, T = A.totals, lang = DK.lang, M = function (n) { return DK.fmt(n, 2); };
  var vd = DK.num(q.validDays), until = vd > 0 ? QE.fmtDate(QE.addDays(q.date, vd), lang) : '—', per = QE.periodText(q.period, lang);
  var sInfo = [q.seller.city, q.seller.phone, q.seller.email].filter(function (x) { return x && String(x).trim(); }).map(function (x) { return '<bdi>' + esc(x) + '</bdi>'; }).join(' · ');
  var cInfo = [q.client.contact, q.client.phone].filter(function (x) { return x && String(x).trim(); }).map(function (x) { return '<bdi>' + esc(x) + '</bdi>'; }).join(' · ');
  var logo = q.logo ? '<img src="' + esc(q.logo) + '" alt="">' : esc(initials(q.seller.name));
  var rows = q.lines.map(function (l, i) { var L = T.lines[i]; return '<tr><td class="i">' + (i + 1) + '</td><td>' + esc(l.desc || '—') + '</td><td class="n">' + esc(DK.fmt(L.qty)) + '</td><td>' + esc(QE.unitLabel(l.unit, lang) || '—') + '</td><td class="n">' + M(L.price) + '</td><td class="n"><b>' + M(L.amount) + '</b></td></tr>'; }).join('') ||
    '<tr><td class="i">—</td><td colspan="5" style="color:#6A7D91">' + esc(t('pEmpty')) + '</td></tr>';
  var cur = lang === 'en' ? ' SAR' : ' ر.س';
  var tot = '<table class="p-tot"><tbody><tr><td>' + esc(t('pSub')) + '</td><td class="n">' + M(T.sub) + '</td></tr>' +
    (T.disc ? '<tr><td>' + esc(t('pDisc')) + (q.discount.type === 'pct' ? ' (' + esc(DK.fmt(DK.num(q.discount.value))) + '%)' : '') + '</td><td class="n">− ' + M(T.disc) + '</td></tr><tr><td>' + esc(t('pNet')) + '</td><td class="n">' + M(T.net) + '</td></tr>' : '') +
    (q.vat !== false ? '<tr><td>' + esc(t('pVat')) + '</td><td class="n">' + M(T.vat) + '</td></tr>' : '') +
    '<tr class="g"><td>' + esc(t(q.vat !== false ? 'pTot' : 'pTotNoVat')) + '</td><td class="n">' + M(T.total) + cur + '</td></tr></tbody></table>';
  var wordsMain = lang === 'en' ? (A.wordsEn || '') : (A.wordsAr || ''), wordsAlt = lang === 'en' ? (A.wordsAr || '') : (A.wordsEn || '');
  var pay = '<table class="p-pay"><tbody>' + T.pay.map(function (p) { return '<tr><td>' + esc(QE.stageLabel(p, lang) || '—') + '</td><td class="n">' + esc(DK.fmt(p.pct)) + '%</td><td class="n">' + M(p.amount) + '</td></tr>'; }).join('') + '</tbody></table>';
  var st = QE.START[(q.period && q.period.start) || 'adv'] || QE.START.adv;
  var exec = '<ul class="p-list">' + (per ? '<li>' + esc(t('pPeriod')) + ': ' + esc(per) + ' ' + esc(st[lang]) + '</li>' : '') + (vd > 0 ? '<li>' + esc(t('pValidFor', D[lang].validDaysTxt(vd), until)) + '</li>' : '') + '</ul>' + (q.notes ? '<div class="p-notes">' + esc(q.notes) + '</div>' : '');
  return '<div class="p-bar"></div>' +
    '<table class="p-head"><tbody><tr><td style="width:62%"><table><tbody><tr><td style="width:5.4em"><div class="p-logo">' + logo + '</div></td><td><div class="p-sname">' + esc(q.seller.name || '—') + '</div><div class="p-sinfo">' + sInfo + '</div></td></tr></tbody></table></td>' +
    '<td><div class="p-title">' + esc(t('pTitle')) + '</div><span class="p-alt">' + esc(t('pAlt')) + '</span></td></tr></tbody></table>' +
    '<table class="p-meta"><tbody><tr><td><span class="p-k">' + esc(t('pNo')) + '</span><span class="p-v"><bdi>' + esc(q.no || '—') + '</bdi></span></td><td><span class="p-k">' + esc(t('pDate')) + '</span><span class="p-v">' + esc(QE.fmtDate(q.date, lang)) + '</span></td><td><span class="p-k">' + esc(t('pValid')) + '</span><span class="p-v">' + esc(until) + '</span></td><td><span class="p-k">' + esc(t('pPeriod')) + '</span><span class="p-v">' + esc(per || '—') + '</span></td></tr></tbody></table>' +
    '<div class="p-to"><span class="p-k">' + esc(t('pTo')) + '</span><span class="p-v">' + esc(q.client.name || '—') + '</span>' + (cInfo ? '<span class="p-sinfo">' + cInfo + '</span>' : '') + '</div>' +
    '<p class="p-subj"><b>' + esc(t('pSubj')) + '</b> ' + esc(A.subject) + '</p>' +
    '<table class="p-tbl"><thead><tr><th class="i">' + esc(t('pI')) + '</th><th>' + esc(t('pDesc')) + '</th><th class="n">' + esc(t('pQty')) + '</th><th>' + esc(t('pUnit')) + '</th><th class="n">' + esc(t('pPrice')) + '</th><th class="n">' + esc(t('pAmt')) + '</th></tr></thead><tbody>' + rows + '</tbody></table>' +
    '<table class="p-sum"><tbody><tr><td style="width:56%"><div class="p-words"><span style="margin:0 0 .25em">' + esc(t('pWords')) + '</span><b>' + esc(wordsMain) + '</b><span dir="' + (lang === 'en' ? 'rtl' : 'ltr') + '">' + esc(wordsAlt) + '</span></div></td><td>' + tot + '</td></tr></tbody></table>' +
    '<table class="p-terms"><tbody><tr><td><div class="p-h">' + esc(t('pPay')) + '</div>' + pay + '</td><td><div class="p-h">' + esc(t('pExec')) + '</div>' + exec + '</td></tr></tbody></table>' +
    '<table class="p-sign"><tbody><tr><td colspan="3"><div class="p-h">' + esc(t('pSign')) + '</div></td></tr><tr><td>' + esc(t('pSignN')) + '<span></span></td><td>' + esc(t('pSignS')) + '<span></span></td><td>' + esc(t('pSignD')) + '<span></span></td></tr></tbody></table>' +
    '<div class="p-foot"><div><b>' + esc(t('pNotInv')) + '</b><span>' + esc(q.seller.name || '') + (full ? '' : ' · ' + esc(t('pBy'))) + '</span></div></div>';
}
function drawPaper() {
  var p = $('#paper'), ac = state.q.accent || DEFAULT_ACCENT;
  p.style.setProperty('--ac', ac); p.style.setProperty('--ac-ink', inkFor(ac));
  p.setAttribute('dir', DK.lang === 'ar' ? 'rtl' : 'ltr'); p.setAttribute('lang', DK.lang); p.setAttribute('data-wm', t('wm'));
  p.setAttribute('aria-label', t('pTitle') + ' ' + (state.q.no || ''));
  p.innerHTML = paperHTML(DK.entitled());
}

/* ---------- readiness, reading, cover ---------- */
function drawScore() {
  var T = A.totals, ring = $('#ring');
  ring.className = 'ring ' + A.tone;
  $('#ringFg').setAttribute('stroke-dashoffset', String(320.4 * (1 - A.score / 100)));
  $('#scoreN').innerHTML = A.score + '<small dir="ltr">/ 100</small>';
  $('#status').className = 'st ' + A.tone; $('#status').textContent = A.status;
  var issues = A.checks.filter(function (c) { return c.tone === 'bad' || c.tone === 'warn'; }).length;
  $('#statusSub').textContent = DK.lang === 'en' ? (issues ? issues + (issues === 1 ? ' thing' : ' things') + ' to look at before you send it.' : 'Nothing blocks sending this quote.') : (issues ? (issues === 1 ? 'ملاحظة واحدة' : issues === 2 ? 'ملاحظتان' : issues + ' ملاحظات') + ' تستحق النظر قبل الإرسال.' : 'لا شيء يمنع إرسال العرض.');
  $('#kTotal').textContent = DK.money(T.total, T.total % 1 ? 2 : 0); $('#kVat').textContent = state.q.vat !== false ? t('inclVat') : t('exVat');
  $('#kProfit').textContent = T.profit === null ? t('noCost') : DK.money(T.profit, 0);
  $('#kMargin').textContent = T.margin === null ? '—' : DK.pct(T.margin);
  var below = T.lines.filter(function (l) { return l.hasCost && l.amount > 0 && l.price < l.cost; }).length;
  $('#kMarginI').textContent = t('linesBelow', below); $('#kMarginI').className = below ? 'down' : '';
  var unsure = state.q.lines.filter(function (l) { return l.level && l.level !== 'high'; }).length;
  $('#kLines').textContent = state.q.lines.length; $('#kLinesI').textContent = t('linesUnsure', unsure);
  $('#words').innerHTML = esc(DK.lang === 'en' ? A.wordsEn || '' : A.wordsAr || '') + '<span dir="' + (DK.lang === 'en' ? 'rtl' : 'ltr') + '">' + esc(DK.lang === 'en' ? A.wordsAr || '' : A.wordsEn || '') + '</span>';
  var order = { bad: 0, warn: 1, info: 2, good: 3 };
  var cs = A.checks.filter(function (c) { return c.tone !== 'good'; }).sort(function (a, b) { return order[a.tone] - order[b.tone]; });
  var oks = A.checks.filter(function (c) { return c.tone === 'good'; });
  $('#oksH').textContent = oks.length ? t('oksH') : ''; $('#oks').innerHTML = oks.map(function (c) { return '<li>' + esc(c.label) + '</li>'; }).join('');
  $('#checks').innerHTML = cs.map(function (c, k) {
    var act = '';
    if (c.suggest || c.round || c.id === 'valid' && c.tone !== 'good') act = '<button type="button" class="sm" data-apply="' + A.checks.indexOf(c) + '">' + esc(t('apply')) + '</button>';
    else if (c.fix && c.tone !== 'good') act = '<button type="button" class="sm ghost" data-fix="' + A.checks.indexOf(c) + '">' + esc(t('fix')) + '</button>';
    return '<li class="' + c.tone + '"><span class="d" aria-hidden="true"></span><span>' + esc(c.label) + (c.detail && c.tone !== 'good' ? '<small>' + esc(c.detail) + '</small>' : '') + '</span>' + (act || '<span></span>') + '</li>';
  }).join('');
}
function focusFix(fix) {
  var el = null;
  if (fix.line !== undefined) { el = $('#lines .ln[data-i="' + fix.line + '"] [data-f="' + (fix.field || 'price') + '"]'); flashLine(fix.line); }
  else { var sel = { smart: '#smartText', clientName: '#cName', validDays: '#validDays', terms: '#terms button[aria-pressed=true]', periodN: '#periodN', discount: '#discVal' }[fix.field]; el = sel ? $(sel) : null; }
  if (el) { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); setTimeout(function () { el.focus({ preventScroll: true }); if (el.select) try { el.select(); } catch (e) { } }, 250); }
}
$('#checks').addEventListener('click', function (e) {
  var b = e.target.closest('button'); if (!b) return;
  var c = A.checks[+(b.getAttribute('data-apply') || b.getAttribute('data-fix'))]; if (!c) return;
  if (b.hasAttribute('data-fix')) return focusFix(c.fix || {});
  if (c.suggest && c.fix && c.fix.line !== undefined) { state.q.lines[c.fix.line].price = c.suggest; state.q.lines[c.fix.line].level = null; drawLines(); flashLine(c.fix.line); }
  else if (c.round) { if (state.q.discount.type === 'pct') state.q.discount.type = 'amt'; state.q.discount.value = QE.r2(A.totals.disc + c.round.cut); fillForm(); }
  else if (c.id === 'valid') { state.q.validDays = 14; fillForm(); }
  touched(); update();
});
function drawStageAmounts() {
  var T = A.totals;
  $$('#stages .stage').forEach(function (row, i) { var p = T.pay[i]; row.querySelector('[data-o=st]').textContent = p ? DK.money(p.amount, p.amount % 1 ? 2 : 0) : ''; });
  var s = $('#stsum'); s.textContent = t('stSum', DK.fmt(T.paySum)); s.className = 'stsum' + (Math.abs(T.paySum - 100) > 0.001 ? ' bad' : '');
  var vd = DK.num(state.q.validDays); $('#validUntil').value = vd > 0 ? QE.fmtDate(QE.addDays(state.q.date, vd), DK.lang) : '—';
}
function update() {
  A = QE.analyze(state.q, DK.lang);
  lineOutputs(); drawScore(); drawStageAmounts(); drawPaper();
  DK.analyst($('#ai'), { summary: A.summary, insights: A.insights });
  var cv = $('#cover'); cv.value = A.cover; cv.style.height = 'auto'; cv.style.height = (cv.scrollHeight + 4) + 'px';
  persist();
}
var timer; function schedule() { clearTimeout(timer); timer = setTimeout(update, 90); }
function touched() { state.sample = false; }
var saveTimer; function persist() { clearTimeout(saveTimer); saveTimer = setTimeout(function () { if (!state.sample) DK.save('draft', state); }, 400); }

/* ---------- full-version actions (locked in the trial) ---------- */
function fileName(ext) { return (state.q.no || 'quote').replace(/[^\w\-]+/g, '_') + '.' + ext; }
$('#pdf').addEventListener('click', function () { if (DK.gate('gPdf')) { document.title = state.q.no || document.title; window.print(); } });
$('#word').addEventListener('click', function () {
  if (!DK.gate('gWord')) return;
  var css = $('#paperCss').textContent + '.paper{font-size:10.5pt;padding:0}.p-bar{margin:0 0 1.4em}';
  var html = '<html lang="' + DK.lang + '" dir="' + (DK.lang === 'ar' ? 'rtl' : 'ltr') + '"><head><meta charset="utf-8"><title>' + esc(state.q.no) + '</title><style>' + css + '</style></head><body><div class="paper" dir="' + (DK.lang === 'ar' ? 'rtl' : 'ltr') + '" style="--ac:' + esc(state.q.accent) + '">' + paperHTML(true) + '</div></body></html>';
  DK.downloadBlob(fileName('doc'), new Blob(['\ufeff' + html], { type: 'application/msword' }));
});
function savedList() { return DK.load('quotes', []); }
function nextNo() { var y = new Date().getFullYear(), mx = 0; savedList().forEach(function (s) { var m = /-(\d+)$/.exec(s.no || ''); if (m) mx = Math.max(mx, +m[1]); }); return 'QT-' + y + '-' + String(mx + 1 || 1).padStart(4, '0'); }
$('#save').addEventListener('click', function () {
  if (!DK.gate('gSave')) return;
  var list = savedList().filter(function (s) { return s.no !== state.q.no; });
  list.unshift({ no: state.q.no, client: state.q.client.name, total: A.totals.total, at: new Date().toISOString(), q: clone(state.q) }); DK.save('quotes', list.slice(0, 300));
  var cl = DK.load('clients', []).filter(function (c) { return c.name !== state.q.client.name; }); if (state.q.client.name) cl.unshift(clone(state.q.client)); DK.save('clients', cl.slice(0, 500));
  DK.toast(t('saved')); drawHist();
});
$('#logo').addEventListener('click', function () { if (DK.gate('gLogo')) $('#logoFile').click(); });
$('#logoFile').addEventListener('change', function () { var f = this.files[0]; this.value = ''; if (!f) return; if (f.size > 600 * 1024) return DK.toast(t('logoBig')); var r = new FileReader(); r.onload = function () { state.q.logo = String(r.result); touched(); update(); }; r.readAsDataURL(f); });
$('#openHist').addEventListener('click', function () { if (DK.gate('gHist')) { drawHist(true); $('#hist').scrollIntoView({ block: 'nearest' }); } });
$('#clients').addEventListener('click', function () { if (DK.gate('gClients')) { drawHist(true); $('#cName').focus(); } });
function drawHist(open) {
  var full = DK.entitled(), list = full ? savedList() : [];
  $('#histSub').textContent = full ? t('histFull', list.length, nextNo()) : t('histTrial');
  $('#hist').innerHTML = full && open !== false ? list.slice(0, 12).map(function (s, i) { return '<li><span><bdi>' + esc(s.no) + '</bdi> · ' + esc(s.client || '—') + ' · ' + esc(DK.money(s.total, 0)) + '</span><button type="button" class="sm" data-open="' + i + '">' + esc(t('open')) + '</button></li>'; }).join('') : '';
  $('#clientList').innerHTML = full ? DK.load('clients', []).map(function (c) { return '<option value="' + esc(c.name) + '">'; }).join('') : '';
  document.body.classList.toggle('full', full);
}
$('#hist').addEventListener('click', function (e) { var b = e.target.closest('[data-open]'); if (!b) return; var s = savedList()[+b.getAttribute('data-open')]; if (s) { state.q = clone(s.q); touched(); fillForm(); drawLines(); update(); } });
$('#newQuote').addEventListener('click', function () {
  var keep = clone(state.q.seller), logo = state.q.logo;
  state = { sample: false, text: '', q: { no: DK.entitled() ? nextNo() : 'QT-' + new Date().getFullYear() + '-0001', date: todayISO(), validDays: 14, subject: '', seller: keep, client: { name: '', contact: '', phone: '' }, terms: { preset: '5050', custom: [] }, period: { n: 0, unit: 'wday', start: 'adv' }, discount: { type: 'amt', value: 0 }, vat: true, accent: state.q.accent || DEFAULT_ACCENT, notes: '', logo: logo, lines: [] } };
  ta.value = ''; drawParsed(); fillForm(); drawLines(); update(); ta.focus();
});
$('#resetSample').addEventListener('click', function () { state = sampleState(DK.lang); try { localStorage.removeItem('dk-quote-builder-draft'); } catch (e) { } boot(); });
$('#zoomBtn').addEventListener('click', function () { var on = $('#paperWrap').classList.toggle('zoom'); this.setAttribute('aria-pressed', String(on)); this.textContent = t(on ? 'unzoom' : 'zoom'); });
$('#copyCover').addEventListener('click', function () { DK.copy($('#cover').value); });

/* ---------- boot + language ---------- */
function boot() {
  ta.value = state.text || ''; $('#zoomBtn').textContent = t($('#paperWrap').classList.contains('zoom') ? 'unzoom' : 'zoom');
  $$('[data-ex]').forEach(function (b) { b.textContent = SAMPLE[DK.lang].ex[+b.getAttribute('data-ex')]; });
  drawParsed(); fillForm(); drawLines(); drawHist(); update();
}
document.addEventListener('dk:lang', function () { if (state.sample) state = sampleState(DK.lang); boot(); });
boot();
})();
