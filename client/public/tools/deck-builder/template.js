/* DASHIO Deck Builder: the template reader (DT).
 * The buyer's own deck comes from DASHIO's template only (templates/dashio-deck-template-{ar,en}.xlsx, built by tests/make-template.py).
 * The file is read by position, nothing is guessed: a cell that fails its check is reported with its sheet and cell and never reaches the deck.
 * Any other file is refused, and only sheets whose header row is exactly the template's are offered for copying into the template.
 * The output is the workbook shape the analysis already reads (the sample's sheet names, headers and units: money in SAR million, change orders and the
 * daily penalty in SAR thousand), so a template that passes gives the same deck as the sample.
 * Rows must keep their Excel positions: read the file with blank rows kept (row index = Excel row - 1). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DeckTemplate = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var VERSION = 1, MARK = 'dashio-deck-template';
  var SHEETS = {
    project: { ar: 'بيانات المشروع', en: 'Project data' }, disc: { ar: 'الأعمال', en: 'Disciplines', rows: 20 }, curve: { ar: 'منحنى التقدم', en: 'S-curve', rows: 72 },
    evm: { ar: 'القيمة المكتسبة', en: 'Earned value', rows: 72 }, cash: { ar: 'التدفق النقدي', en: 'Cash flow', rows: 36 }, miles: { ar: 'المراحل', en: 'Milestones', rows: 30 },
    risks: { ar: 'المخاطر', en: 'Risks', rows: 30 }, cos: { ar: 'أوامر التغيير', en: 'Change orders', rows: 50 }, options: { ar: 'خيارات المعالجة', en: 'Recovery options', rows: 5 },
    msg: { ar: 'رسالة العرض', en: 'Deck message', rows: 20 }
  };
  var MSG_T = { ar: ['الجهة المقدَّم إليها', 'القرار المطلوب', 'طلب', 'سبب التأخر', 'خطوة تالية'], en: ['Presented to', 'Decision needed', 'Request', 'Cause of delay', 'Next step'] };
  var UNITS = { ar: ['ريال', 'ألف ريال', 'مليون ريال'], en: ['SAR', 'SAR thousand', 'SAR million'] }, TO_M = [1e-6, 1e-3, 1];
  // an amount as the buyer typed it, in the unit they chose: «3.2 مليون ريال», «SAR 3.2 million», «SAR 850,000»
  function moneyText(v, lang, unit) {
    var n = v.toLocaleString('en-US', { maximumFractionDigits: 3 });
    if (lang === 'ar') return n + (unit === null || unit === undefined ? '' : ' ' + UNITS.ar[unit]);
    return unit === null || unit === undefined ? n : 'SAR ' + n + ['', ' thousand', ' million'][unit];
  }
  // the grey example row (row 2) of each list sheet, as DASHIO ships it: a row 2 that differs from it was typed by the buyer and is read
  var EXAMPLE = {"ar": {"disc": ["الهيكل الخرساني", 30, 97.5, 93.4], "curve": [46327, 73.3, 64.6, null], "evm": [46327, 141.2, 124.4, 130.3], "cash": [46327, 8.3, 8.7], "miles": ["صب سقف الطابق 12", 46142, 46166, "مكتمل"], "risks": ["تأخر اعتماد العينات", 4, 5, "مدير المشروع", "اجتماع أسبوعي"], "cos": ["CO-07", "مظلات المواقف", 1.45, "معتمد"], "options": ["الاستمرار كما الآن", 0, 46721, "الوتيرة الحالية"], "msg": ["سبب التأخر", "تأخر اعتماد العينات", "مدير المشروع", null, "الهيكل الخرساني", "صب سقف الطابق 12", "اجتماع أسبوعي"]}, "en": {"disc": ["Concrete structure", 30, 97.5, 93.4], "curve": [46327, 73.3, 64.6, null], "evm": [46327, 141.2, 124.4, 130.3], "cash": [46327, 8.3, 8.7], "miles": ["Floor 12 slab cast", 46142, 46166, "Done"], "risks": ["Samples approved late", 4, 5, "Project manager", "Weekly meeting"], "cos": ["CO-07", "Car park shades", 1.45, "Approved"], "options": ["Carry on as now", 0, 46721, "Current pace"], "msg": ["Cause of delay", "Samples approved late", "Project manager", null, "Concrete structure", "Floor 12 slab cast", "Weekly meeting"]}};
  var MILE_ST = { ar: ['مكتمل', 'قيد التنفيذ', 'لم يبدأ'], en: ['Done', 'In progress', 'Not started'] }, CO_ST = { ar: ['معتمد', 'قيد المراجعة'], en: ['Approved', 'Under review'] };
  var PROJECT = [['unit', 'unit', 1], ['name', 'text', 1], ['owner', 'text', 0], ['location', 'text', 0], ['contract', 'money', 1], ['bac', 'money', 1], ['start', 'date', 1],
    ['contractEnd', 'date', 1], ['dataDate', 'date', 1], ['penalty', 'money', 0], ['overhead', 'money', 0], ['retention', 'pct', 0], ['manhours', 'count', 0], ['lti', 'count', 0],
    ['floors', 'count', 0], ['floorNow', 'count', 0]];
  var COLS = {
    disc: [['text', 1], ['pct', 1], ['pct', 1], ['pct', 1]], curve: [['month', 1], ['pct', 1], ['pct', 0], ['pct', 0]], evm: [['month', 1], ['money', 1], ['money', 1], ['money', 1]],
    cash: [['month', 1], ['money', 1], ['money', 1]], miles: [['text', 1], ['date', 1], ['date', 1], ['mstatus', 1]], risks: [['text', 1], ['score', 1], ['score', 1], ['text', 0], ['text', 0]],
    cos: [['text', 1], ['text', 1], ['money', 1], ['costatus', 1]], options: [['text', 1], ['money', 1], ['date', 1], ['text', 0]],
    msg: [['mtype', 1], ['text', 1], ['text', 0], ['date', 0], ['text', 0], ['text', 0], ['text', 0]]
  };
  // the template's own header rows, for telling a copied sheet apart from a look-alike
  var HEADS = {
    ar: { disc: ['الأعمال', 'الوزن %', 'المخطط %', 'الفعلي %'], curve: ['الشهر', 'المخطط التراكمي %', 'الفعلي التراكمي %', 'المتوقع دون إجراء %'], evm: ['الشهر', 'القيمة المخططة PV', 'القيمة المكتسبة EV', 'التكلفة الفعلية AC'],
      cash: ['الشهر', 'المستخلص المعتمد', 'المحصّل'], miles: ['المرحلة', 'التاريخ التعاقدي', 'الفعلي أو المتوقع', 'الحالة'], risks: ['الخطر', 'الاحتمال (1-5)', 'الأثر (1-5)', 'المسؤول', 'المعالجة'],
      cos: ['رقم الأمر', 'الوصف', 'القيمة', 'الحالة'], options: ['الخيار', 'التكلفة الإضافية', 'التسليم المتوقع', 'الوصف'], msg: ['النوع', 'النص', 'المسؤول', 'الموعد', 'الأعمال المتأثرة (للسبب)', 'المرحلة المتأثرة (للسبب)', 'المعالجة (للسبب)'] },
    en: { disc: ['Discipline', 'Weight %', 'Planned %', 'Actual %'], curve: ['Month', 'Planned cumulative %', 'Actual cumulative %', 'Forecast, no action %'], evm: ['Month', 'Planned value PV', 'Earned value EV', 'Actual cost AC'],
      cash: ['Month', 'Certified', 'Received'], miles: ['Milestone', 'Contract date', 'Actual or forecast', 'Status'], risks: ['Risk', 'Probability (1-5)', 'Impact (1-5)', 'Owner', 'Response'],
      cos: ['Order no.', 'Description', 'Value', 'Status'], options: ['Option', 'Extra cost', 'Forecast handover', 'Description'], msg: ['Kind', 'Text', 'Owner', 'Due', 'Discipline affected (for a cause)', 'Milestone affected (for a cause)', 'Treatment (for a cause)'] }
  };
  // the analysis reads these names and headers (the sample's), with money in SAR million
  var OUT = {
    ar: { project: ['البند', 'القيمة'], disc: ['الأعمال', 'الوزن %', 'المخطط %', 'الفعلي %'], curve: ['الشهر', 'المخطط التراكمي %', 'الفعلي التراكمي %', 'المتوقع دون إجراء %'],
      evm: ['الشهر', 'القيمة المخططة PV', 'القيمة المكتسبة EV', 'التكلفة الفعلية AC'], cash: ['الشهر', 'المستخلص المعتمد', 'المحصّل', 'التكلفة الفعلية'],
      miles: ['المرحلة', 'التاريخ التعاقدي', 'الفعلي أو المتوقع', 'الحالة'], risks: ['الخطر', 'الاحتمال (1-5)', 'الأثر (1-5)', 'المسؤول', 'المعالجة'],
      cos: ['رقم الأمر', 'الوصف', 'القيمة (ألف ر.س)', 'الحالة'], options: ['الخيار', 'التكلفة الإضافية (مليون ر.س)', 'التسليم المتوقع', 'الوصف'],
      labels: { name: 'اسم المشروع', owner: 'المالك', location: 'الموقع', contract: 'قيمة العقد (مليون ر.س)', bac: 'ميزانية التكلفة (مليون ر.س)', start: 'تاريخ البدء', contractEnd: 'تاريخ التسليم التعاقدي',
        dataDate: 'تاريخ البيانات', penalty: 'غرامة التأخير (ألف ر.س في اليوم)', overhead: 'المصاريف غير المباشرة (مليون ر.س في الشهر)', retention: 'المحتجزات من المستخلصات %',
        manhours: 'ساعات العمل الآمنة', lti: 'الحوادث المضيعة للوقت', floors: 'عدد الطوابق', floorNow: 'الطابق الحالي للهيكل' }, done: 'مكتمل', open: 'متأخر' },
    en: { project: ['Item', 'Value'], disc: ['Disciplines', 'Weight %', 'Planned %', 'Actual %'], curve: ['Month', 'Planned cumulative %', 'Actual cumulative %', 'Forecast, no action %'],
      evm: ['Month', 'Planned value PV', 'Earned value EV', 'Actual cost AC'], cash: ['Month', 'Certified', 'Received', 'Actual cost'],
      miles: ['Milestone', 'Contract date', 'Actual or forecast', 'Status'], risks: ['Risk', 'Probability (1-5)', 'Impact (1-5)', 'Owner', 'Response'],
      cos: ['Order no.', 'Description', 'Value (SAR k)', 'Status'], options: ['Option', 'Extra cost (SAR m)', 'Forecast handover', 'Description'],
      labels: { name: 'Project name', owner: 'Owner', location: 'Location', contract: 'Contract value (SAR m)', bac: 'Cost budget BAC (SAR m)', start: 'Start date', contractEnd: 'Contract completion',
        dataDate: 'Data date', penalty: 'Delay penalty (SAR k per day)', overhead: 'Site overheads (SAR m per month)', retention: 'Retention %', manhours: 'Safe man-hours',
        lti: 'Lost-time injuries', floors: 'Floors', floorNow: 'Current floor' }, done: 'Done', open: 'Late' }
  };
  var FIELD_NAME = {
    ar: { unit: 'وحدة المبالغ', name: 'اسم المشروع', owner: 'المالك', location: 'الموقع', contract: 'قيمة العقد', bac: 'ميزانية التكلفة', start: 'تاريخ البدء', contractEnd: 'تاريخ التسليم التعاقدي',
      dataDate: 'تاريخ البيانات', penalty: 'غرامة التأخير في اليوم', overhead: 'المصاريف غير المباشرة في الشهر', retention: 'المحتجزات', manhours: 'ساعات العمل الآمنة', lti: 'الحوادث المضيعة للوقت', floors: 'عدد الطوابق', floorNow: 'الطابق الحالي' },
    en: { unit: 'Money unit', name: 'Project name', owner: 'Owner', location: 'Location', contract: 'Contract value', bac: 'Cost budget', start: 'Start date', contractEnd: 'Contract completion',
      dataDate: 'Data date', penalty: 'Delay penalty per day', overhead: 'Site overheads per month', retention: 'Retention', manhours: 'Safe man-hours', lti: 'Lost-time injuries', floors: 'Floors', floorNow: 'Current floor' }
  };
  var COLN = 'ABCDEFGHIJ';
  function A1(r, c) { return COLN[c] + (r + 1); }
  function sheetsOf(book) { return Array.isArray(book) ? book : (book && book.sheets) || []; }
  function str(v) { return v === null || v === undefined ? '' : String(v).replace(/\s+/g, ' ').trim(); }
  function empty(v) { return str(v) === ''; }
  /** The hidden mark sheet: {version, lang, sample} or null. */
  function mark(book) {
    var s = sheetsOf(book).find(function (x) { return x && x.name === '_dashio'; });
    if (!s || !s.rows || !s.rows[0] || str(s.rows[0][0]) !== MARK) return null;
    var kv = {}; s.rows.forEach(function (r) { if (r && r[0]) kv[str(r[0])] = r[1]; });
    var lang = str(kv.lang) === 'en' ? 'en' : 'ar';
    return { version: +s.rows[0][1] || 0, lang: lang, sample: !!kv.sample };
  }
  function isTemplate(book) { return !!mark(book); }
  // Excel serial (1900 system) or an ISO date written as text; anything else is not a date
  function dateOf(v) {
    if (typeof v === 'number' && isFinite(v) && v > 20000 && v < 80000) { var d = new Date(Math.round((v - 25569) * 864e5)); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); }
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str(v)); if (m) { var x = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])); if (x.getUTCMonth() === +m[2] - 1) return x; }
    if (v instanceof Date && !isNaN(v)) return new Date(Date.UTC(v.getUTCFullYear(), v.getUTCMonth(), v.getUTCDate()));
    return null;
  }
  function iso(d) { return d.toISOString().slice(0, 10); }
  // a number as typed: a JS number, or plain digits written as text (Latin or Arabic-Indic, with a decimal point); nothing is scaled or reinterpreted
  function numOf(v) {
    if (typeof v === 'number') return isFinite(v) ? v : null;
    var t = str(v).replace(/[٠-٩]/g, function (c) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(c); }).replace(/٫/g, '.').replace(/,/g, '');
    return /^-?\d+(\.\d+)?$/.test(t) ? +t : null;
  }
  var ADV = /(دفعة مقدمة|الدفعة المقدمة|الدفعات المقدمة|الدفعة المقدّمة|دفعة مقدّمة|السلفة|advance payment|advance recovery|advance recovered|\badvance\b|down ?payment|mobili[sz]ation)/i;
  var MSG = {
    need: ['مطلوب ولم يُكتب', 'is required and empty'], num: ['يجب أن يكون رقماً', 'must be a number'], date: ['يجب أن يكون تاريخاً', 'must be a date'],
    p100: ['يجب أن يكون من 0 إلى 100', 'must be from 0 to 100'], score: ['يجب أن يكون عدداً صحيحاً من 1 إلى 5', 'must be a whole number from 1 to 5'],
    neg: ['لا يكون سالباً', 'cannot be negative'], whole: ['يجب أن يكون عدداً صحيحاً', 'must be a whole number'], list: ['يجب أن يكون من القائمة', 'must be picked from the list'],
    unit: ['اختر الوحدة من القائمة', 'pick the unit from the list'], row: ['الصف ناقص', 'the row is incomplete'], order: ['الأشهر يجب أن تكون بالترتيب بلا تكرار', 'months must be in order with no repeats'],
    cum: ['التراكمي لا يمكن أن ينقص عن الشهر السابق', 'a cumulative figure cannot fall below the month before'], head: ['عمود أُدرج أو نُقل: أعد الأعمدة إلى ترتيبها في القالب، والعمود الإضافي يُكتب بعد آخر عمود', 'a column was inserted or moved: put the columns back in the template order, and write an extra column after the last one'], sheet: ['ورقة مفقودة من القالب', 'a template sheet is missing'],
    disc0: ['ورقة الأعمال فارغة، وهي مطلوبة', 'the Disciplines sheet is empty, and it is required'], oneDec: ['اكتب قراراً مطلوباً واحداً فقط', 'write only one decision needed'], noDisc: ['الأعمال المتأثرة ليست في ورقة الأعمال بهذا الاسم', 'the discipline affected is not on the Disciplines sheet by that name'], noMile: ['المرحلة المتأثرة ليست في ورقة المراحل بهذا الاسم', 'the milestone affected is not on the Milestones sheet by that name'], version: ['نسخة القالب قديمة: نزّل القالب الجديد', 'this template version is old: download the new one']
  };
  /** Reads a template workbook. Returns {ok, lang, unit, errors:[{sheet, cell, r, c, ar, en}], book (analysis shape, or null), figures:[...]}. */
  /** What a careful reviewer would raise before the deck is shown, from the file alone, each with its sheet and cells (v2, 2026-12-26). Facts only; the
   *  slide's words are written by control.js. A point is listed only when the file itself shows it.
   *  future: a month of actuals after the data date. today: the data date after today. cashSpan: the cash sheet starts months after the project.
   *  empty: an optional sheet with no row, so its slides are left out. stale: the data date 3 months or more before today. claim: a month's certificate
   *  out of line with that month's work done. pastSteps: a next step
   *  whose date has passed by the day the deck is made. */
  function attention(L, P, lang, today) {
    var out = [], mon = function (d) { return d.getUTCFullYear() * 12 + d.getUTCMonth(); };
    var dd = P.dataDate && P.dataDate.v instanceof Date ? P.dataDate.v : null, st = P.start && P.start.v instanceof Date ? P.start.v : null;
    var range = function (n, rows, c) { rows = rows.slice().sort(function (a, b) { return a - b; }); return { sheet: n, cells: rows.length === 1 ? A1(rows[0], c) : A1(rows[0], c) + ':' + A1(rows[rows.length - 1], c) }; };
    if (dd) {
      // actuals after the data date: the S-curve's actual column, the earned-value months, the cash months, a milestone said done after it
      [['curve', function (x) { return x.v[2] !== null && x.v[2] !== undefined; }, 2], ['evm', function () { return true; }, 0], ['cash', function () { return true; }, 0]].forEach(function (t) {
        var rows = (L[t[0]] || []).filter(function (x) { return !x.bad && x.v[0] instanceof Date && mon(x.v[0]) > mon(dd) && t[1](x); });
        if (rows.length) out.push(Object.assign({ kind: 'future', key: t[0], n: rows.length, first: rows[0].v[0], dataDate: dd, dataCell: SHEETS.project[lang] + ' · ' + A1(P.dataDate.r, 1) }, range(SHEETS[t[0]][lang], rows.map(function (x) { return x.r; }), t[2])));
      });
      var md = (L.miles || []).filter(function (x) { return !x.bad && x.v[3] === MILE_ST[lang][0] && x.v[2] instanceof Date && x.v[2] > dd; });
      if (md.length) out.push(Object.assign({ kind: 'future', key: 'miles', n: md.length, first: md[0].v[2], dataDate: dd, dataCell: SHEETS.project[lang] + ' · ' + A1(P.dataDate.r, 1) }, range(SHEETS.miles[lang], md.map(function (x) { return x.r; }), 2)));
      if (today instanceof Date && mon(dd) > mon(today)) out.push({ kind: 'today', sheet: SHEETS.project[lang], cells: A1(P.dataDate.r, 1), dataDate: dd, today: today });
      // a data date months before the day the deck is made: the figures may be out of date
      if (today instanceof Date && mon(today) - mon(dd) >= 3) out.push({ kind: 'stale', sheet: SHEETS.project[lang], cells: A1(P.dataDate.r, 1), dataDate: dd, today: today, months: mon(today) - mon(dd) });
      // next steps whose date has passed by the day the deck is made (or by the data date, with no day given): done or not, the file does not say
      var by0 = today instanceof Date ? today : dd, past = (L.msg || []).filter(function (x) { return !x.bad && x.v[0] === 4 && x.v[3] instanceof Date && x.v[3] < by0; });
      if (past.length) out.push(Object.assign({ kind: 'pastSteps', n: past.length, first: past[0].v[1], by: by0, byToday: by0 !== dd }, range(SHEETS.msg[lang], past.map(function (x) { return x.r; }), 3)));
    }
    // the cash sheet covers only part of the project so far
    var cash = (L.cash || []).filter(function (x) { return !x.bad && x.v[0] instanceof Date; });
    if (cash.length && st && dd && mon(cash[0].v[0]) > mon(st) + 1) {
      out.push(Object.assign({ kind: 'cashSpan', from: cash[0].v[0], to: cash[cash.length - 1].v[0], n: cash.length, start: st, startCell: SHEETS.project[lang] + ' · ' + A1(P.start.r, 1), before: mon(cash[0].v[0]) - mon(st), sinceStart: mon(dd) - mon(st) + 1 }, range(SHEETS.cash[lang], [cash[0].r, cash[cash.length - 1].r], 0)));
    }
    // a month's certificate out of line with the work done that month: the earned value's rise, priced at the contract (EV × contract ÷ budget), against
    // the certificate; a month whose share stands 5 points or more from the file's usual share is raised (a drop, a jump, a release, a slip in a cell)
    if (cash.length >= 3 && P.contract && P.bac && P.bac.v > 0 && (L.evm || []).length >= 2) {
      var evBy = {}; L.evm.forEach(function (x) { if (!x.bad && x.v[0] instanceof Date && typeof x.v[2] === 'number') evBy[mon(x.v[0])] = x; });
      var share = cash.map(function (x) { var e = evBy[mon(x.v[0])], p = evBy[mon(x.v[0]) - 1]; if (!e || !p || typeof x.v[1] !== 'number') return null; var work = (e.v[2] - p.v[2]) * P.contract.v / P.bac.v; return work > 0 ? { x: x, e: e, work: work, s: x.v[1] / work } : null; }).filter(Boolean);
      if (share.length >= 3) {
        var ss = share.map(function (z) { return z.s; }).sort(function (a, b) { return a - b; }), med = ss.length % 2 ? ss[(ss.length - 1) / 2] : (ss[ss.length / 2 - 1] + ss[ss.length / 2]) / 2;
        // only where the file has a line to be out of: at least 3 other months within 2 points of the usual share
        var steady = share.filter(function (z) { return Math.abs(z.s - med) <= 0.02; }).length;
        if (steady >= 3) share.filter(function (z) { return Math.abs(z.s - med) >= 0.05; }).sort(function (a, b) { return Math.abs(b.s - med) - Math.abs(a.s - med); }).slice(0, 2).forEach(function (z) {
          out.push({ kind: 'claim', month: z.x.v[0], share: z.s, usual: med, sheet: SHEETS.cash[lang], cells: A1(z.x.r, 1), evCells: SHEETS.evm[lang] + ' · ' + A1(z.e.r, 2) });
        });
      }
    }
    // the last month's certificate under half the usual month (the median of the months before it), when its share of the work is not already raised
    var cv = cash.filter(function (x) { return typeof x.v[1] === 'number'; });
    if (cv.length >= 4 && !out.some(function (z) { return z.kind === 'claim' && mon(z.month) === mon(cv[cv.length - 1].v[0]); })) {
      var prev = cv.slice(0, -1).map(function (x) { return x.v[1]; }).sort(function (a, b) { return a - b; }), pm = prev.length % 2 ? prev[(prev.length - 1) / 2] : (prev[prev.length / 2 - 1] + prev[prev.length / 2]) / 2, last = cv[cv.length - 1];
      var kM = P.unit && TO_M[P.unit.v] ? TO_M[P.unit.v] : 1; // the analysis shape counts money in SAR million
      if (pm > 0 && last.v[1] < pm / 2) out.push({ kind: 'drop', month: last.v[0], value: last.v[1] * kM, usual: pm * kM, prevMonth: cv[cv.length - 2].v[0], prevValue: cv[cv.length - 2].v[1] * kM, partial: dd ? mon(last.v[0]) === mon(dd) : false, sheet: SHEETS.cash[lang], cells: A1(last.r, 1) });
    }
    // the deck's message asks to recover a delay (causes of delay, a request) while the file's own handover date is on or before the contract's:
    // control.js raises it once the forecast is known
    var causes = (L.msg || []).filter(function (x) { return !x.bad && (x.v[0] === 3 || x.v[0] === 2); });
    out.recoveryAsk = causes.length ? { causes: causes.filter(function (x) { return x.v[0] === 3; }).length, requests: causes.filter(function (x) { return x.v[0] === 2; }).length, sheet: SHEETS.msg[lang], rows: causes.map(function (x) { return x.r; }) } : null;
    // optional sheets with no row: their slides are left out
    var none = ['curve', 'evm', 'cash', 'miles', 'risks', 'cos', 'options', 'msg'].filter(function (k) { return L[k] && L[k].length === 0; });
    if (none.length) out.push({ kind: 'empty', sheets: none.map(function (k) { return SHEETS[k][lang]; }), keys: none, sheet: none.map(function (k) { return SHEETS[k][lang]; }).join(lang === 'ar' ? '، ' : ', '), cells: 'A3' });
    // the recovery options by their Excel row, for the decision point control.js writes once the option asked for is known
    out.optionRows = (L.options || []).filter(function (x) { return !x.bad; }).map(function (x) { return x.r; });
    out.optionSheet = SHEETS.options[lang];
    var dec = (L.msg || []).filter(function (x) { return !x.bad && x.v[0] === 1; })[0]; // 1: the decision asked for (MSG_T)
    out.decisionCell = dec ? { sheet: SHEETS.msg[lang], cells: A1(dec.r, 1) } : null;
    return out;
  }
  function read(book, o) {
    o = o || {}; var pctAs = o.pctAs || {};
    var mk = mark(book); if (!mk) return { ok: false, notTemplate: true, errors: [] };
    var lang = mk.lang, all = sheetsOf(book), errors = [];
    function err(key, sheetName, r, c, what) {
      var m = MSG[key]; errors.push({ sheet: sheetName, cell: r === null ? '' : A1(r, c), r: r, c: c, key: key, ar: (what ? what.ar + ': ' : '') + m[0], en: (what ? what.en + ' ' : '') + m[1] });
    }
    if (mk.version !== VERSION) err('version', '', null, 0);
    function sheet(k) { var n = SHEETS[k][lang]; var s = all.find(function (x) { return x && x.name === n; }); if (!s) err('sheet', n, null, 0, { ar: n, en: n }); return s; }
    // one cell by kind; returns the value as it will be used (money not yet scaled), or undefined when it failed (the error is recorded)
    function cell(kind, v, sheetName, r, c, req, what) {
      if (empty(v)) { if (req) err('need', sheetName, r, c, what); return null; }
      var n;
      switch (kind) {
        case 'text': return str(v);
        case 'unit': var u = UNITS[lang].indexOf(str(v)); if (u < 0) { err('unit', sheetName, r, c, what); return undefined; } return u;
        case 'mstatus': if (MILE_ST[lang].indexOf(str(v)) < 0) { err('list', sheetName, r, c, what); return undefined; } return str(v);
        case 'costatus': if (CO_ST[lang].indexOf(str(v)) < 0) { err('list', sheetName, r, c, what); return undefined; } return str(v);
        case 'mtype': if (MSG_T[lang].indexOf(str(v)) < 0) { err('list', sheetName, r, c, what); return undefined; } return MSG_T[lang].indexOf(str(v));
        case 'date': case 'month': var d = dateOf(v); if (!d) { err('date', sheetName, r, c, what); return undefined; } return kind === 'month' ? new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)) : d;
        default:
          // a number typed as text with a comma that is not a thousands group («1520,5») can be read two ways: ask, never guess
          var t0 = typeof v === 'string' ? str(v).replace(/[٠-٩]/g, function (ch) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(ch); }).replace(/٬/g, ',') : '';
          // the Arabic decimal sign «٫» is a decimal point and never a thousands mark, so only a Latin comma is in doubt
          if (t0 && /^-?\d+,\d+$/.test(t0) && !/^-?\d{1,3}(,\d{3})+$/.test(t0)) {
            var ra = t0.replace(/,/, '.'), rb = t0.replace(/,/, '');
            errors.push({ sheet: sheetName, cell: A1(r, c), r: r, c: c, key: 'ambig', ar: (what ? what.ar + ': ' : '') + '«' + str(v) + '» يمكن أن يُقرأ ' + ra + ' أو ' + rb + '، فاكتب الرقم الصحيح', en: (what ? what.en + ' ' : '') + '“' + str(v) + '” could be read as ' + ra + ' or ' + rb + ': type the right number' });
            return undefined;
          }
          if (kind === 'pct' && typeof v === 'string' && /%\s*$/.test(str(v))) v = str(v).replace(/%\s*$/, '');
          n = numOf(v); if (n === null) { err('num', sheetName, r, c, what); return undefined; }
          if (kind === 'pct' && (n < 0 || n > 100)) { err('p100', sheetName, r, c, what); return undefined; }
          if (kind === 'score' && (n < 1 || n > 5 || n !== Math.round(n))) { err('score', sheetName, r, c, what); return undefined; }
          if (kind === 'count' && (n < 0 || n !== Math.round(n))) { err('whole', sheetName, r, c, what); return undefined; }
          if (kind === 'money' && n < 0) { err('neg', sheetName, r, c, what); return undefined; }
          return n;
      }
    }
    // a percent column whose every value is 1 or below («0.654») may be a percent Excel stored as a fraction (65.4% kept as 0.654) whose
    // format did not come through, or truly under 1%: never guessed. The buyer is asked once for the column, and the answer (pctAs) is
    // kept for the deck and for last month's file. Values typed with «%» say so themselves and are not asked about.
    function pctCheck(key, vals, sheetName, rows, c, what) {
      var nums = vals.map(function (v) { return typeof v === 'number' ? v : null; }), mx = Math.max.apply(null, nums.filter(function (x) { return x !== null; }).concat([0]));
      var explicit = vals.some(function (v) { return typeof v === 'string' && /%\s*$/.test(str(v)); });
      if (explicit || !(mx > 0 && mx <= 1) || nums.filter(function (x) { return x !== null; }).length === 0) return vals;
      if (pctAs[key] === 'pct') return vals.map(function (v) { return typeof v === 'number' ? Math.round(v * 100 * 1e9) / 1e9 : v; });
      if (pctAs[key] === 'frac') return vals;
      // the example shown is a value under 1 when there is one (0.654 says more than 1)
      var pos = nums.filter(function (x) { return x !== null && x > 0; }).sort(function (a, b) { return b - a; }), ex = pos.filter(function (x) { return x < 1; })[0] || pos[0], fx = function (x) { return x.toLocaleString('en-US', { maximumFractionDigits: 4 }); };
      var a100 = fx(Math.round(ex * 100 * 1e6) / 1e6) + '%', a1 = fx(ex) + '%', head = what ? what : { ar: '', en: '' };
      errors.push({ sheet: sheetName, cell: A1(rows[0], c) + (rows.length > 1 ? ':' + A1(rows[rows.length - 1], c) : ''), r: null, c: c, key: 'pct:' + key, pctq: true,
        choices: [{ v: 'pct', label: a100 }, { v: 'frac', label: a1 }],
        ar: (head.ar ? head.ar + ': ' : '') + (rows.length > 1 ? 'كل القيم 1 أو أقل' : 'القيمة 1 أو أقل') + '، مثل ' + fx(ex) + '. هل ' + fx(ex) + ' تعني ' + a100 + ' أم ' + a1 + '؟',
        en: (head.en ? head.en + ': ' : '') + (rows.length > 1 ? 'every value is 1 or below' : 'the value is 1 or below') + ', such as ' + fx(ex) + '. Does ' + fx(ex) + ' mean ' + a100 + ' or ' + a1 + '?' });
      return vals;
    }
    // project data: column B, rows 2.. (index 1..)
    var P = {}, ps = sheet('project'), pn = SHEETS.project[lang];
    if (ps) PROJECT.forEach(function (f, i) {
      var r = i + 1, v = ps.rows[r] ? ps.rows[r][1] : null, nm = { ar: '«' + FIELD_NAME.ar[f[0]] + '»', en: '“' + FIELD_NAME.en[f[0]] + '”' };
      if (f[1] === 'pct') v = pctCheck('project:' + f[0], [v], pn, [r], 1, nm)[0];
      var x = cell(f[1], v, pn, r, 1, !!f[2], nm); if (x !== undefined && x !== null) P[f[0]] = { v: x, r: r, c: 1 };
    });
    var unit = P.unit ? P.unit.v : null, k = unit === null ? null : TO_M[unit];
    // list sheets: header row 1, example row 2 (never read), data from row 3 (index 2)
    var L = {}, res0 = { exampleRows: [] }, advCol = null, advNamed = false, basisLines = [];
    // an advance payment named on the project sheet below its fields
    if (ps) for (var pr = PROJECT.length + 1; pr < ps.rows.length; pr++) { var prw = ps.rows[pr] || []; if (ADV.test(String(prw[0] || '')) && prw[1] !== null && prw[1] !== undefined && String(prw[1]).trim() !== '') advNamed = true;
      // a line that says in words whether the certificates are before or after retention: kept for the basis question, ticked beforehand there
      var pT = String(prw[0] || '') + ' ' + String(prw[1] === null || prw[1] === undefined ? '' : prw[1]); if (/(محتجز|حجز|retention)/i.test(pT) && /(قبل|بعد|before|after|gross|net|صافي)/i.test(pT) && !/^\s*$/.test(String(prw[1] || ''))) basisLines.push([String(prw[0] || '').trim(), String(prw[1]).trim()]); }
    Object.keys(COLS).forEach(function (key) {
      var s = sheet(key); L[key] = [];
      if (!s) return;
      var n = SHEETS[key][lang], cols = COLS[key];
      var ex = EXAMPLE[lang][key], r2 = s.rows[1] || [], same = function (a, b) { return (a === null || a === undefined || a === '') ? (b === null || b === undefined || b === '') : String(a).trim() === String(b === null || b === undefined ? '' : b).trim(); };
      var start = cols.every(function (c, j) { return empty(r2[j]); }) || cols.every(function (c, j) { return same(ex[j], r2[j]); }) ? 2 : 1;
      if (start === 1) res0.exampleRows.push({ sheet: n, r: 1 });
      var rowsL = s.rows.map(function (rw) { return rw ? rw.slice() : rw; }), last = Math.min(2 + SHEETS[key].rows, rowsL.length), HD = HEADS[lang][key] || [];
      // the columns are read by place: a header that reads as another column of this sheet, or as an advance, means a column was inserted or moved
      var h0 = s.rows[0] || [], hT = function (x) { return String(x === null || x === undefined ? '' : x).replace(/\s+/g, ' ').trim(); };
      cols.forEach(function (c, j) { var t = hT(h0[j]); if (t && t !== hT(HD[j]) && (HD.some(function (x, q) { return q !== j && hT(x) === t; }) || ADV.test(t))) err('head', n, 0, j); });
      // an extra column after the last: an advance recovered from the certificates is read (cash sheet); any other is left out
      if (key === 'cash') for (var xj = cols.length; xj < h0.length; xj++) if (ADV.test(hT(h0[xj]))) { advCol = { j: xj, head: hT(h0[xj]) }; advNamed = true; }
      cols.forEach(function (c, j) {
        if (c[0] !== 'pct') return;
        var rr = []; for (var q = start; q < last; q++) if (rowsL[q] && !empty(rowsL[q][j])) rr.push(q);
        if (!rr.length) return;
        var nv = pctCheck(key + ':' + j, rr.map(function (q) { return rowsL[q][j]; }), n, rr, j, { ar: '«' + (HD[j] || '') + '» في ورقة ' + n, en: '“' + (HD[j] || '') + '” on the ' + n + ' sheet' });
        rr.forEach(function (q, t) { rowsL[q][j] = nv[t]; });
      });
      for (var r = start; r < last; r++) {
        var row = rowsL[r] || [];
        if (cols.every(function (c, j) { return empty(row[j]); })) continue;
        var out = [], bad = false;
        cols.forEach(function (c, j) { var x = cell(c[0], row[j], n, r, j, !!c[1]); if (x === undefined) bad = true; out.push(x === undefined ? null : x); });
        if (key === 'cash' && advCol) { var xa = cell('money', row[advCol.j], n, r, advCol.j, false); if (xa === undefined) bad = true; out.push(xa === undefined || xa === null ? 0 : xa); }
        if (!bad) L[key].push({ r: r, v: out });
        else L[key].push({ r: r, v: out, bad: true });
      }
      // order and cumulative rules, by row
      if (cols[0][0] === 'month') L[key].forEach(function (x, i) { var p = L[key][i - 1]; if (p && x.v[0] && p.v[0] && x.v[0] <= p.v[0]) { err('order', n, x.r, 0); x.bad = true; } });
      if (key === 'curve') L[key].forEach(function (x, i) { var p = L[key][i - 1]; [1, 2].forEach(function (j) { if (p && x.v[j] !== null && p.v[j] !== null && x.v[j] < p.v[j]) { err('cum', n, x.r, j); x.bad = true; } }); });
    });
    // a next step needs its owner and due date; only one decision line
    L.msg.forEach(function (x) { if (x.v[0] === 4) { if (x.v[2] === null) err('need', SHEETS.msg[lang], x.r, 2, { ar: 'مسؤول الخطوة', en: 'The step’s owner' }); if (x.v[3] === null) err('need', SHEETS.msg[lang], x.r, 3, { ar: 'موعد الخطوة', en: 'The step’s due date' }); } });
    // a cause names its discipline and milestone exactly as they are written on those sheets, so the deck ties it to the gap without guessing
    var dN = L.disc.map(function (x) { return x.v[0]; }), mN = L.miles.map(function (x) { return x.v[0]; });
    L.msg.forEach(function (x) { if (x.v[0] !== 3) return; if (x.v[4] && dN.indexOf(x.v[4]) < 0) err('noDisc', SHEETS.msg[lang], x.r, 4); if (x.v[5] && mN.indexOf(x.v[5]) < 0) err('noMile', SHEETS.msg[lang], x.r, 5); });
    var nDec = L.msg.filter(function (x) { return x.v[0] === 1; }); if (nDec.length > 1) err('oneDec', SHEETS.msg[lang], nDec[1].r, 0);
    if (!L.disc.length && all.some(function (x) { return x && x.name === SHEETS.disc[lang]; })) err('disc0', SHEETS.disc[lang], null, 0);
    var res = { exampleRows: res0.exampleRows, ok: !errors.length, lang: lang, unit: unit, unitName: unit === null ? '' : UNITS[lang][unit], sample: mk.sample, errors: errors, book: null, figures: [] };
    if (!res.ok) return res;
    // the analysis shape: the sample's names and headers, money in SAR million (change orders and the daily penalty in SAR thousand)
    var O = OUT[lang], M = function (v) { return v === null ? null : Math.round(v * k * 1e6) / 1e6; }, K = function (v) { return v === null ? null : Math.round(v * k * 1e9) / 1e6; };
    var MON = { ar: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'], en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] }[lang];
    var mon = function (d) { return MON[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); };
    // every row keeps its place in the buyer's file (header, the example row, then their rows), so «where each figure comes from» names their own cells
    var placed = function (head, list, fn) { var rows = [head, []]; list.forEach(function (x) { while (rows.length < x.r) rows.push([]); rows[x.r] = fn(x); }); return rows; };
    var prow = [O.project];
    PROJECT.forEach(function (fd, i) {
      var f = fd[0]; if (f === 'unit' || !P[f]) { prow[i + 1] = []; return; } var v = P[f].v;
      if (f === 'contract' || f === 'bac' || f === 'overhead') v = M(v); else if (f === 'penalty') v = K(v); else if (v instanceof Date) v = iso(v);
      prow[i + 1] = [O.labels[f], v];
    });
    var out = [{ name: SHEETS.project[lang], rows: prow }];
    out.push({ name: SHEETS.disc[lang], rows: placed(O.disc, L.disc, function (x) { return x.v; }) });
    if (L.curve.length) out.push({ name: SHEETS.curve[lang], rows: placed(O.curve, L.curve, function (x) { return [mon(x.v[0]), x.v[1], x.v[2], x.v[3]]; }) });
    var acBy = {};
    if (L.evm.length) {
      out.push({ name: SHEETS.evm[lang], rows: placed(O.evm, L.evm, function (x) { return [mon(x.v[0]), M(x.v[1]), M(x.v[2]), M(x.v[3])]; }) });
      L.evm.forEach(function (x, i) { var p = L.evm[i - 1]; if (p && x.v[0].getTime() - p.v[0].getTime() < 32 * 864e5) acBy[x.v[0].getTime()] = M(x.v[3] - p.v[3]); });
    }
    if (L.cash.length) {
      // the month's cost comes from the earned-value sheet's actual cost, so the two sheets cannot disagree; a month outside it has no cost bar
      var withCost = L.evm.length && L.cash.every(function (x) { return acBy[x.v[0].getTime()] !== undefined; });
      var cashH = (withCost ? O.cash : O.cash.slice(0, 3)).concat(advCol ? [advCol.head] : []);
      out.push({ name: SHEETS.cash[lang], rows: placed(cashH, L.cash, function (x) { var rw = withCost ? [mon(x.v[0]), M(x.v[1]), M(x.v[2]), acBy[x.v[0].getTime()]] : [mon(x.v[0]), M(x.v[1]), M(x.v[2])]; return advCol ? rw.concat([M(x.v[3])]) : rw; }) });
    }
    if (L.miles.length) out.push({ name: SHEETS.miles[lang], rows: placed(O.miles, L.miles, function (x) { return [x.v[0], iso(x.v[1]), iso(x.v[2]), x.v[3] === MILE_ST[lang][0] ? O.done : x.v[3]]; }) }); // the buyer's own status, so an on-time milestone «in progress» is never called late
    if (L.risks.length) out.push({ name: SHEETS.risks[lang], rows: placed(O.risks, L.risks, function (x) { return [x.v[0], x.v[1], x.v[2], x.v[3] || '', x.v[4] || '']; }) });
    if (L.cos.length) out.push({ name: SHEETS.cos[lang], rows: placed(O.cos, L.cos, function (x) { return [x.v[0], x.v[1], K(x.v[2]), x.v[3]]; }) });
    if (L.options.length) out.push({ name: SHEETS.options[lang], rows: placed(O.options, L.options, function (x) { return [x.v[0], M(x.v[1]), iso(x.v[2]), x.v[3] || '']; }) });
    // an advance named with no amounts: kept on the project sheet, so the deck does not work out a net payable it cannot know
    if (advNamed && !advCol) out[0].rows.push([lang === 'ar' ? 'الدفعة المقدمة' : 'Advance payment', lang === 'ar' ? 'مذكورة في الملف' : 'named in the file']);
    basisLines.forEach(function (l) { out[0].rows.push(l); });
    out.template = { lang: lang, unit: unit, unitName: res.unitName };
    // for each sheet, the buyer's Excel row of each non-empty row in reading order: the analysis counts rows without the blanks, and this puts its cell names back on the buyer's rows
    out.template.rowMap = {}; out.forEach(function (sh) { out.template.rowMap[sh.name] = sh.rows.map(function (r, i) { return r && r.some(function (v) { return !empty(v); }) ? i + 1 : null; }).filter(function (x) { return x !== null; }); });
    // the deck's message, written as notes the engine already reads: title, who it is for, the decision and its requests, the causes, the next steps
    var MONF = { ar: MON, en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] }[lang];
    var day = function (d) { return d.getUTCDate() + ' ' + (lang === 'ar' ? MON : MON)[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); };
    var by = function (t) { return L.msg.filter(function (x) { return x.v[0] === t; }).map(function (x) { return x.v; }); };
    var ar = lang === 'ar', nm = P.name ? P.name.v : '', aud = by(0)[0], dec = by(1)[0], req = by(2), cau = by(3), stp = by(4);
    // a name that already starts with «مشروع» is not given a second one
    var lines = [ar ? '# تقرير حالة ' + (/^\s*مشروع\s/.test(nm) ? '' : 'مشروع ') + nm : '# ' + nm + ': monthly status report'];
    if (aud) lines.push(ar ? 'مقدَّم إلى ' + aud[1] : 'For ' + aud[1]);
    if (dec || req.length) { lines.push('', ar ? '## القرار المطلوب' : '## Decision needed'); if (dec) lines.push('> ' + dec[1]); req.forEach(function (x) { lines.push('- ' + x[1]); }); }
    if (cau.length) { lines.push('', ar ? '## أسباب التأخر' : '## Causes of the delay'); cau.forEach(function (x) { lines.push('- ' + x[1]); }); }
    if (stp.length) { lines.push('', ar ? '## الخطوات التالية' : '## Next steps'); stp.forEach(function (x) { lines.push('- ' + x[1] + ' | ' + x[2] + ' | ' + day(x[3])); }); }
    res.notes = L.msg.length ? lines.join('\n') : '';
    out.template.causes = cau.map(function (x) { return { cause: x[1], disc: x[4] || '', mile: x[5] || '', action: x[6] || '', owner: x[2] || '' }; });
    res.book = out;
    // what the buyer typed, in their unit, for the «what we read» screen
    var pnm = SHEETS.project[lang];
    ['name', 'contract', 'bac', 'start', 'contractEnd', 'dataDate'].forEach(function (f) {
      if (!P[f]) return; var v = P[f].v;
      res.figures.push({ id: 'p.' + f, label: FIELD_NAME[lang][f], value: v instanceof Date ? iso(v) : typeof v === 'number' ? (f === 'contract' || f === 'bac' ? moneyText(v, lang, unit) : v.toLocaleString('en-US', { maximumFractionDigits: 3 })) : v, sheet: pnm, cell: A1(P[f].r, 1) });
    });
    res.counts = {}; Object.keys(L).forEach(function (key) { res.counts[key] = L[key].length; });
    res.attention = attention(L, P, lang, o.today);
    return res;
  }
  /** For a file that is not the template: the sheets whose header row is exactly one of the template's, with their rows, to copy into the template. Nothing else is taken. */
  function match(book) {
    var found = [];
    sheetsOf(book).forEach(function (s) {
      if (!s || !s.rows || !s.rows.length) return;
      var hi = s.rows.findIndex(function (r) { return r && r.some(function (v) { return !empty(v); }); }); if (hi < 0) return;
      var h = s.rows[hi].map(str);
      ['ar', 'en'].forEach(function (lang) {
        Object.keys(HEADS[lang]).forEach(function (key) {
          var want = HEADS[lang][key];
          if (want.every(function (w, j) { return h[j] === w; }) && h.slice(want.length).every(function (x) { return x === ''; })) {
            var rows = s.rows.slice(hi + 1).filter(function (r) { return r && r.some(function (v) { return !empty(v); }); }).slice(0, SHEETS[key].rows);
            found.push({ key: key, lang: lang, sheet: s.name, rows: rows });
          }
        });
      });
    });
    return found;
  }
  /** The workbook's sheets as rows, as the template reader wants them. A number shown with a percent format (65.4% is stored by
      Excel as 0.654) is read as the percent the buyer sees; blank rows are kept so a row number is the Excel row. */
  // a number format that scales by 100: a % outside quotes, brackets and escapes («0.0%», «0.0 %», «[$-401]0%»); «0.0"%"» only prints a sign
  function isPctFmt(z) { return /%/.test(String(z).split(';')[0].replace(/"[^"]*"/g, '').replace(/\[[^\]]*\]/g, '').replace(/\\./g, '').replace(/_./g, '')); }
  function sheets(wb, X) {
    return wb.SheetNames.map(function (n) {
      var ws = wb.Sheets[n];
      Object.keys(ws).forEach(function (a) { var c = ws[a]; if (a[0] !== '!' && c && c.t === 'n' && (c.z ? isPctFmt(c.z) : (typeof c.w === 'string' && /\d\s*%\s*$/.test(c.w)))) { c.v = Math.round(c.v * 100 * 1e9) / 1e9; c.w = undefined; } });
      return { name: n, rows: X.utils.sheet_to_json(ws, { header: 1, raw: true, defval: null, blankrows: true }) };
    });
  }
  return { sheets: sheets, isPctFmt: isPctFmt, READ_OPTS: { type: 'array', cellNF: true, cellDates: false }, VERSION: VERSION, MARK: MARK, SHEETS: SHEETS, UNITS: UNITS, HEADS: HEADS, COLS: COLS, PROJECT: PROJECT, isTemplate: isTemplate, mark: mark, read: read, match: match, dateOf: dateOf, A1: A1 };
});
