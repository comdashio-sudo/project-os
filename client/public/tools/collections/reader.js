/* Collections agent, the reader: pure, no document. It never guesses in silence. What a sheet does not settle by itself becomes a question the person
   answers, a row it cannot settle becomes a row the person settles or leaves out, and no figure is given before both lists are empty and the person has
   confirmed the reading (shared/collectionsReader.test.ts holds it).
   grid = [[cell]], cell = {k: 'n' number | 's' text | 'd' date (iso) | 'e' error or a formula with no saved result | '' empty, v, w: what the person sees}
   Two rules hold for every column and every question (shared/collectionsReader.test.ts, «whatever the sheet holds»): a column is used, or proven by the
   sheet's own sums, or named to the person before any figure shows (the question «rest»); and what can differ from line to line is never settled by one answer
   for the whole sheet alone: 'each' asks it line by line.
   ans  = {head, who, num, owe: {col, minus: col | [col], plus: [col]}, date: {col, kind: 'due' | 'issued' | 'late', terms: days | 'col' | 'who' | 'each', asof}, termsCol, termWords: {text: days}, termsBy: {customer: days}, type, types: {text: 'owe' | 'credit' | 'skip'},
     rest: [col], restWho: {col: [customer]}, apart: {col: 'same' | 'split' | 'each'}, apartWho: {col: {customer: {value: text}}}, status, closed: [text], hold: [text], phone, email, cur, curCol, style, order, swap, fill, neg, dup, paidon, duevs, notes, parts, totals: [row], same: {'a|b': bool}, rows: {row: {skip} | {field: value} | {pick: {question: answer}} | {ok: [code]}}} */
(function (root) {
  'use strict';
  var AR = '٠١٢٣٤٥٦٧٨٩', FA = '۰۱۲۳۴۵۶۷۸۹';
  function west(s) { return String(s === null || s === undefined ? '' : s).replace(/[٠-٩]/g, function (c) { return AR.indexOf(c); }).replace(/[۰-۹]/g, function (c) { return FA.indexOf(c); }).replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '').replace(/[\u00a0\u202f\u2007]/g, ' '); }
  function fold(s) { return west(s).toLowerCase().replace(/[ًٌٍَُِّْـٰ]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[^a-z0-9\u0621-\u064a\u0660-\u06ff]+/g, ' ').trim(); }
  function loose(name) { return fold(name).replace(/ /g, ''); }
  /** One customer written with other spaces, punctuation or letter forms is one customer; anything further apart is asked. What can tell two names apart stays in
      the key: a mark between two digits («1.5», «15»), a sign («C», «C++») and the letters of any other script. Two names that differ only there are asked about. */
  function keyOf(name) {
    var tag = function (c) { return 'zq' + c.codePointAt(0).toString(36) + 'q'; }, t = west(name).normalize('NFC').toLowerCase().replace(/[\u2010-\u2015\u2212]/g, '-').trim(); if (!t) return '';
    t = t.replace(/(\d)\s+(?=\d)/g, '$1zqsq').replace(/(\d)\s*([^\da-z\u0600-\u06ff\s]|[،٫٬])\s*(?=\d)/g, function (_, d, c) { return d + tag(c); }).replace(/#(?=\s*\d)/g, ' ').replace(/[+#%&@*=<>~^$!?\u061f]/g, tag);
    t = t.replace(/[^\u0000-\u007f\u0600-\u06ff]/gu, function (c) { return /[\p{L}\p{N}\p{S}]/u.test(c) && !/[©®™]/.test(c) ? tag(c) : ' '; });
    return loose(t) || 'zq' + t.replace(/\s+/g, '').split('').map(tag).join('');
  }
  function nameless(s) { return !/[\p{L}\p{N}]/u.test(s); } // «-» or «؟» in the place of a name is no name
  var cents = function (n) { return Math.round(n * 1000); }, back = function (c) { return c / 1000; };

  // ── money ──
  var CUR = [['QAR', /(\bqar\b|ريال\s*قطري|ر\.ق\.?)/gi], ['OMR', /(\bomr\b|ريال\s*عماني|ر\.ع\.?)/gi], ['YER', /(\byer\b|ريال\s*يمني)/gi], ['KWD', /(\bkwd\b|دينار\s*كويتي|د\.ك\.?)/gi], ['BHD', /(\bbhd\b|دينار\s*بحريني|د\.ب\.?)/gi], ['JOD', /(\bjod\b|دينار\s*[أا]ردني|د\.[أا]\.?)/gi], ['SAR', /(ريال\s*سعودي|ريال|ر\.?\s?س\.?|﷼|\bsaudi\s*riyals?\b|\briyals?\b|\bsar\b|\bs\.?r\.?(?![a-z]))/gi], ['USD', /(\busd\b|us\s?\$|\bus dollars?\b|دولار\s*[أا]مريكي|دولار|\$)/gi], ['AED', /(\baed\b|درهم\s*[إا]ماراتي|درهم|د\.إ\.?)/gi], ['EUR', /(\beuros?\b|\beur\b|€|يورو)/gi], ['EGP', /(\begp\b|جنيه\s*مصري|ج\.م\.?)/gi], ['GBP', /(\bgbp\b|£|جنيه\s*[إا]سترليني)/gi]];
  var THREE = { KWD: 1, BHD: 1, OMR: 1, JOD: 1 };
  function currencyOf(text) { var t = west(text), hit = []; CUR.forEach(function (c) { c[1].lastIndex = 0; if (c[1].test(t)) { hit.push(c[0]); t = t.replace(c[1], ' '); } }); return hit; }
  function groups(parts) { // «1,234,567» or the Indian «12,34,567»
    if (!/^\d{1,3}$/.test(parts[0]) || !/^\d{3}$/.test(parts[parts.length - 1])) return false;
    var mid = parts.slice(1, -1); return mid.every(function (p) { return p.length === 3; }) || (parts[0].length <= 2 && mid.every(function (p) { return p.length === 2; }));
  }
  /** Text to money: {neg, cur, dot, comma, proves}. dot and comma are its value when the decimal mark is a dot or a comma (null: it cannot be); proves names
      the mark this text settles by itself. Null when it is not one plain figure. */
  function money(text) {
    var t = west(text).trim(); if (!t) return null;
    var cur = currencyOf(t); CUR.forEach(function (c) { t = t.replace(c[1], ' '); });
    t = t.replace(/[−–]/g, '-').trim(); var neg = false;
    if (/^\(.*\)$/.test(t)) { neg = true; t = t.slice(1, -1).trim(); }
    if (/^-/.test(t)) { neg = !neg; t = t.slice(1).trim(); } else if (/-$/.test(t)) { neg = !neg; t = t.slice(0, -1).trim(); }
    var fixed = /[٫٬]/.test(t); t = t.replace(/٬/g, '\u0001').replace(/٫/g, '\u0002').replace(/،/g, ',').replace(/\/-$/, '');
    if (fixed) { if (/[.,]/.test(t)) return null; t = t.replace(/\u0001/g, ',').replace(/\u0002/g, '.'); }
    if (/[ '’]/.test(t)) { var sp = t.split(/[ '’]/), tail = sp[sp.length - 1].split(/[.,]/); if (!groups(sp.slice(0, -1).concat(tail[0])) || tail.length > 2) return null; t = sp.join(''); if (tail.length === 2) { var x = +(sp.slice(0, -1).join('') + tail[0] + '.' + tail[1]); return { neg: neg, cur: cur, dot: x, comma: x, proves: null }; } }
    if (!/^[\d.,]+$/.test(t) || !/\d/.test(t)) return null;
    function out(d, c, p) { return { neg: neg, cur: cur, dot: d, comma: c, proves: p }; }
    function as(mark) { var th = mark === '.' ? ',' : '.', cut = t.split(mark); if (cut.length > 2) return null; if (cut.length === 2 && cut[1].indexOf(th) >= 0) return null; var whole = cut[0].split(th); if (whole.length > 1 && !groups(whole)) return null; var s = whole.join('') + (cut.length === 2 ? '.' + (cut[1] || '0') : ''); return /\d/.test(s) ? +s : null; }
    var d = as('.'), c = as(','); if (d === null && c === null) return null;
    if (fixed) return out(d, d, null);
    return out(d, c, d === c ? null : d === null ? 'comma' : c === null ? 'dot' : /^0[.,]/.test(t) ? (t[1] === '.' ? 'dot' : 'comma') : null);
  }

  // ── dates ──
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  function iso(y, m, d) { if (m < 1 || m > 12 || d < 1 || d > 31) return null; var x = new Date(Date.UTC(y, m - 1, d)); return x.getUTCMonth() === m - 1 && x.getUTCDate() === d ? y + '-' + pad(m) + '-' + pad(d) : null; }
  var MON = {}; [['jan', 'january', 'يناير', 'كانون الثاني'], ['feb', 'february', 'فبراير', 'شباط'], ['mar', 'march', 'مارس', 'اذار'], ['apr', 'april', 'ابريل', 'نيسان'], ['may', 'مايو', 'ايار'], ['jun', 'june', 'يونيو', 'حزيران'], ['jul', 'july', 'يوليو', 'تموز'], ['aug', 'august', 'اغسطس', 'اب'], ['sep', 'sept', 'september', 'سبتمبر', 'ايلول'], ['oct', 'october', 'اكتوبر', 'تشرين الاول'], ['nov', 'november', 'نوفمبر', 'تشرين الثاني'], ['dec', 'december', 'ديسمبر', 'كانون الاول']].forEach(function (l, i) { l.forEach(function (w) { MON[w] = i + 1; }); });
  var hijriFmt = null;
  function hijri(y, m, d) { // Umm al-Qura, from the browser's own calendar: the day whose Hijri date is exactly this one, or null
    try { hijriFmt = hijriFmt || new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { timeZone: 'UTC', year: 'numeric', month: 'numeric', day: 'numeric' }); } catch (e) { return null; }
    var guess = Date.UTC(622, 6, 16) + ((y - 1) * 354.367 + (m - 1) * 29.53 + d - 1) * 864e5;
    for (var i = -6; i <= 6; i++) { var x = new Date(Math.round(guess / 864e5) * 864e5 + i * 864e5), o = {}; hijriFmt.formatToParts(x).forEach(function (p) { o[p.type] = p.value; }); if (parseInt(o.year, 10) === y && +o.month === m && +o.day === d) return iso(x.getUTCFullYear(), x.getUTCMonth() + 1, x.getUTCDate()); }
    return null;
  }
  /** Text to dates: {dmy, mdy, ymd} with each reading that is a real day; a month's name or a four-digit year in front settles it ({one}). Null when it is no date. */
  function dates(text) {
    var t = west(text).trim().replace(/[ T]\d{1,2}:\d{2}(:\d{2})?( ?[ap]m)?$/i, '').replace(/(هـ|ه|م)\.?$/, '').trim(), m;
    function make(y, mo, d) { return y >= 1300 && y <= 1500 ? hijri(y, mo, d) : y >= 1990 && y <= 2100 ? iso(y, mo, d) : null; }
    m = /^(\d{4})\s*[-/.\s]\s*(\d{1,2})\s*[-/.\s]\s*(\d{1,2})$/.exec(t); if (m) { var a = make(+m[1], +m[2], +m[3]); return a ? { one: a } : null; }
    m = /^(\d{1,2})\s*[-/.\s]\s*(\d{1,2})\s*[-/.\s]\s*(\d{4}|\d{2})$/.exec(t);
    if (m) { var y = +m[3], two = m[3].length === 2, Y = two ? 2000 + y : y, r = { dmy: make(Y, +m[2], +m[1]), mdy: make(Y, +m[1], +m[2]), ymd: two && m[1].length === 2 ? make(2000 + +m[1], +m[2], +m[3]) : null }; return r.dmy || r.mdy || r.ymd ? r : null; }
    var f = fold(t); m = /^(\d{1,2}) ?([a-z\u0621-\u064a ]+?) ?(\d{4}|\d{2})$/.exec(f); if (m && MON[m[2]]) { var b = make(m[3].length === 2 ? 2000 + +m[3] : +m[3], MON[m[2]], +m[1]); return b ? { one: b } : null; }
    m = /^([a-z\u0621-\u064a ]+?) ?(\d{1,2}) (\d{4})$/.exec(f); if (m && MON[m[1]]) { var c = make(+m[3], MON[m[1]], +m[2]); return c ? { one: c } : null; }
    return null;
  }

  // ── the columns ──
  var WORDS = {
    who: ['customer name', 'client name', 'customer', 'client', 'debtor', 'bill to', 'buyer', 'account name', 'party', 'company', 'اسم العميل', 'العميل', 'عميل', 'الزبون', 'المدين', 'اسم الجهه', 'الجهه', 'الشركه', 'المشتري', 'اسم الحساب'],
    num: ['invoice number', 'invoice no', 'invoice', 'inv no', 'inv', 'bill no', 'claim no', 'claim', 'document number', 'invoice num', 'num', 'number', 'no', 'رقم', 'document no', 'doc no', 'reference', 'ref', 'رقم الفاتوره', 'الفاتوره', 'رقم المستخلص', 'المستخلص', 'رقم المستند', 'المرجع', 'رقم المطالبه'],
    code: ['customer id', 'customer no', 'customer number', 'customer code', 'client id', 'client no', 'client code', 'account code', 'account no', 'account number', 'vat no', 'vat number', 'tax no', 'tax number', 'tax id', 'trn', 'tin', 'vat reg', 'vat registration', 'vat id', 'tax reg', 'tax registration', 'cr no', 'cr number', 'معرف العميل', 'رقم العميل', 'كود العميل', 'رمز العميل', 'رقم الحساب', 'الرقم الضريبي', 'الرقم الضريبي للعميل', 'السجل التجاري', 'رقم السجل'],
    terms: ['payment terms', 'credit terms', 'terms', 'credit days', 'payment days', 'terms days', 'days to pay', 'net days', 'credit period', 'payment period', 'مده السداد', 'مده الدفع', 'ايام السداد', 'مهله السداد', 'المهله', 'شروط الدفع', 'شروط السداد', 'فتره الائتمان', 'مده الائتمان', 'ايام الائتمان', 'فتره السداد', 'الاجل', 'اجل السداد'],
    late: ['days overdue', 'overdue days', 'days late', 'days past due', 'past due days', 'past due', 'age', 'age days', 'aging', 'ageing', 'days outstanding', 'arrears', 'ايام التاخير', 'مده التاخير', 'ايام التاخر', 'التاخير', 'التاخر', 'تقادم الدين', 'عمر الدين', 'عمر الفاتوره'],
    type: ['transaction type', 'document type', 'doc type', 'invoice type', 'type', 'نوع المستند', 'نوع الحركه', 'نوع العمليه', 'نوع الفاتوره', 'النوع', 'نوع'],
    paidon: ['date paid', 'paid date', 'payment date', 'paid on', 'date received', 'last payment date', 'تاريخ السداد', 'تاريخ الدفع', 'تاريخ التحصيل', 'تاريخ اخر دفعه', 'تاريخ اخر سداد'],
    other: ['credit limit', 'exchange rate', 'vat rate', 'po no', 'p o no', 'po number', 'purchase order', 'last contact', 'last reminder', 'next action', 'promise date', 'حد الائتمان', 'الحد الائتماني', 'سعر الصرف', 'نسبه الضريبه', 'امر الشراء', 'رقم امر الشراء', 'اخر تواصل', 'اخر متابعه'],
    less: ['credit note', 'credit notes', 'credits', 'credit', 'retention', 'retained', 'withheld', 'discount', 'deduction', 'deductions', 'advance', 'advance payment', 'اشعار دائن', 'اشعارات دائنه', 'دائن', 'محتجز', 'المحتجز', 'محجوز', 'المحجوز', 'ضمان', 'الضمان', 'محتجز الضمان', 'خصم', 'الخصم', 'خصومات', 'حسم', 'استقطاع', 'الاستقطاعات', 'دفعه مقدمه', 'الدفعه المقدمه'],
    due: ['due date', 'payment due', 'due on', 'due', 'maturity', 'تاريخ الاستحقاق', 'الاستحقاق', 'موعد السداد', 'تستحق في'],
    issued: ['invoice date', 'issue date', 'date issued', 'issued on', 'issued', 'document date', 'bill date', 'date', 'تاريخ الفاتوره', 'تاريخ الاصدار', 'تاريخ المستخلص', 'التاريخ', 'تاريخ'],
    paid: ['amount paid', 'paid amount', 'paid', 'paid and credits', 'payment amount', 'payments', 'payment received', 'amount received', 'received', 'collected', 'الدفعات', 'المقبوض', 'المسدد منها', 'المبلغ المدفوع', 'المدفوع', 'مدفوع', 'المسدد', 'المحصل', 'المستلم'],
    status: ['payment status', 'status', 'state', 'حاله السداد', 'حاله الدفع', 'الحاله', 'حاله'], phone: ['whatsapp', 'mobile', 'phone', 'telephone', 'tel', 'واتساب', 'واتس', 'رقم الجوال', 'الجوال', 'جوال', 'الهاتف', 'هاتف'],
    email: ['email address', 'e mail', 'email', 'البريد الالكتروني', 'البريد', 'الايميل', 'ايميل'], cur: ['currency', 'curr', 'ccy', 'العمله', 'عمله'],
    money: ['invoice total', 'invoice amount', 'invoice value', 'invoice balance', 'قيمه الفاتوره', 'مبلغ الفاتوره', 'اجمالي الفاتوره', 'قيمه المستخلص', 'صافي المستخلص', 'balance due', 'outstanding', 'open balance', 'balance', 'open amount', 'amount outstanding', 'remaining', 'amount due', 'debit', 'مدين', 'amount', 'total', 'value', 'net', 'المتبقي', 'الرصيد', 'الباقي', 'المستحق', 'المبلغ', 'القيمه', 'قيمه', 'الاجمالي', 'اجمالي', 'الصافي', 'قبل الضريبه', 'الضريبه', 'vat']
  };
  var ALONE = { no: 1, num: 1, number: 1, 'رقم': 1 }; // «No.» by itself is the line's number; «Unified no» is something else's
  function role(name) { // the role whose longest word the heading holds
    var f = ' ' + fold(name) + ' ', best = null, len = 0; if (f.length < 3) return null;
    Object.keys(WORDS).forEach(function (r) { WORDS[r].forEach(function (w) { if (f.indexOf(' ' + w + ' ') >= 0 && w.length > len && !(ALONE[w] && f !== ' ' + w + ' ')) { best = r; len = w.length; } }); }); return best;
  }
  var full = function (c) { return c && c.k !== '' && !(c.k === 's' && !west(c.v).trim()); };
  var BUCKET = /^((current|not due|not yet due|غير مستحق|غير مستحقه|لم يحل)|(from |over |above |more than |من |اكثر من |فوق )?\d{1,3}( ?(to |الي |حتي )?\d{1,3})?( ?(days?|months?|يوم|يوما|ايام|شهر|اشهر|plus|فاكثر))?|older|اقدم)$/;
  function headOf(grid) { var best = -1, most = 1; for (var r = 0; r < Math.min(grid.length, 25); r++) { var seen = {}, n = 0; (grid[r] || []).forEach(function (c) { if (c && c.k === 's' && west(c.v).length < 45) { var x = role(c.v); if (x && !seen[x]) { seen[x] = 1; n++; } } }); if (n > most) { most = n; best = r; } } return best; }
  /** The columns under a heading row, what each one holds, and which could be what. Nothing here is a decision: every choice is shown and confirmed. */
  function columns(grid, head) {
    var width = 0; grid.forEach(function (r) { width = Math.max(width, r ? r.length : 0); }); var list = [];
    for (var i = 0; i < width; i++) {
      var h = head >= 0 && grid[head] ? grid[head][i] : null, c = { i: i, name: full(h) ? west(h.w || h.v).trim() : '', n: 0, money: 0, dates: 0, text: 0, zero: 0, show: [] };
      for (var r = head + 1; r < grid.length; r++) { var x = grid[r] && grid[r][i]; if (!full(x)) continue; c.n++; if (c.show.length < 2) c.show.push(west(x.w || x.v).trim()); if (x.k === 'd') c.dates++; else if (x.k === 'n') { c.money++; } else if (x.k === 's') { if (dates(x.v)) c.dates++; else if (money(x.v)) c.money++; else c.text++; } }
      c.role = BUCKET.test(fold(c.name)) ? 'ages' : role(c.name); if (c.role === 'who' && / (ref|reference|code|id|no|number|nr|group|type|class|category|كود|رمز|رقم|معرف|مجموعه|تصنيف|فئه) /.test(' ' + fold(c.name) + ' ')) c.role = null; if (c.n) list.push(c);
    }
    var counts = function (c) { var k = 0; for (var r = head + 1; r < grid.length; r++) { var x = grid[r] && grid[r][c.i]; if (full(x) && +west(x.w || x.v) !== ++k) return false; } return true; }; // 1, 2, 3: a line count, not an invoice number
    var seenIn = function (c) { var l = []; for (var r = head + 1; r < grid.length; r++) { var x = grid[r] && grid[r][c.i]; if (full(x)) l.push(west(x.k === 'n' ? x.v : x.v || x.w).trim()); } return l; };
    list.forEach(function (c) { // what a column holds outranks its heading: long figures of one length are somebody's number, never money; a «reference» that keeps repeating is not an invoice's
      var l = seenIn(c), one = {}; l.forEach(function (v) { one[fold(v)] = 1; }); c.ident = l.length > 0 && l.filter(function (v) { return /^\d{9,16}$/.test(v) && v.length === l[0].length; }).length >= l.length * 0.8; if (c.ident && /^(money|less|paid)$/.test(c.role || '')) c.role = null;
      c.bill = c.role === 'num' && l.length > 0 && l.filter(function (v) { return /\d/.test(west(v)); }).length >= l.length * 0.8 && (/(^| )(inv|invoice|bill|claim|doc|document|فاتوره|الفاتوره|مستخلص|المستخلص|مستند|المستند|المطالبه)( |$)/.test(fold(c.name)) || l.filter(function (v) { return /^(inv|bill|فاتوره)/.test(fold(v)); }).length >= l.length * 0.8); // an invoice's own number, which part payments repeat: it never tells customers apart
      if (c.role === 'num' && !c.bill && l.length > 3 && Object.keys(one).length < l.length * 0.6) c.role = null; c.weak = c.role === 'num' && /(^| )(ref|reference|id|المرجع|مرجع)( |$)/.test(fold(c.name)) && !/inv|bill|doc|فاتور|مستند/.test(fold(c.name));
    });
    list.forEach(function (c) { if (c.role === 'num' && /^(no|num|number|رقم|م)$/.test(fold(c.name)) && counts(c)) c.role = null; if (c.role === 'cur' && c.money >= c.n * 0.5) c.role = 'money'; });
    if (list.some(function (c) { return c.role === 'num' && !c.weak; })) list.forEach(function (c) { if (c.weak) c.role = null; });
    var first = function (r, ok) { return list.filter(function (c) { return c.role === r && (!ok || ok(c)); }).map(function (c) { return c.i; }); };
    var most = function (k) { return function (c) { return c[k] >= c.n * 0.5; }; };
    var phoneLike = function (c) { return /^(phone|num|terms|late|code|other|paidon|type)$/.test(c.role || '') || /vat no|vat number|tax no|cr no|\bid\b|الرقم الضريبي|السجل|هويه|^م$|^#$|^no$|^sn$|^رقم$|مسلسل/.test(fold(c.name)); };
    return { list: list, who: first('who', most('text')), num: first('num'), due: first('due', most('dates')), issued: first('issued', most('dates')), anyDate: list.filter(most('dates')).map(function (c) { return c.i; }), paid: first('paid', most('money')), status: first('status', most('text')).concat(first('paid', most('text'))), phone: first('phone'), email: first('email'), cur: first('cur'), code: first('code'), terms: first('terms'), late: first('late'), type: first('type', most('text')), paidon: first('paidon'), less: first('less', most('money')), ages: first('ages', most('money')), money: list.filter(function (c) { return c.money >= c.n * 0.5 && !c.ident && !phoneLike(c); }).map(function (c) { return c.i; }), text: list.filter(most('text')).map(function (c) { return c.i; }) };
  }

  var PARTLY = /part|partial|جزئي|جزء/, BALANCE = /balance|outstanding|remaining|due|left|open|متبقي|رصيد|باقي|مستحق/, CREDITED = /credit|return|refund|payment|receipt|دائن|مرتجع|استرداد|سداد|دفعه|قبض|تحصيل/, HELD = /disput|hold|legal|نزاع|خلاف|اعتراض|معلق|قضيه|محكمه/;
  /** Words in a line's own note that may change what is owed or when: the line is asked about, never reminded quietly. */
  var SIGNAL = /(^| )(paid|settled|cancel\w*|void|disput\w*|reject\w*|return\w*|refund\w*|part\w*|credit note|on hold|offset|written off|write off|extend\w*|postpone\w*|promise\w*|deduct\w*|wrong|error|duplicate)( |$)|سدد|سداد|مدفوع|دفع|حول|تحويل|الغ|ملغ|خلاف|نزاع|اعتراض|معترض|مرتجع|جزء|خصم|مقاصه|اعدام|معلق|تاجيل|اجل|وعد|خطا|مكرر|محكمه/;
  /** Payment days as written: «30», «Net 30», «30 يوماً», «عند الاستلام». Null when they are not plain days (end of month, a month, 50% now). */
  function termDays(c) {
    if (!full(c)) return null; if (c.k === 'n') return c.v >= 0 && c.v <= 400 && c.v === Math.round(c.v) ? c.v : null; if (c.k !== 's') return null; var f = fold(c.v), m;
    if (/^(due on receipt|on receipt|upon receipt|immediate|immediately|cash|cod|فوري|فورا|نقدا|نقدي|كاش|عند الاستلام|حال|حالا)$/.test(f)) return 0;
    m = /^(?:\d{1,2} \d{1,2} )?(?:net|n|اجل|خلال|صافي|بعد)? ?(\d{1,3}) ?(?:d|day|days|يوم|يوما|ايام)?(?: net)?$/.exec(west(f)); return m && +m[1] <= 400 ? +m[1] : null;
  }

  /** Headings that say something about the customer, and headings that say something about the one invoice. */
  var OWNED = / (code|id|ids|branch|city|region|area|location|address|contact|vat|tax|cr|mobile|phone|email|كود|رمز|معرف|هويه|الهويه|فرع|الفرع|المدينه|مدينه|المنطقه|منطقه|العنوان|عنوان|جهه الاتصال|الضريبي|السجل) /;
  var DEAL = / (project|description|desc|item|items|service|services|product|details|text|note|notes|remark|remarks|comment|comments|po|p o|order|contract|quotation|delivery|salesman|salesperson|sales rep|rep|owner|collector|المشروع|مشروع|البيان|بيان|الوصف|وصف|الخدمه|المنتج|الصنف|تفاصيل|التفاصيل|ملاحظات|ملاحظه|الملاحظات|امر الشراء|العقد|المندوب|مندوب|البائع|مسؤول المتابعه|التفقيط) /;
  var TOTAL = /^(ال)?(اجمالي|مجموع)( (الكلي|العام|كلي|عام))?$|^(grand |sub ?)?totals?$/;
  var TOTALISH = /^((ال)?(اجمالي|مجموع)|(grand |sub ?)?totals?)( |$)|^(الرصيد|رصيد) (المرحل|مرحل|الختامي|ختامي|الافتتاحي|افتتاحي)$|^((opening|closing) balance|(balance|carried|brought) (b f|c f|forward))$/;
  var CLOSED = /^(paid|fully paid|paid in full|settled|closed|cancelled|canceled|void|yes|نعم|مدفوع|مدفوعه|مسدد|مسدده|مسدد بالكامل|تم السداد|تم الدفع|مغلق|مغلقه|ملغي|ملغاه|ملغيه)$/;

  /** Reads the sheet with the answers given so far. {columns, questions, problems, items, aside, sums, ready}: figures mean something only when ready. */
  function read(grid, ans, today) {
    ans = Object.assign({ rows: {}, same: {}, order: {}, swap: {} }, ans || {});
    var head = ans.head === undefined ? headOf(grid) : ans.head, C = columns(grid, head), Q = [], P = [], items = [], aside = [];
    var out = { head: head, columns: C, questions: Q, problems: P, items: items, aside: aside, sums: [], notes: [], ready: false };
    function ask(id, more) { Q.push(Object.assign({ id: id }, more)); }
    function has(k) { return ans[k] !== undefined && ans[k] !== null; }
    var nameCol = function (i) { return C.list.filter(function (c) { return c.i === i; })[0]; };

    // a balance that carries on from line to line is a statement's running figure, never what one line owes
    var cents1 = function (r, i) { var c = grid[r] && grid[r][i]; if (!full(c)) return 0; if (c.k === 'n') return cents(c.v); var m = c.k === 's' ? money(c.v) : null, v = m ? m[m.proves || (ans.style === 'comma' ? 'comma' : 'dot')] : NaN; return m && v !== null ? cents(m.neg ? -v : v) : NaN; };
    var running = C.money.filter(function (b) {
      var rr = []; for (var r = head + 1; r < grid.length; r++) if (grid[r] && full(grid[r][b]) && !grid[r].some(function (c) { return full(c) && c.k === 's' && TOTALISH.test(fold(c.v)); })) rr.push(r); if (rr.length < 3) return false;
      var others = C.money.filter(function (i) { return i !== b; }).slice(0, 8), name = function (r) { return C.who.length === 1 ? fold(((grid[r] || [])[C.who[0]] || {}).v) : ''; };
      return others.some(function (x) { return [-1].concat(others).some(function (y) { if (x === y) return false; var steps = 0; return rr.every(function (r, k) { var add = cents1(r, x) - (y < 0 ? 0 : cents1(r, y)), fresh = Math.abs(cents1(r, b) - add) <= 10; if (!k) return true; var on = Math.abs(cents1(r, b) - cents1(rr[k - 1], b) - add) <= 10; if (on && !fresh) steps++; return on || (fresh && name(r) !== name(rr[k - 1])); }) && steps >= 2; }); });
    });
    // 1. which column is which. One clear heading is proposed and read back; anything else is asked.
    var sole = C.who.length === 1 ? nameCol(C.who[0]) : null, rivals = sole && !/customer|client|debtor|bill to|عميل|زبون|مدين/.test(fold(sole.name)) ? C.text.filter(function (i) { var c = nameCol(i), h = ' ' + fold(c.name) + ' '; return i !== sole.i && !c.role && !DEAL.test(h); }) : [], who = has('who') ? ans.who : sole && !rivals.length ? sole.i : null, num = has('num') ? ans.num : C.num.length ? C.num[0] : -1;
    if ((C.num.length > 1 || (C.num.length === 1 && nameCol(C.num[0]).weak)) && !has('num')) ask('num', { cols: C.num }); // a «reference» alone may be the customer's
    if (who === null) ask('who', { cols: (C.who.length ? C.who.concat(rivals) : C.text).slice(0, 12) }); // «party» or «company» beside another column of names is not taken for granted
    if (!has('owe') || running.indexOf(ans.owe.col) >= 0) ask('owe', { cols: C.money.filter(function (i) { return i !== num && C.ages.indexOf(i) < 0 && running.indexOf(i) < 0; }), paid: C.paid.concat(C.less), running: running });
    var D = ans.date || null; if (!D && C.due.length === 1) D = { col: C.due[0], kind: 'due' };
    if (!D) ask('date', { cols: C.due.concat(C.issued, C.anyDate).filter(function (x, i, l) { return l.indexOf(x) === i && C.paidon.indexOf(x) < 0; }), due: C.due, late: C.late });
    var termsCol = has('termsCol') ? ans.termsCol : C.terms.length ? C.terms[0] : -1, terms = D && D.kind === 'issued' ? (D.terms !== undefined && D.terms !== null ? D.terms : termsCol >= 0 ? 'col' : null) : null;
    if (D && D.kind === 'issued' && terms === null) ask('terms', { col: D.col, cols: C.list.filter(function (c) { if ([who, num, D.col].indexOf(c.i) >= 0 || (ans.owe && [].concat(ans.owe.col, ans.owe.minus, ans.owe.plus).indexOf(c.i) >= 0)) return false; var n = 0; for (var r = head + 1; r < grid.length; r++) if (termDays(grid[r] && grid[r][c.i]) !== null) n++; return n >= c.n * 0.6; }).map(function (c) { return c.i; }) }); // columns that may hold the days themselves if (D && D.kind === 'late' && !D.asof) ask('asof', { col: D.col });
    var status = has('status') ? ans.status : C.status.length ? C.status[0] : -1, phone = has('phone') ? ans.phone : C.phone.length ? C.phone[0] : -1, email = has('email') ? ans.email : C.email.length ? C.email[0] : -1, curCol = has('curCol') ? ans.curCol : C.cur.length ? C.cur[0] : -1;
    var type = has('type') ? ans.type : C.type.length ? C.type[0] : -1, list = function (v) { return [].concat(v === undefined || v === null ? [] : v).filter(function (i) { return i >= 0; }); };
    var less = ans.owe ? list(ans.owe.minus) : [], plus = ans.owe ? list(ans.owe.plus) : [], paidon = C.paidon.length ? C.paidon[0] : -1;
    out.map = { who: who, num: num, owe: ans.owe || null, less: less, plus: plus, date: D, terms: terms, termsCol: terms === 'col' ? termsCol : -1, type: type, status: status, phone: phone, email: email, curCol: curCol };
    if (who === null || !ans.owe || !D || running.indexOf(ans.owe.col) >= 0) return out;
    var at = function (r, i) { return i >= 0 && grid[r] && grid[r][i] && full(grid[r][i]) ? grid[r][i] : null; }, show = function (c) { return c ? west(c.w || c.v).trim() : ''; };
    var moneyCols = [ans.owe.col].concat(less, plus);
    var fixOf = function (r) { return ans.rows[r] || {}; }, okd = function (r, code) { return (fixOf(r).ok || []).indexOf(code) >= 0; };
    /** One question about several lines. The person answers for all of them, or says they differ, and then each line is asked. Gives the answer for a line. */
    function group(id, lines, more) {
      if (lines.length && !has(id)) ask(id, Object.assign({ rows: lines }, more));
      if (ans[id] === 'each') lines.forEach(function (r) { if (!(fixOf(r).pick && has2(fixOf(r).pick, id))) each.push({ row: r, code: id }); });
      return function (r) { var f = fixOf(r).pick; return f && has2(f, id) ? f[id] : has(id) && ans[id] !== 'each' ? ans[id] : undefined; };
    }
    var has2 = function (o, k) { return o[k] !== undefined && o[k] !== null; }, each = [];

    // 2. the rows that are rows: totals set apart, by their own word or by adding up
    var rows = [], heads = [];
    for (var r = head + 1; r < grid.length; r++) {
      if (!grid[r] || !grid[r].some(full)) continue; if (fixOf(r).skip) { aside.push({ row: r, why: 'you' }); continue; }
      var texts = grid[r].filter(function (c) { return full(c) && c.k === 's'; }).map(function (c) { return fold(c.v); }), any = moneyCols.some(function (i) { return at(r, i); });
      var x = { r: r, who: nameless(show(at(r, who))) ? '' : show(at(r, who)), total: texts.some(function (t) { return TOTAL.test(t); }), totalish: texts.some(function (t) { return TOTALISH.test(t); }) };
      if (okd(r, 'totalish')) x.total = x.totalish = false; else if (at(r, num) && at(r, D.col)) { if (x.total) x.total = false; else x.totalish = false; } // a line with its own invoice number and date is an invoice, whatever its customer is called; one called just «Total» is asked about
      if (head >= 0 && grid[r].filter(function (c, i) { return full(c) && full(grid[head][i]) && fold(c.v) === fold(grid[head][i].v); }).length >= 2) { aside.push({ row: r, why: 'heading' }); continue; }
      if (!any && !x.total && !at(r, D.col)) { if (x.who || texts.length) aside.push({ row: r, why: 'nomoney', text: texts[0] }); if (x.who && !at(r, num)) heads.push({ r: r, who: x.who }); continue; }
      rows.push(x);
    }

    // 3. one decimal mark for the money columns, settled by the figures themselves or by the person
    var proof = { dot: 0, comma: 0 }, vague = null;
    rows.forEach(function (x) { moneyCols.forEach(function (i) { var c = at(x.r, i); if (!c || c.k !== 's') return; var m = money(c.v); if (!m) return; if (m.proves) proof[m.proves]++; else if (m.dot !== m.comma && !vague) vague = { row: x.r, text: show(c), dot: m.dot, comma: m.comma }; }); });
    var style = (proof.dot && !proof.comma ? 'dot' : proof.comma && !proof.dot ? 'comma' : null) || ans.style || null; // what the file proves comes before an answer kept from an earlier file
    if (vague && !style && !(proof.dot && proof.comma)) ask('style', vague);
    function amount(c, r, field) { // {v} or {bad: code}
      if (fixOf(r)[field] !== undefined) return { v: fixOf(r)[field] }; if (!c) return { v: null }; if (c.k === 'n') return { v: c.v }; if (c.k !== 's') return { bad: c.k === 'e' ? 'error' : 'nofigure' };
      var m = money(c.v); if (!m) return { bad: 'nofigure' }; var s = m.neg ? -1 : 1;
      if (m.dot === m.comma) return { v: s * m.dot, cur: m.cur }; if (m.proves) return { v: s * m[m.proves], cur: m.cur };
      if (!style || style === 'each') return { bad: style || (proof.dot && proof.comma) ? 'mixed' : 'wait', v: s * m.dot, other: s * m.comma }; var v = m[style];
      // a figure with three places after the mark is far more often thousands typed the other way round: it is never taken quietly
      return Math.abs(v) < Math.abs(m[style === 'dot' ? 'comma' : 'dot']) && !okd(r, 'three') && !(m.cur.length === 1 && THREE[m.cur[0]]) ? { bad: 'three', v: s * v, other: s * m[style === 'dot' ? 'comma' : 'dot'] } : { v: s * v, cur: m.cur };
    }

    // 4. one order of day and month for the date column, settled the same way
    var cells = rows.filter(function (x) { return !x.total && fixOf(x.r).date === undefined; }).map(function (x) { return { r: x.r, c: at(x.r, D.col) }; }).filter(function (x) { return x.c; });
    var texty = cells.filter(function (x) { return x.c.k === 's'; }).map(function (x) { return { r: x.r, d: dates(x.c.v), w: show(x.c) }; }).filter(function (x) { return x.d && !x.d.one; });
    var left = ['dmy', 'mdy', 'ymd'].filter(function (o) { return texty.length && texty.every(function (x) { return x.d[o]; }); });
    var differ = left.length > 1 ? texty.filter(function (x) { return left.some(function (o) { return x.d[o] !== x.d[left[0]]; }); })[0] : null, kept = ans.order[D.col], order = left.length && !differ ? left[0] : kept && kept !== 'each' && (!left.length || left.indexOf(kept) >= 0) ? kept : null;
    if (left.length > 1 && differ && !order && kept !== 'each') ask('order', { col: D.col, text: differ.w, row: differ.r, options: left.map(function (o) { return { v: o, date: differ.d[o] }; }) });
    // Excel set to the other order turns «05/11» into a date with the day and month swapped and leaves «13/05» as text: both in one column, or no day after the 12th anywhere, is reason enough to ask
    var real = cells.filter(function (x) { return x.c.k === 'd'; }), swapped = real.length && texty.every(function (x) { return +west(x.w).split(/[-/.\s]/)[0] > 12; }) && real.every(function (x) { return +x.c.v.slice(8) <= 12; });
    var turn = function (d) { return iso(+d.slice(0, 4), +d.slice(8), +d.slice(5, 7)); };
    if (swapped && ans.swap[D.col] === undefined) { var one = real.filter(function (x) { return turn(x.c.v) !== x.c.v; })[0]; if (one) ask('swap', { col: D.col, row: one.r, as: one.c.v, turned: turn(one.c.v) }); }
    function dated(c, r) {
      if (fixOf(r).date !== undefined) return { v: fixOf(r).date }; if (!c) return { bad: 'nodate' }; if (c.k === 'd') return swapped && ans.swap[D.col] === 'each' && turn(c.v) !== c.v ? { bad: 'twodates', options: [c.v, turn(c.v)] } : { v: swapped && ans.swap[D.col] ? turn(c.v) : c.v }; if (c.k !== 's') return { bad: 'baddate' };
      var d = dates(c.v); if (!d) return { bad: 'baddate' }; if (d.one) return { v: d.one }; var opts = [d.dmy, d.mdy, d.ymd].filter(function (x, i, l) { return x && l.indexOf(x) === i; });
      if (order) return d[order] ? { v: d[order] } : { bad: 'baddate' }; return opts.length === 1 ? { v: opts[0] } : { bad: left.length > 1 && kept !== 'each' ? 'wait' : 'twodates', options: opts };
    }
    /** A date of another column, only where the cell or the file's own proof settles it: used to check, never to decide. */
    function sure(c) { if (!c) return null; if (c.k === 'd') return swapped ? null : c.v; if (c.k !== 's') return null; var d = dates(c.v); if (!d) return null; if (d.one) return d.one; var o = [d.dmy, d.mdy, d.ymd].filter(function (x, i, l) { return x && l.indexOf(x) === i; }); return o.length === 1 ? o[0] : order && !kept ? d[order] || null : null; }

    // 5. an empty name under a name, a status that closes a line, a figure below zero, the same line twice
    var isLine = function (x) { return at(x.r, num) || at(x.r, D.col); }, nameAbove = function (r) { var a = null; rows.forEach(function (x) { if (x.r < r && x.who && !x.total && !x.totalish) a = { r: x.r, who: x.who }; }); heads.forEach(function (h) { if (h.r < r && (!a || h.r > a.r)) a = h; }); return a ? a.who : ''; };
    var blanks = rows.filter(function (x) { return !x.who && !x.total && !x.totalish && isLine(x) && nameAbove(x.r); });
    var fill = group('fill', blanks.map(function (x) { return x.r; }), blanks.length ? { above: nameAbove(blanks[0].r) } : {});
    var states = {}; if (status >= 0) rows.forEach(function (x) { if (!x.total) { var s = show(at(x.r, status)), k = fold(s); if (k) (states[k] = states[k] || { key: k, text: s, n: 0, closed: CLOSED.test(k) }).n++; } });
    var words = Object.keys(states).map(function (k) { return states[k]; }), wordy = words.length > 15; if (wordy) words = words.filter(function (w) { return w.closed; }); // a column of notes: only the words that mean paid or cancelled are asked about
    if (words.length && (!has('closed') || (ans.words && words.some(function (w) { return ans.words.indexOf(w.key) < 0; })))) ask('closed', { col: status, words: words, known: ans.closed || [], hold: words.filter(function (w) { return (ans.hold || []).indexOf(w.key) >= 0 || HELD.test(w.key); }).map(function (w) { return w.key; }) });
    // what kind of line each one is: an invoice, a credit, a payment that is already in the figures
    var kinds = {}, kindOf = function (r) { return type >= 0 ? fold(show(at(r, type))) : ''; }, types = ans.types || {}; if (type >= 0) rows.forEach(function (x) { var k = kindOf(x.r); if (k && !x.total) (kinds[k] = kinds[k] || { key: k, text: show(at(x.r, type)), n: 0, looks: CREDITED.test(k) ? 'credit' : 'owe' }).n++; });
    var kindList = Object.keys(kinds).map(function (k) { return kinds[k]; }); if (kindList.length && kindList.length <= 12 && kindList.some(function (k) { return !types[k.key]; })) ask('types', { col: type, words: kindList });

    blanks.forEach(function (x) { x.above = nameAbove(x.r); });
    var fieldOf = function (i) { return i === ans.owe.col ? 'amount' : i === less[0] ? 'paid' : 'c' + i; }, below = {}; // a column of payments written below zero throughout is still taken off
    less.forEach(function (i) { var l = rows.filter(function (x) { return !x.total; }).map(function (x) { return amount(at(x.r, i), x.r, fieldOf(i)).v; }).filter(function (v) { return v; }); below[i] = l.length > 0 && l.every(function (v) { return v < 0; }); });
    var colCurs = {}; if (curCol >= 0) rows.forEach(function (x) { if (!x.total) currencyOf(show(at(x.r, curCol))).forEach(function (c) { colCurs[c] = 1; }); }); colCurs = Object.keys(colCurs);
    var above = currencyOf(nameCol(ans.owe.col) ? nameCol(ans.owe.col).name : ''); if (above.length !== 1) { above = []; for (var t = 0; t < head; t++) (grid[t] || []).forEach(function (c) { if (full(c) && c.k === 's') currencyOf(c.v).forEach(function (k) { if (above.indexOf(k) < 0) above.push(k); }); }); if (above[0] === 'SAR') above = []; } var headCur = above.length === 1 ? above[0] : null; // «Amount (USD)», or the currency named in the title
    var run = {}; // the running sums the total rows are checked against
    rows.forEach(function (x) {
      var a = amount(at(x.r, ans.owe.col), x.r, 'amount'), off = less.map(function (i) { var m = amount(at(x.r, i), x.r, fieldOf(i)); if (below[i] && m.v) m = Object.assign({}, m, { v: -m.v, other: m.other ? -m.other : undefined }); m.col = i; return m; }), on = plus.map(function (i) { var m = amount(at(x.r, i), x.r, fieldOf(i)); m.col = i; return m; });
      a.col = ans.owe.col; var all1 = [a].concat(off, on), v = null; x.bad = all1.filter(function (m) { return m.bad; })[0] || null; if (!x.bad && all1.some(function (m) { return m.v !== null; })) v = back(cents(a.v || 0) - off.reduce(function (t, m) { return t + cents(m.v || 0); }, 0) + on.reduce(function (t, m) { return t + cents(m.v || 0); }, 0));
      if (fixOf(x.r).owed !== undefined) { v = fixOf(x.r).owed; x.bad = null; } x.v = v; x.raw = a.v; x.b = off.reduce(function (t, m) { return Math.min(t, m.v || 0); }, 0);
      x.kind = kinds[kindOf(x.r)] && kindList.length <= 12 ? types[kindOf(x.r)] || null : null; if (x.kind === 'credit' && v !== null) x.v = v = -Math.abs(v);
      var c = curCol >= 0 ? currencyOf(show(at(x.r, curCol))) : [], cur = c.length === 1 ? c[0] : (a.cur && a.cur.length === 1 ? a.cur[0] : null);
      if (curCol >= 0 && !c.length && /^[A-Za-z]{3}$/.test(show(at(x.r, curCol)))) cur = show(at(x.r, curCol)).toUpperCase(); x.clash = Boolean(c.length === 1 && a.cur && a.cur.length === 1 && a.cur[0] !== c[0]); var ct = curCol >= 0 ? show(at(x.r, curCol)) : ''; x.curBad = !cur && !fixOf(x.r).cur && (ct || colCurs.length > 1) ? (ct || '—') : ''; x.cur = fixOf(x.r).cur || cur || (colCurs.length === 1 ? colCurs[0] : (ans.cur !== 'each' && ans.cur) || headCur || 'SAR'); x.guess = !fixOf(x.r).cur && !cur && colCurs.length !== 1 && !headCur; if (x.guess && ans.cur === 'each') x.curBad = '—';
      if (x.total || x.totalish) return; if (v !== null) { run[x.cur] = (run[x.cur] || 0) + cents(v); }
      if (!x.who && x.above && fill(x.r) === true) { x.who = x.above; x.filled = true; }
    });
    // a total row says so by its word; one that only starts with the word (a customer may be called Total Trading) is set apart when it adds up, and asked about when it does not
    var sinceSub = 0, all = 0, totals = [];
    rows.forEach(function (x) {
      if (!x.total && !x.totalish) { if (!x.who && x.v !== null && !at(x.r, num) && all && (cents(x.v) === all || cents(x.v) === sinceSub) && all !== 0) { x.sum = true; aside.push({ row: x.r, why: 'adds', v: x.v }); return; } if (x.v !== null) { sinceSub += cents(x.v); all += cents(x.v); } return; }
      var eq = x.v !== null && (Math.abs(cents(x.v) - all) <= 10 || Math.abs(cents(x.v) - sinceSub) <= 10);
      if (x.total || (eq && x.v !== 0 && !at(x.r, D.col))) { x.sum = true; aside.push({ row: x.r, why: 'total', v: x.v }); if (x.v !== null) totals.push({ row: x.r, says: x.v, adds: back(Math.abs(cents(x.v) - all) <= Math.abs(cents(x.v) - sinceSub) ? all : sinceSub), ok: eq }); sinceSub = 0; }
      else { x.sum = true; P.push({ row: x.r, code: 'totalish', text: x.who || show(at(x.r, who)), v: x.v }); }
    });
    out.totals = totals;

    // 6. each line
    var sizes = rows.filter(function (x) { return !x.sum && x.v > 0; }).map(function (x) { return x.v; }).sort(function (a, b) { return a - b; }), mid = sizes[Math.floor(sizes.length / 2)] || 0, isClosed = function (x) { return status >= 0 && has('closed') && (ans.closed || []).indexOf(fold(show(at(x.r, status)))) >= 0; }, live = rows.filter(function (x) { return !x.sum && !isClosed(x) && x.kind !== 'skip'; }), under = live.filter(function (x) { return x.v !== null && x.v < 0 && x.kind !== 'credit'; });
    var neg = group('neg', under.map(function (x) { return x.r; }), { sum: back(under.reduce(function (a, x) { return a + cents(x.v); }, 0)) });
    // one name can be two customers. Any column that tells the lines of one name apart (a code, a branch, a mobile, a tax number, a city, whatever its heading) is shown
    // with that name's own values: asked by itself (the question «apart») when the column behaves like a customer's detail, and otherwise inside the question «rest»
    var mean = [who, num, status, type, curCol, D.col, termsCol].concat(moneyCols, C.due, C.issued, C.terms, C.late, C.paidon, C.paid, C.less, C.ages), idOf = function (r, i) { var t = show(at(r, i)); return (C.phone.indexOf(i) >= 0 && phoneOf(t)) || loose(t); }, apart = ans.apart || {}, splits = {}, forks = {};
    // who the customers are is settled once, from every line that names one, paid or not, and from the record (ans.record), before anything is left out by its balance
    var people = rows.filter(function (x) { return !x.sum && x.who && !fixOf(x.r).skip; }), record = (ans.record || []).map(function (p) { return { key: keyOf(p.who), who: p.who, tags: p.tags || {} }; }), traits = C.list.filter(function (c) { return mean.indexOf(c.i) < 0 && !(c.bill && ans.num !== -1) && c.role !== 'money' && !(C.anyDate.indexOf(c.i) >= 0); }).map(function (c) {
      var by = {}, owner = {}, shared = false, rowsOf = 0, n = {}; people.forEach(function (x) { var v = idOf(x.r, c.i), k = keyOf(x.who); if (!v) return; rowsOf++; n[v] = 1; (by[k] = by[k] || { who: x.who, n: 0, v: {} }).n++; (by[k].v[v] = by[k].v[v] || { key: v, text: show(at(x.r, c.i)), rows: [] }).rows.push(x.r); if (owner[v] === undefined) owner[v] = k; else if (owner[v] !== k) shared = true; });
      var names = Object.keys(by), two = names.filter(function (k) { return Object.keys(by[k].v).length > 1; }), one = names.filter(function (k) { return by[k].n > 1 && Object.keys(by[k].v).length === 1; }).length, h = fold(c.name), known = /^(code|phone|email)$/.test(c.role || '') || OWNED.test(' ' + h + ' '), distinct = Object.keys(n).length;
      two.forEach(function (k) { (splits[c.i] = splits[c.i] || []).push({ key: k, who: by[k].who, values: Object.keys(by[k].v).map(function (v) { return by[k].v[v]; }) }); });
      return { i: c.i, two: two, by: by, known: known, like: two.length > 0 && !DEAL.test(' ' + h + ' ') && (known || one >= two.length || (!shared && distinct < rowsOf)) };
    }).filter(function (t) { return t.two.length; }).sort(function (a, b) { return (b.known ? 1 : 0) - (a.known ? 1 : 0) || a.i - b.i; });
    // an answer kept from the last file holds for the names it was given for; a name it never covered is asked about
    if (ans.apartWho) { apart = Object.assign({}, apart); traits.forEach(function (t) { var knew = ans.apartWho[t.i]; if (knew && t.two.some(function (k) { return !knew[k]; })) delete apart[t.i]; }); } out.forked = traits.reduce(function (o, t) { o[t.i] = {}; splits[t.i].forEach(function (n) { o[t.i][n.key] = {}; n.values.forEach(function (v) { o[t.i][n.key][v.key] = v.text; }); }); return o; }, {});
    var valuesOf = function (k, i) { var l = ((splits[i] || []).filter(function (n) { return n.key === k; })[0] || { values: [] }).values.slice(), old = ((ans.apartWho || {})[i] || {})[k] || {}; Object.keys(old).forEach(function (v) { if (!l.some(function (x) { return x.key === v; })) l.push({ key: v, text: old[v], rows: [] }); }); record.forEach(function (p) { var t = p.key === k ? p.tags[fold((nameCol(i) || {}).name || '')] || {} : {}; Object.keys(t).forEach(function (v) { if (!l.some(function (x) { return x.key === v; })) l.push({ key: v, text: t[v], rows: [] }); }); }); return l; }; // the ones in this file, and the ones of that name met before
    // what tells customers apart goes with each line, by its heading, so the next month's file knows them even when only one of two of a name is left in it
    var headed = function (test) { return C.list.filter(function (c) { return test(apart[c.i]); }).map(function (c) { return fold(c.name); }); }, telltale = C.list.filter(function (c) { return apart[c.i] !== 'same' && (apart[c.i] === 'split' || apart[c.i] === 'each' || (mean.indexOf(c.i) < 0 && !c.bill && c.role !== 'money' && C.anyDate.indexOf(c.i) < 0 && !DEAL.test(' ' + fold(c.name) + ' ') && (/^(code|phone|email)$/.test(c.role || '') || OWNED.test(' ' + fold(c.name) + ' ') || !splits[c.i]))); });
    out.split = headed(function (a) { return a === 'split' || a === 'each'; }); out.flat = headed(function (a) { return a === 'same'; }).concat(C.list.filter(function (c) { return splits[c.i] && !apart[c.i] && telltale.indexOf(c) < 0; }).map(function (c) { return fold(c.name); })); var tagsOf = function (r) { return telltale.reduce(function (o, c) { var t = show(at(r, c.i)), k = valOf(r, c.i); if (k && k !== '~') o[fold(c.name)] = { k: k, t: t || (valuesOf(keyOf(grid[r] && show(at(r, who)) || ''), c.i).filter(function (v) { return v.key === k; })[0] || { text: k }).text }; return o; }, {}); };
    var fresh = traits.filter(function (t) { return t.like && !has2(apart, t.i); }), both = {}; traits.forEach(function (t) { t.two.forEach(function (k) { if (t.like || has2(apart, t.i)) (forks[k] = forks[k] || []).push(t.i); }); });
    if (fresh.length) { // one question for all such columns, since two columns can differ for the same name and only the person knows which of them means another customer
      fresh.forEach(function (t) { splits[t.i].forEach(function (n) { (both[n.key] = both[n.key] || { key: n.key, who: n.who, by: [] }).by.push({ col: t.i, values: n.values }); }); });
      ask('apart', { cols: fresh.map(function (t) { return t.i; }), names: Object.keys(both).map(function (k) { return both[k]; }) });
    }
    var told = function (k, c) { var cut = cutBy(k), of = {}; return cut.length > 0 && people.every(function (x) { if (keyOf(x.who) !== k) return true; var g = cut.map(function (i) { return valOf(x.r, i); }).join('#'), v = idOf(x.r, c); if (!v) return true; if (of[g] === undefined) of[g] = v; return of[g] === v; }); }; // already told apart by a chosen column
    var cutBy = function (k) { return (forks[k] || []).filter(function (i) { return apart[i] === 'split' || apart[i] === 'each'; }); }, raw = function (r, i) { var w = typed(r).whose; return w && has2(w, i) ? w[i] : idOf(r, i); }, valOf = function (r, i) { return raw(r, i) || (gaps(r).fill || {})[i] || ''; };
    // a line that lacks what tells the customers of its name apart: filled in only where its own code (or the person's answer) leaves one of them, and asked about otherwise
    var gap = {}, nameOf = function (r) { return keyOf(typed(r).who || (rows.filter(function (x) { return x.r === r; })[0] || {}).who || ''); }, gaps = function (r) {
      if (gap[r]) return gap[r]; var k = nameOf(r), cut = cutBy(k), had = cut.map(function (i) { return raw(r, i); }), none = cut.filter(function (i, n) { return !had[n]; }); if (!none.length) return gap[r] = {};
      if (none.length === cut.length) return gap[r] = { ask: cut[0], values: valuesOf(k, cut[0]) };
      var known = people.filter(function (x) { return x.r !== r && nameOf(x.r) === k; }).map(function (x) { return cut.map(function (i) { return raw(x.r, i); }); }).concat(record.filter(function (p) { return p.key === k; }).map(function (p) { return cut.map(function (i) { return Object.keys(p.tags[fold((nameCol(i) || {}).name || '')] || {})[0] || ''; }); })).filter(function (t) { return t.every(Boolean); }), fits = known.filter(function (t) { return t.every(function (v, n) { return !had[n] || had[n] === v; }); }), told = Object.keys(typed(r).whose || {}).length > 0, code = told || cut.some(function (i, n) { return had[n] && CODES.test(' ' + fold((nameCol(i) || {}).name || '') + ' '); }), one = fits.length && fits.every(function (t) { return t.join('#') === fits[0].join('#'); });
      if (one && code) { var o = {}; cut.forEach(function (i, n) { if (!had[n]) o[i] = fits[0][n]; }); return gap[r] = { fill: o }; }
      if (told && !fits.length) return gap[r] = {}; var at0 = cut.indexOf(none[0]), l = valuesOf(k, none[0]), some = l.filter(function (v) { return fits.some(function (t) { return t[at0] === v.key; }); }); if (code && !fits.length) return gap[r] = {};
      return gap[r] = { ask: none[0], values: some.length ? some : l };
    };
    // a code typed where a name is asked for picks the customer who has it; it never makes a customer called by the code
    var typedAs = {}, typed = function (r) {
      var f = fixOf(r); if (!f.who) return f; if (typedAs[r]) return typedAs[r]; var k = keyOf(f.who), own = keyOf(((rows.filter(function (x) { return x.r === r; })[0]) || {}).who || ''), hits = [], hit = function (who, i, v) { if (!hits.some(function (h) { return h.i === i && keyOf(h.who) === keyOf(who); })) hits.push({ who: who, i: i, v: v }); };
      if (!people.some(function (x) { return keyOf(x.who) === k; }) && !record.some(function (p) { return p.key === k; })) telltale.forEach(function (c) { var v = (C.phone.indexOf(c.i) >= 0 && phoneOf(f.who)) || loose(f.who); people.forEach(function (x) { if (idOf(x.r, c.i) === v) hit(x.who, c.i, v); }); record.forEach(function (p) { if ((p.tags[fold(c.name)] || {})[v]) hit(p.who, c.i, v); }); });
      var h = hits.filter(function (h) { return keyOf(h.who) === own; })[0] || hits[0], o = {}; if (h && keyOf(h.who) !== own && hits.some(function (x) { return keyOf(x.who) !== keyOf(h.who); })) return typedAs[r] = Object.assign({}, f, { who: undefined }); /* a code that two names carry settles nothing */ if (h) o[h.i] = h.v; return typedAs[r] = h ? Object.assign({}, f, { who: h.who, whose: Object.assign({}, f.whose, o) }) : f;
    };
    var keyFor = function (x) { var k = keyOf(x.who); return cutBy(k).reduce(function (t, i) { return t + '#' + valOf(x.r, i); }, k); };
    // payment days, line by line where the sheet or the person says so
    var termWords = {}, noDays = {}, lineOf = function (x) { return !x.sum && x.v !== 0 && !isClosed(x) && x.kind !== 'skip' && !(x.v < 0); };
    function days(x) {
      if (fixOf(x.r).terms >= 0) return { v: fixOf(x.r).terms }; if (terms === null) return { bad: 'wait' }; if (terms >= 0) return { v: terms }; if (terms === 'each') return { bad: 'terms' };
      if (terms === 'who') { var k = keyFor(x), by = ans.termsBy || {}; return by[k] >= 0 ? { v: by[k] } : by[k] === 'each' ? { bad: 'terms' } : { bad: 'wait' }; }
      var c = at(x.r, termsCol), n = termDays(c), w = c ? fold(c.w || c.v) : ''; if (n !== null) return { v: n }; if (!c) return { bad: 'terms', text: '' }; var a = (ans.termWords || {})[w]; return a >= 0 ? { v: a } : { bad: a === 'each' || c.k !== 's' ? 'terms' : 'wait', text: show(c) };
    }
    if (terms === 'col') { rows.filter(lineOf).forEach(function (x) { var c = at(x.r, termsCol); if (days(x).bad === 'wait') { var w = fold(c.w || c.v); (termWords[w] = termWords[w] || { key: w, text: show(c), n: 0 }).n++; } }); if (Object.keys(termWords).length) ask('termword', { col: termsCol, words: Object.keys(termWords).map(function (k) { return termWords[k]; }) }); }
    if (terms === 'who') { rows.filter(lineOf).forEach(function (x) { if (x.who && days(x).bad === 'wait') noDays[keyFor(x)] = x.who; }); if (Object.keys(noDays).length) ask('termsby', { names: Object.keys(noDays).map(function (k) { return { key: k, who: noDays[k] }; }) }); }
    function lateDue(r) { var c = at(r, D.col), m = c && c.k === 's' ? /^(\d{1,4})(?: ?(?:days?|يوم|يوما|ايام))?$/.exec(fold(c.v)) : null, n = c && c.k === 'n' ? c.v : m ? +m[1] : null; return !D.asof ? { bad: 'wait' } : n > 0 && n === Math.round(n) ? { v: addDays(D.asof, -n) } : { bad: 'nodate' }; }
    function other(x) { if (D.kind !== 'due' || C.issued.length !== 1 || C.terms.length !== 1) return undefined; var d = sure(at(x.r, C.issued[0])), n = termDays(at(x.r, C.terms[0])); return d && n !== null ? [addDays(d, n)] : undefined; }
    // the due date written beside an invoice date and payment days that give another day
    var versus = {}, agrees = 0; if (D.kind === 'due') live.forEach(function (x) { if (!lineOf(x) || fixOf(x.r).due) return; var o = other(x), d = dated(at(x.r, D.col), x.r).v; if (!o || !d) return; if (o[0] === d) agrees++; else versus[x.r] = o[0]; });
    var vsRows = Object.keys(versus).map(Number), duevs = group('duevs', vsRows, vsRows.length ? { due: dated(at(vsRows[0], D.col), vsRows[0]).v, date: versus[vsRows[0]] } : {});
    // a payment date on a line the sheet still counts as owed; a line called partly paid with nothing taken off
    var paidRows = paidon >= 0 && !less.length ? live.filter(function (x) { return x.v > 0 && at(x.r, paidon) && /\d/.test(show(at(x.r, paidon))); }).map(function (x) { return x.r; }) : [], paidFor = group('paidon', paidRows, { col: paidon });
    var partly = function (x) { return status >= 0 && x.v > 0 && !less.length && !wordy && PARTLY.test(fold(show(at(x.r, status)))) && !BALANCE.test(fold((nameCol(ans.owe.col) || {}).name || '')); };

    // every other column: proven by the sheet's own sums, or named to the person before any figure is shown
    var used = [who, num, D.col, status, type, phone, email, curCol, termsCol >= 0 && terms === 'col' ? termsCol : -1].concat(moneyCols, C.code, Object.keys(apart).filter(function (i) { return apart[i] === 'split' || apart[i] === 'each'; }).map(Number)), waits = rows.some(function (x) { return x.bad && x.bad.bad === 'wait'; }), proven = {};
    var spare = C.list.filter(function (c) { return used.indexOf(c.i) < 0; }), val = function (r, i) { var c = at(r, i); if (!c) return 0; var m = amount(c, r, 'none'); return m.bad || m.v === null ? NaN : cents(m.v); }, lines = rows.filter(function (x) { return !x.sum && !x.bad && x.v !== null && fixOf(x.r).owed === undefined && x.kind !== 'credit'; });
    var same = function (f, g) { var some = false; return lines.length > 0 && lines.every(function (x) { var a = f(x), b = g(x); if (a || b) some = true; return Math.abs(a - b) <= 10; }) && some; }, net = function (x) { return cents(x.v); }, colV = function (i) { return function (x) { return val(x.r, i); }; }, isLess = function (i) { return C.paid.indexOf(i) >= 0 || C.less.indexOf(i) >= 0; };
    var ages = C.ages.filter(function (i) { return used.indexOf(i) < 0; }); if (ages.length > 1 && same(net, function (x) { return ages.reduce(function (t, i) { return t + val(x.r, i); }, 0); })) ages.forEach(function (i) { proven[i] = 'ages'; });
    var free = C.money.filter(function (i) { return used.indexOf(i) < 0 && !proven[i]; }).slice(0, 8), minus = free.filter(isLess), tops = free.filter(function (i) { return !isLess(i); });
    [net].concat(ans.owe.minus === undefined || !less.length ? [] : [colV(ans.owe.col)]).forEach(function (t) {
      tops.forEach(function (i) { if (same(t, colV(i))) proven[i] = 'same'; });
      if (t === net) tops.forEach(function (i) { for (var b = 1; b < 1 << minus.length; b++) { var S = minus.filter(function (m, k) { return b >> k & 1; }); if (S.every(function (m) { return lines.some(function (x) { return val(x.r, m); }); }) && same(t, function (x) { return val(x.r, i) - S.reduce(function (a, m) { return a + Math.abs(val(x.r, m)); }, 0); })) { proven[i] = 'sum'; S.forEach(function (m) { proven[m] = 'sum'; }); } } }); // left = invoice − paid − credits
    });
    [net, colV(ans.owe.col)].concat(tops.filter(function (i) { return proven[i]; }).map(colV)).forEach(function (t) { tops.forEach(function (i) { if (proven[i]) return; tops.forEach(function (j) { if (j > i && !BALANCE.test(fold(nameCol(i).name)) && !BALANCE.test(fold(nameCol(j).name)) && same(t, function (x) { return val(x.r, i) + val(x.r, j); })) proven[i] = proven[j] = 'sum'; }); [1.15, 1.05].forEach(function (k) { if (same(t, function (x) { return Math.round(val(x.r, i) * k / 10) * 10; })) proven[i] = 'vat'; }); }); }); // before VAT + VAT
    if (D.kind === 'due' && C.issued.length === 1 && C.terms.length === 1 && agrees) proven[C.issued[0]] = proven[C.terms[0]] = 'checks';
    if (D.kind === 'due' && C.issued.length === 1 && lines.length && lines.every(function (x) { return !at(x.r, C.issued[0]) || sure(at(x.r, C.issued[0])) || (at(x.r, C.issued[0]).k !== 'n' && dates(at(x.r, C.issued[0]).w)); })) proven[C.issued[0]] = 'checks';
    if (paidon >= 0) proven[paidon] = 'checks'; if (C.late.length === 1 && D.kind !== 'late') { // days late, counted from one report day, bear the due dates out
      var asof = {}, odd = [], first = null; lines.forEach(function (x) { var c = at(x.r, C.late[0]), n = c && c.k === 'n' ? c.v : c ? parseInt(fold(c.v), 10) : NaN, d = fixOf(x.r).due || dated(at(x.r, D.col), x.r).v, t = D.kind === 'issued' && !fixOf(x.r).due ? days(x).v : 0; if (!(n > 0) || !d || t === undefined) return; if (D.kind === 'due' && versus[x.r] && duevs(x.r) === 'terms') d = versus[x.r]; var k = addDays(d, t + n); asof[k] = (asof[k] || []).concat(x.r); });
      var ends = Object.keys(asof).sort(function (a, b) { return asof[b].length - asof[a].length; }); if (ends.length === 1) proven[C.late[0]] = 'checks'; else ends.slice(1).forEach(function (k) { odd = odd.concat(asof[k]); }); out.odd = odd; }
    var serial = function (c) { return rows.filter(function (x) { return at(x.r, c.i); }).every(function (x, k) { return +west(show(at(x.r, c.i))) === k + 1; }); };
    running.forEach(function (i) { proven[i] = 'running'; });
    spare.forEach(function (c) { if (c.role !== 'less' && c.role !== 'paid' && c.n && serial(c)) proven[c.i] = 'count'; if (C.money.indexOf(c.i) >= 0 && !proven[c.i] && lines.length && lines.every(function (x) { return val(x.r, c.i) === 0; })) proven[c.i] = 'zero'; });
    out.spare = spare.map(function (c) { return { i: c.i, name: c.name, show: c.show, why: proven[c.i] || 'named', money: C.money.indexOf(c.i) >= 0, date: C.anyDate.indexOf(c.i) >= 0, days: c.role === 'terms', late: C.late.indexOf(c.i) >= 0 ? out.odd || [] : null, splits: mean.indexOf(c.i) < 0 ? (splits[c.i] || []).filter(function (n) { return !told(n.key, c.i); }) : [], text: C.text.indexOf(c.i) >= 0 }; });
    // a column agreed for the last file that now tells one name's lines apart is named again
    var asking = Q.filter(function (q) { return q.id === 'apart'; }), unsaid = out.spare.filter(function (c) { return c.why === 'named' && !asking.some(function (q) { return q.cols.indexOf(c.i) >= 0; }) && ((ans.rest || []).indexOf(c.i) < 0 || (ans.restWho && c.splits.some(function (n) { return (ans.restWho[c.i] || []).indexOf(n.key) < 0; }))); }); if (unsaid.length && !waits) { ask('rest', { cols: unsaid }); Q.unshift(Q.pop()); } asking.reverse().forEach(function (q) { Q.splice(Q.indexOf(q), 1); Q.unshift(q); });
    var noteCols = spare.filter(function (c) { return C.text.indexOf(c.i) >= 0 && !proven[c.i]; }).map(function (c) { return c.i; }).concat(wordy ? [status] : []), notesOf = function (r) { return noteCols.map(function (i) { return show(at(r, i)); }).filter(function (t) { return SIGNAL.test(fold(t)); }).join(' · '); };
    var noted = noteCols.length ? live.filter(function (x) { return x.v !== null && x.v > 0 && notesOf(x.r); }).map(function (x) { return x.r; }) : []; group('notes', noted, noted.length ? { text: notesOf(noted[0]) } : {});
    var twice = {}, dups = [];
    var settled = []; rows.forEach(function (x) {
      if (x.sum) return; var bads = [], shut = function (why) { aside.push({ row: x.r, why: why, v: x.v }); if (x.who) settled.push({ row: x.r, who: x.who, loose: gaps(x.r).ask !== undefined, key: gaps(x.r).ask !== undefined ? keyOf(x.who) : keyFor(x), tags: tagsOf(x.r), num: show(at(x.r, num)), cur: x.cur, v: x.v || undefined, due: D.kind === 'due' ? dated(at(x.r, D.col), x.r).v || null : null, off: status >= 0 && /cancel|void|write|ملغ|الغ|معدوم/.test(fold(show(at(x.r, status)))) }); }, say = function (code, more) { bads.push(Object.assign({ row: x.r, code: code }, more || {})); };
      if (isClosed(x)) { shut('closed'); return; } if (x.kind === 'skip') { aside.push({ row: x.r, why: 'type', v: x.v }); return; }
      if (paidFor(x.r) === 'skip') { shut('paidon'); return; }
      if (x.bad && x.bad.bad !== 'wait') say(x.bad.bad, { text: show(at(x.r, x.bad.col)), v: x.bad.v, other: x.bad.other, field: fieldOf(x.bad.col), col: x.bad.col }); else if (!x.bad && x.v === null) say('nofigure', { text: '' });
      if (x.clash && !fixOf(x.r).cur) say('clash', {}); if (x.curBad) say('cur', { text: x.curBad });
      if (!x.bad && x.b < 0 && x.v !== null && !(x.v < 0) && !okd(x.r, 'paidminus')) say('paidminus', { v: x.b });
      if (!x.bad && x.v === 0) { shut('zero'); return; }
      if (!x.bad && x.v < 0 && less.length && x.raw > 0 && x.kind !== 'credit' && !okd(x.r, 'over')) say('over', { v: x.v });
      if (partly(x) && !okd(x.r, 'partly') && fixOf(x.r).owed === undefined) say('partly', { text: show(at(x.r, status)), v: x.v });
      if (x.v !== null && x.v < 0 && x.kind !== 'credit' && neg(x.r) === 'skip') { aside.push({ row: x.r, why: 'credit', v: x.v }); return; }
      if (typed(x.r).who) x.who = typed(x.r).who; if (!x.who && !(x.above && fill(x.r) === undefined)) say('noname', {}); if (gaps(x.r).ask !== undefined) say('whose', { col: gaps(x.r).ask, values: gaps(x.r).values, num: show(at(x.r, num)), v: x.v });
      if (mid && x.v > 0 && sizes.length >= 5 && x.v < mid / 300 && !okd(x.r, 'tiny')) say('tiny', { v: x.v });
      var credit = x.v !== null && x.v < 0, d = fixOf(x.r).due ? { v: fixOf(x.r).due } : D.kind === 'late' ? lateDue(x.r) : dated(at(x.r, D.col), x.r), due = d.v || null, from = D.kind === 'issued' && !fixOf(x.r).due ? due : null;
      if (d.bad && d.bad !== 'wait' && !(credit && d.bad === 'nodate')) say(d.bad, { text: show(at(x.r, D.col)), options: d.options || other(x) });
      if (from) { var td = days(x); due = td.v === undefined ? null : addDays(from, td.v); if (td.bad && td.bad !== 'wait' && !credit) say(td.bad, { text: td.text, date: from }); }
      if (D.kind === 'due' && due && versus[x.r]) { var vs = duevs(x.r); if (vs === 'terms') due = versus[x.r]; }
      if (D.kind === 'due' && due && !fixOf(x.r).due && C.issued.length === 1 && !okd(x.r, 'before')) { var made = sure(at(x.r, C.issued[0])); if (made && due < made) say('before', { date: due, made: made }); }
      if (due && today && (due < addDays(today, -3650) || due > addDays(today, 1100)) && !okd(x.r, 'far')) say('far', { date: due });
      var n = show(at(x.r, num)), it = { row: x.r, who: x.who, key: keyFor(x), tags: tagsOf(x.r), num: n, v: x.v, cur: x.cur, due: due, issued: D.kind === 'issued' && d.v ? d.v : null, credit: credit, note: x.kind === 'credit' || undefined, phone: phoneOf(show(at(x.r, phone))), email: emailOf(show(at(x.r, email))), filled: Boolean(x.filled), hold: status >= 0 && (ans.hold || []).indexOf(fold(show(at(x.r, status)))) >= 0, days: from ? days(x).v : undefined }; if (x.guess) out.guess = (out.guess || 0) + 1;
      { var k = [it.key, fold(n), it.v, it.cur, it.due].join('|'); if (twice[k] !== undefined) { dups.push({ row: x.r, of: twice[k] }); it.dup = true; } else twice[k] = x.r; }
      if (bads.length) { bads.forEach(function (b) { b.who = x.who; b.num = n; P.push(b); }); return; } items.push(it);
    });
    var seenNum = {}, parts = []; items.forEach(function (i) { if (!i.num) return; var k = fold(i.num); (seenNum[k] = seenNum[k] || []).push(i); }); Object.keys(seenNum).forEach(function (k) { var l = seenNum[k].filter(function (i) { return !i.dup; }); if (l.length > 1 && l.every(function (i) { return i.key === l[0].key; }) && l.filter(function (i) { return !i.credit; }).length < 2) return; /* one invoice and what was paid of it */ if (l.length > 1) (l.every(function (i) { return i.key === l[0].key; }) ? parts : out.notes).push({ code: 'shared', num: l[0].num, who: l[0].who, lines: l.map(function (i) { return { row: i.row, v: i.v, cur: i.cur, due: i.due }; }) }); });
    if (parts.length && ans.parts !== 'all') ask('parts', { list: parts });
    var dup = group('dup', dups.map(function (d) { return d.row; }), { pairs: dups });
    items.filter(function (i) { return i.dup && dup(i.row) === 'one'; }).forEach(function (i) { items.splice(items.indexOf(i), 1); aside.push({ row: i.row, why: 'dup', v: i.v }); });

    P.push.apply(P, each.filter(function (e) { return !fixOf(e.row).skip && !aside.some(function (a) { return a.row === e.row; }); }).map(function (e) { var x = rows.filter(function (y) { return y.r === e.row; })[0]; return Object.assign(e, { who: x.who || x.above, above: x.above, num: show(at(e.row, num)), v: x.v, text: e.code === 'notes' ? notesOf(e.row) : show(at(e.row, paidon)), of: (dups.filter(function (d) { return d.row === e.row; })[0] || {}).of, date: versus[e.row], due: D.kind === 'due' ? dated(at(e.row, D.col), e.row).v : null }); }));
    // 7. two spellings that may be one customer: asked, never joined by itself
    var names = {}, marks = C.list.filter(function (c) { return C.code.concat(C.phone, C.email).indexOf(c.i) >= 0 || (mean.indexOf(c.i) < 0 && !DEAL.test(' ' + fold(c.name) + ' ') && c.role !== 'money' && C.anyDate.indexOf(c.i) < 0); }).map(function (c) { return c.i; }), holders = {};
    items.forEach(function (i) { var n = names[i.key] = names[i.key] || { key: i.key, who: i.who, row: i.row, ids: {}, mark: cutBy(keyOf(i.who)).filter(function (c) { return apart[c] === 'split' || apart[c] === 'each'; }).map(function (c) { var v = valOf(i.row, c), w = valuesOf(keyOf(i.who), c).filter(function (y) { return y.key === v; })[0]; return w ? w.text : ''; }).filter(Boolean).join('، ') }; marks.forEach(function (c) { var v = valOf(i.row, c); if (v) { (n.ids[c] = n.ids[c] || {})[v] = show(at(i.row, c)) || v; ((holders[c] = holders[c] || {})[v] = holders[c][v] || {})[i.key] = 1; } }); }); var ks = Object.keys(names), pairs = [];
    var held = function (c, v) { return Object.keys(holders[c][v]).length; }, telling = {}; marks.forEach(function (c) { var vs = Object.keys(holders[c] || {}); telling[c] = vs.length > 1 && ks.every(function (k) { return !names[k].ids[c] || Object.keys(names[k].ids[c]).length === 1; }) && vs.length >= ks.filter(function (k) { return names[k].ids[c]; }).length - 1 && vs.every(function (v) { return /\d/.test(v); }); }); // a code of the customer's, by how it behaves
    var alike = function (a, b) {
      if (a.key.split('#')[0] === b.key.split('#')[0]) { var A = a.key.split('#'), B = b.key.split('#'); return !cutBy(A[0]).some(function (i, n) { return apart[i] === 'split' && A[n + 1] && B[n + 1] && A[n + 1] !== B[n + 1]; }); } // a detail left empty settles nothing: asked
      return (loose(a.who) && loose(a.who) === loose(b.who)) || close(a.who, b.who) || marks.some(function (c) { return (C.code.indexOf(c) >= 0 || C.phone.indexOf(c) >= 0 || C.email.indexOf(c) >= 0 || telling[c]) && a.ids[c] && b.ids[c] && Object.keys(a.ids[c]).some(function (v) { return b.ids[c][v] && held(c, v) === 2 && ks.length > 2 || (b.ids[c][v] && C.code.indexOf(c) >= 0 && !(ks.length > 2 && held(c, v) === ks.length)); }); });
    };
    var tell = function (a, b) { // the detail in which the two differ is said beside each name
      var c = marks.filter(function (c) { return a.ids[c] && b.ids[c] && (C.code.indexOf(c) >= 0 || (forks[a.key.split('#')[0]] || []).indexOf(c) >= 0 || telling[c]) && !Object.keys(a.ids[c]).some(function (v) { return b.ids[c][v]; }); })[0], text = function (n) { return c === undefined ? n.who : n.who + ' (' + Object.keys(n.ids[c]).slice(0, 3).map(function (v) { return n.ids[c][v]; }).join('، ') + ')'; }; return { a: text(a), b: text(b) };
    };
    for (var i = 0; i < ks.length && ks.length <= 400; i++) for (var j = i + 1; j < ks.length; j++) if (alike(names[ks[i]], names[ks[j]])) { var id = [ks[i], ks[j]].sort().join('|'); if (ans.same[id] === undefined) pairs.push(Object.assign({ id: id, rows: [names[ks[i]].row, names[ks[j]].row] }, tell(names[ks[i]], names[ks[j]]))); }
    if (pairs.length) ask('same', { pairs: pairs.slice(0, 30), more: Math.max(0, pairs.length - 30) });
    var to = {}; Object.keys(ans.same).forEach(function (id) { if (!ans.same[id]) return; var p = id.split('|'), a = rootOf(to, p[0]), b = rootOf(to, p[1]); if (a !== b) to[b] = a; });
    items.forEach(function (i) { var k = rootOf(to, i.key); if (k !== i.key && names[k]) i.who = names[k].who; i.key = k; }); settled.forEach(function (i) { i.key = rootOf(to, i.key); }); out.settled = settled; var twins = {}; items.forEach(function (i) { var n = keyOf(i.who); (twins[n] = twins[n] || {})[i.key] = 1; }); items.forEach(function (i) { if (names[i.key] && names[i.key].mark && Object.keys(twins[keyOf(i.who)]).length > 1) i.mark = names[i.key].mark; });

    // 8. what was read, to be confirmed: a sum for each currency, never added together
    var by = {}; items.forEach(function (i) { var s = by[i.cur] = by[i.cur] || { cur: i.cur, n: 0, c: 0, credits: 0, onto: 0, who: {} }; s.n++; s.c += cents(i.v); if (i.credit) { s.credits += cents(i.v); if (i.num && items.some(function (o) { return !o.credit && o.key === i.key && o.cur === i.cur && fold(o.num) === fold(i.num); })) s.onto += cents(i.v); } s.who[i.key] = 1; });
    out.sums = Object.keys(by).sort().map(function (k) { return { cur: k, n: by[k].n, sum: back(by[k].c), credits: back(by[k].credits), onto: back(by[k].onto), who: Object.keys(by[k].who).length }; });
    var off = totals.filter(function (t) { return !t.ok && (ans.totals || []).indexOf(t.row) < 0; }); if (off.length && !P.length && !Q.length) ask('total', { list: off });
    P.sort(function (a, b) { return a.row - b.row; }); aside.sort(function (a, b) { return a.row - b.row; });
    out.ready = !Q.length && !P.length && items.length > 0; return out;
  }
  var CODES = / (code|id|ids|no|number|ref|reference|account|acct|vat|tax|cr|mobile|phone|email|كود|رمز|رقم|معرف|حساب|مرجع|هويه|الهويه|الضريبي|السجل|جوال|الجوال|بريد|البريد) /; // a column that names one customer by itself
  function rootOf(to, k) { var n = 0; while (to[k] && n++ < 50) k = to[k]; return k; }
  var FILL = /\b(co|company|est|establishment|ltd|llc|limited|trading|for|the|al|and)\b/g, FILLAR = /(^| )(شركه|موسسه|مؤسسه|مجموعه|مكتب|مصنع|المحدوده|للتجاره|التجاريه|و)(?= |$)/g;
  /** The bones of a name: company words and «al» gone, joined or not; an Arabic spelling and an English one meet in their consonants. */
  function bare(n) { return fold(n).replace(FILL, ' ').replace(FILLAR, ' ').split(' ').map(function (w) { return w.replace(/^(al|el)(?=[a-z]{3})/, '').replace(/^ال(?=[ء-ي]{3})/, ''); }).filter(Boolean); }
  var SOUND = { 'ب': 'b', 'ت': 't', 'ث': 't', 'ج': 'j', 'ح': 'h', 'خ': 'k', 'د': 'd', 'ذ': 'd', 'ر': 'r', 'ز': 'z', 'س': 's', 'ش': 's', 'ص': 's', 'ض': 'd', 'ط': 't', 'ظ': 'z', 'ع': '', 'غ': 'g', 'ف': 'f', 'ق': 'k', 'ك': 'k', 'ل': 'l', 'م': 'm', 'ن': 'n', 'ه': 'h', 'و': 'w', 'ي': '', 'ا': '', 'ء': '', 'ئ': '', 'ؤ': '' };
  function bones(w) { return /[ء-ي]/.test(w) ? w.replace(/(.{2})ه$/, '$1').replace(/[ء-ي]/g, function (c) { return SOUND[c] || ''; }).replace(/(.)\1/g, '$1') : w.replace(/ah$/, 'a').replace(/kh/g, 'k').replace(/sh|ch/g, 's').replace(/th/g, 't').replace(/dh/g, 'd').replace(/gh/g, 'g').replace(/ph/g, 'f').replace(/[cq]/g, 'k').replace(/p/g, 'b').replace(/v/g, 'f').replace(/ou|oo|u(?=[aeiou])/g, 'w').replace(/[aeiouy]/g, '').replace(/(.)\1/g, '$1'); }
  function close(a, b) { // the same name but for a company word, a branch added at the end, a letter or two, or the other alphabet
    var p = bare(a), q = bare(b), X = p.join(''), Y = q.join(''), ar = /[ء-ي]/; if (X && X === Y) return true; if (!X || !Y) return false;
    if (ar.test(X) !== ar.test(Y)) { var m = p.map(bones).filter(Boolean), n = q.map(bones).filter(Boolean), M = m.join(''), N = n.join(''), U = M.replace(/w/g, ''); return (M.length >= 2 && M === N) || (U.length >= 3 && U === N.replace(/w/g, '')) || (m[0] === n[0] && m[0].length >= 2); }
    var s = p.length <= q.length ? p : q, l = s === p ? q : p; if (s.join('').length >= 4 && s.length < l.length && s.every(function (w, i) { return w === l[i]; })) return true;
    var k = Math.max(X.length, Y.length) >= 10 ? 2 : 1; if (X.length < 5 || Y.length < 5 || Math.abs(X.length - Y.length) > k || X.replace(/\D/g, '') !== Y.replace(/\D/g, '')) return false; return apart(X, Y) <= k;
  }
  function apart(a, b) { // letters added, dropped, changed or two swapped
    var d = [], i, j; for (i = 0; i <= a.length; i++) { d[i] = [i]; for (j = 1; j <= b.length; j++) d[i][j] = i ? 0 : j; }
    for (i = 1; i <= a.length; i++) for (j = 1; j <= b.length; j++) { var c = a[i - 1] === b[j - 1] ? 0 : 1; d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1); }
    return d[a.length][b.length];
  }
  function phoneOf(s) { var d = west(s).replace(/[^\d+]/g, '').replace(/^\+/, '').replace(/^00/, '').replace(/\D/g, ''); if (/^0?5\d{8}$/.test(d)) d = '966' + d.replace(/^0/, ''); return d.length >= 10 && d.length <= 15 && d[0] !== '0' ? d : null; }
  function emailOf(s) { s = west(s).trim(); return /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(s) ? s : null; }
  function addDays(d, n) { var x = new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5); return x.getUTCFullYear() + '-' + pad(x.getUTCMonth() + 1) + '-' + pad(x.getUTCDate()); }

  /** Delimited text to a grid of text cells. */
  function delimited(text) {
    var t = text.replace(/^\ufeff/, '').replace(/^sep=.\r?\n/i, ''), line = t.split(/\r?\n/).filter(function (l) { return l.trim(); }).slice(0, 5).join('\n'), count = function (c) { return line.replace(/"[^"]*"/g, '').split(c).length; }, sep = ['\t', ';', ',', '|'].sort(function (a, b) { return count(b) - count(a); })[0];
    if (count('\t') > 1) sep = '\t'; var rows = [], row = [], f = '', q = false;
    for (var i = 0; i < t.length; i++) { var c = t[i]; if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; } else if (c === '"' && !f) q = true; else if (c === sep) { row.push(f); f = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; } else f += c; }
    if (f || row.length) { row.push(f); rows.push(row); } return rows.map(function (r) { return r.map(function (v) { v = v.trim(); return v ? { k: 's', v: v, w: v } : { k: '', v: '', w: '' }; }); });
  }
  /** One sheet of a workbook opened by SheetJS to a grid: numbers, dates, text and errors kept apart, so a real date is never read as text. */
  function sheet(XLSX, ws, date1904) {
    if (!ws || !ws['!ref']) return []; var R = XLSX.utils.decode_range(ws['!ref']), grid = [];
    for (var r = R.s.r; r <= Math.min(R.e.r, R.s.r + 20000); r++) { var row = []; for (var c = R.s.c; c <= Math.min(R.e.c, R.s.c + 60); c++) { var x = ws[XLSX.utils.encode_cell({ r: r, c: c })], o = { k: '', v: '', w: '' };
      if (x) { var w = x.w === undefined ? String(x.v === undefined ? '' : x.v) : x.w; if (x.t === 'e' || (x.f && x.v === undefined)) o = { k: 'e', v: w, w: w || '#' }; else if (x.t === 'n' && x.z && XLSX.SSF.is_date(x.z)) { var p = XLSX.SSF.parse_date_code(x.v, { date1904: date1904 }), d = p && iso(p.y, p.m, p.d); o = d && p.y >= 1990 && p.y <= 2100 ? { k: 'd', v: d, w: d } : { k: 'e', v: w, w: w }; } else if (x.t === 'n') o = { k: 'n', v: x.v, w: w }; else if (x.t === 'd') o = { k: 'd', v: x.v.toISOString().slice(0, 10), w: w }; else if (x.t === 's' || x.t === 'b') { var s = String(x.v).trim(); if (s) o = { k: 's', v: s, w: s }; } }
      row.push(o); } grid.push(row); }
    return grid;
  }
  var api = { read: read, headOf: headOf, columns: columns, money: money, dates: dates, delimited: delimited, sheet: sheet, keyOf: keyOf, loose: loose, fold: fold, west: west, close: close, addDays: addDays, currencyOf: currencyOf, phoneOf: phoneOf, emailOf: emailOf, cents: cents, back: back };
  root.CollectReader = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
