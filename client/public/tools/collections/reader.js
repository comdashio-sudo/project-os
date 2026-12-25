/* Collections agent, the reader: pure, no document. It never guesses in silence. What a sheet does not settle by itself becomes a question the person
   answers, a row it cannot settle becomes a row the person settles or leaves out, and no figure is given before both lists are empty and the person has
   confirmed the reading (shared/collectionsReader.test.ts holds it).
   grid = [[cell]], cell = {k: 'n' number | 's' text | 'd' date (iso) | 'e' error or a formula with no saved result | '' empty, v, w: what the person sees}
   ans  = {head, who, num, owe: {col, minus}, date: {col, kind: 'due' | 'issued', terms}, status, phone, email, cur, curCol, style, order, swap, fill, neg, dup, parts, totals: [row], closed: [text], same: {'a|b': bool}, rows: {row: {skip} | {field: value} | {ok: [code]}}} */
(function (root) {
  'use strict';
  var AR = '٠١٢٣٤٥٦٧٨٩', FA = '۰۱۲۳۴۵۶۷۸۹';
  function west(s) { return String(s === null || s === undefined ? '' : s).replace(/[٠-٩]/g, function (c) { return AR.indexOf(c); }).replace(/[۰-۹]/g, function (c) { return FA.indexOf(c); }).replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '').replace(/[\u00a0\u202f\u2007]/g, ' '); }
  function fold(s) { return west(s).toLowerCase().replace(/[ًٌٍَُِّْـٰ]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[^a-z0-9\u0621-\u064a\u0660-\u06ff]+/g, ' ').trim(); }
  /** One customer written with other spaces, marks or letter forms is one customer; anything further apart is asked. */
  function keyOf(name) { return fold(name).replace(/ /g, ''); }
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
    num: ['invoice number', 'invoice no', 'invoice', 'inv no', 'inv', 'bill no', 'claim no', 'claim', 'document no', 'doc no', 'reference', 'ref', 'رقم الفاتوره', 'الفاتوره', 'رقم المستخلص', 'المستخلص', 'رقم المستند', 'المرجع', 'رقم المطالبه'],
    due: ['due date', 'payment due', 'due on', 'due', 'maturity', 'تاريخ الاستحقاق', 'الاستحقاق', 'موعد السداد', 'تستحق في'],
    issued: ['invoice date', 'issue date', 'document date', 'bill date', 'date', 'تاريخ الفاتوره', 'تاريخ الاصدار', 'تاريخ المستخلص', 'التاريخ', 'تاريخ'],
    paid: ['amount paid', 'paid amount', 'paid', 'received', 'collected', 'المبلغ المدفوع', 'المدفوع', 'مدفوع', 'المسدد', 'المحصل', 'المستلم'],
    status: ['payment status', 'status', 'state', 'حاله السداد', 'حاله الدفع', 'الحاله', 'حاله'], phone: ['whatsapp', 'mobile', 'phone', 'telephone', 'tel', 'واتساب', 'واتس', 'رقم الجوال', 'الجوال', 'جوال', 'الهاتف', 'هاتف'],
    email: ['email address', 'e mail', 'email', 'البريد الالكتروني', 'البريد', 'الايميل', 'ايميل'], cur: ['currency', 'curr', 'ccy', 'العمله', 'عمله'],
    money: ['invoice total', 'invoice amount', 'invoice value', 'invoice balance', 'قيمه الفاتوره', 'مبلغ الفاتوره', 'اجمالي الفاتوره', 'قيمه المستخلص', 'صافي المستخلص', 'balance due', 'outstanding', 'open balance', 'balance', 'remaining', 'amount due', 'amount', 'total', 'value', 'net', 'المتبقي', 'الرصيد', 'الباقي', 'المستحق', 'المبلغ', 'القيمه', 'قيمه', 'الاجمالي', 'اجمالي', 'الصافي', 'قبل الضريبه', 'الضريبه', 'vat']
  };
  function role(name) { // the role whose longest word the heading holds
    var f = ' ' + fold(name) + ' ', best = null, len = 0; if (f.length < 3) return null;
    Object.keys(WORDS).forEach(function (r) { WORDS[r].forEach(function (w) { if (f.indexOf(' ' + w + ' ') >= 0 && w.length > len) { best = r; len = w.length; } }); }); return best;
  }
  var full = function (c) { return c && c.k !== '' && !(c.k === 's' && !west(c.v).trim()); };
  function headOf(grid) { var best = -1, most = 1; for (var r = 0; r < Math.min(grid.length, 25); r++) { var seen = {}, n = 0; (grid[r] || []).forEach(function (c) { if (c && c.k === 's' && west(c.v).length < 45) { var x = role(c.v); if (x && !seen[x]) { seen[x] = 1; n++; } } }); if (n > most) { most = n; best = r; } } return best; }
  /** The columns under a heading row, what each one holds, and which could be what. Nothing here is a decision: every choice is shown and confirmed. */
  function columns(grid, head) {
    var width = 0; grid.forEach(function (r) { width = Math.max(width, r ? r.length : 0); }); var list = [];
    for (var i = 0; i < width; i++) {
      var h = head >= 0 && grid[head] ? grid[head][i] : null, c = { i: i, name: full(h) ? west(h.w || h.v).trim() : '', n: 0, money: 0, dates: 0, text: 0, zero: 0, show: [] };
      for (var r = head + 1; r < grid.length; r++) { var x = grid[r] && grid[r][i]; if (!full(x)) continue; c.n++; if (c.show.length < 2) c.show.push(west(x.w || x.v).trim()); if (x.k === 'd') c.dates++; else if (x.k === 'n') { c.money++; } else if (x.k === 's') { if (dates(x.v)) c.dates++; else if (money(x.v)) c.money++; else c.text++; } }
      c.role = role(c.name); if (c.n) list.push(c);
    }
    var first = function (r, ok) { return list.filter(function (c) { return c.role === r && (!ok || ok(c)); }).map(function (c) { return c.i; }); };
    var most = function (k) { return function (c) { return c[k] >= c.n * 0.5; }; };
    var phoneLike = function (c) { return c.role === 'phone' || c.role === 'num' || /vat no|vat number|tax no|cr no|id|الرقم الضريبي|السجل|هويه|^م$|^#$|^no$|^sn$|^رقم$|مسلسل/.test(fold(c.name)); };
    return { list: list, who: first('who', most('text')), num: first('num'), due: first('due', most('dates')), issued: first('issued', most('dates')), anyDate: list.filter(most('dates')).map(function (c) { return c.i; }), paid: first('paid', most('money')), status: first('status', most('text')).concat(first('paid', most('text'))), phone: first('phone'), email: first('email'), cur: first('cur'), money: list.filter(function (c) { return c.money >= c.n * 0.5 && !phoneLike(c); }).map(function (c) { return c.i; }), text: list.filter(most('text')).map(function (c) { return c.i; }) };
  }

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

    // 1. which column is which. One clear heading is proposed and read back; anything else is asked.
    var who = has('who') ? ans.who : C.who.length === 1 ? C.who[0] : null, num = has('num') ? ans.num : C.num.length ? C.num[0] : -1;
    if (C.num.length > 1 && !has('num')) ask('num', { cols: C.num });
    if (who === null) ask('who', { cols: (C.who.length ? C.who : C.text).slice(0, 8) });
    if (!has('owe')) ask('owe', { cols: C.money.filter(function (i) { return i !== num; }), paid: C.paid });
    var D = ans.date || null; if (!D && C.due.length === 1) D = { col: C.due[0], kind: 'due' };
    if (!D) ask('date', { cols: C.due.concat(C.issued, C.anyDate).filter(function (x, i, l) { return l.indexOf(x) === i; }), due: C.due });
    else if (D.kind === 'issued' && !(D.terms >= 0)) ask('terms', { col: D.col });
    var status = has('status') ? ans.status : C.status.length ? C.status[0] : -1, phone = has('phone') ? ans.phone : C.phone.length ? C.phone[0] : -1, email = has('email') ? ans.email : C.email.length ? C.email[0] : -1, curCol = has('curCol') ? ans.curCol : C.cur.length ? C.cur[0] : -1;
    out.map = { who: who, num: num, owe: ans.owe || null, date: D, status: status, phone: phone, email: email, curCol: curCol };
    if (who === null || !ans.owe || !D) return out;
    var at = function (r, i) { return i >= 0 && grid[r] && grid[r][i] && full(grid[r][i]) ? grid[r][i] : null; }, show = function (c) { return c ? west(c.w || c.v).trim() : ''; };
    var moneyCols = [ans.owe.col].concat(ans.owe.minus >= 0 ? [ans.owe.minus] : []);
    var fixOf = function (r) { return ans.rows[r] || {}; }, okd = function (r, code) { return (fixOf(r).ok || []).indexOf(code) >= 0; };

    // 2. the rows that are rows: totals set apart, by their own word or by adding up
    var rows = [], heads = [];
    for (var r = head + 1; r < grid.length; r++) {
      if (!grid[r] || !grid[r].some(full)) continue; if (fixOf(r).skip) { aside.push({ row: r, why: 'you' }); continue; }
      var texts = grid[r].filter(function (c) { return full(c) && c.k === 's'; }).map(function (c) { return fold(c.v); }), any = moneyCols.some(function (i) { return at(r, i); });
      var x = { r: r, who: show(at(r, who)), total: texts.some(function (t) { return TOTAL.test(t); }), totalish: texts.some(function (t) { return TOTALISH.test(t); }) };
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
      if (!style) return { bad: proof.dot && proof.comma ? 'mixed' : 'wait' }; var v = m[style];
      // a figure with three places after the mark is far more often thousands typed the other way round: it is never taken quietly
      return Math.abs(v) < Math.abs(m[style === 'dot' ? 'comma' : 'dot']) && !okd(r, 'three') && !(m.cur.length === 1 && THREE[m.cur[0]]) ? { bad: 'three', v: s * v, other: s * m[style === 'dot' ? 'comma' : 'dot'] } : { v: s * v, cur: m.cur };
    }

    // 4. one order of day and month for the date column, settled the same way
    var cells = rows.filter(function (x) { return !x.total && fixOf(x.r).date === undefined; }).map(function (x) { return { r: x.r, c: at(x.r, D.col) }; }).filter(function (x) { return x.c; });
    var texty = cells.filter(function (x) { return x.c.k === 's'; }).map(function (x) { return { r: x.r, d: dates(x.c.v), w: show(x.c) }; }).filter(function (x) { return x.d && !x.d.one; });
    var left = ['dmy', 'mdy', 'ymd'].filter(function (o) { return texty.length && texty.every(function (x) { return x.d[o]; }); });
    var differ = left.length > 1 ? texty.filter(function (x) { return left.some(function (o) { return x.d[o] !== x.d[left[0]]; }); })[0] : null, kept = ans.order[D.col], order = left.length && !differ ? left[0] : kept && (!left.length || left.indexOf(kept) >= 0) ? kept : null;
    if (left.length > 1 && differ && !order) ask('order', { col: D.col, text: differ.w, row: differ.r, options: left.map(function (o) { return { v: o, date: differ.d[o] }; }) });
    // Excel set to the other order turns «05/11» into a date with the day and month swapped and leaves «13/05» as text: both in one column, or no day after the 12th anywhere, is reason enough to ask
    var real = cells.filter(function (x) { return x.c.k === 'd'; }), swapped = real.length && texty.every(function (x) { return +west(x.w).split(/[-/.\s]/)[0] > 12; }) && real.every(function (x) { return +x.c.v.slice(8) <= 12; });
    var turn = function (d) { return iso(+d.slice(0, 4), +d.slice(8), +d.slice(5, 7)); };
    if (swapped && ans.swap[D.col] === undefined) { var one = real.filter(function (x) { return turn(x.c.v) !== x.c.v; })[0]; if (one) ask('swap', { col: D.col, row: one.r, as: one.c.v, turned: turn(one.c.v) }); }
    function dated(c, r) {
      if (fixOf(r).date !== undefined) return { v: fixOf(r).date }; if (!c) return { bad: 'nodate' }; if (c.k === 'd') return { v: swapped && ans.swap[D.col] ? turn(c.v) : c.v }; if (c.k !== 's') return { bad: 'baddate' };
      var d = dates(c.v); if (!d) return { bad: 'baddate' }; if (d.one) return { v: d.one }; var opts = [d.dmy, d.mdy, d.ymd].filter(function (x, i, l) { return x && l.indexOf(x) === i; });
      if (order) return d[order] ? { v: d[order] } : { bad: 'baddate' }; return opts.length === 1 ? { v: opts[0] } : { bad: left.length > 1 ? 'wait' : 'twodates', options: opts };
    }

    // 5. an empty name under a name, a status that closes a line, a figure below zero, the same line twice
    var isLine = function (x) { return at(x.r, num) || at(x.r, D.col); }, nameAbove = function (r) { var a = null; rows.forEach(function (x) { if (x.r < r && x.who && !x.total && !x.totalish) a = { r: x.r, who: x.who }; }); heads.forEach(function (h) { if (h.r < r && (!a || h.r > a.r)) a = h; }); return a ? a.who : ''; };
    var blanks = rows.filter(function (x) { return !x.who && !x.total && !x.totalish && isLine(x) && nameAbove(x.r); });
    if (blanks.length && !has('fill')) ask('fill', { rows: blanks.map(function (x) { return x.r; }), above: nameAbove(blanks[0].r) });
    var states = {}; if (status >= 0) rows.forEach(function (x) { if (!x.total) { var s = show(at(x.r, status)), k = fold(s); if (k) (states[k] = states[k] || { key: k, text: s, n: 0, closed: CLOSED.test(k) }).n++; } });
    var words = Object.keys(states).map(function (k) { return states[k]; }); if (words.length > 15) words = words.filter(function (w) { return w.closed; }); // a column of notes: only the words that mean paid or cancelled are asked about
    if (words.length && (!has('closed') || (ans.words && words.some(function (w) { return ans.words.indexOf(w.key) < 0; })))) ask('closed', { col: status, words: words, known: ans.closed || [] });

    blanks.forEach(function (x) { x.above = nameAbove(x.r); });
    var paidCells = ans.owe.minus >= 0 ? rows.filter(function (x) { return !x.total; }).map(function (x) { return amount(at(x.r, ans.owe.minus), x.r, 'paid').v; }).filter(function (v) { return v; }) : [], paidMinus = paidCells.length > 0 && paidCells.every(function (v) { return v < 0; });
    var colCurs = {}; if (curCol >= 0) rows.forEach(function (x) { if (!x.total) currencyOf(show(at(x.r, curCol))).forEach(function (c) { colCurs[c] = 1; }); }); colCurs = Object.keys(colCurs);
    var above = currencyOf(nameCol(ans.owe.col) ? nameCol(ans.owe.col).name : ''); if (above.length !== 1) { above = []; for (var t = 0; t < head; t++) (grid[t] || []).forEach(function (c) { if (full(c) && c.k === 's') currencyOf(c.v).forEach(function (k) { if (above.indexOf(k) < 0) above.push(k); }); }); if (above[0] === 'SAR') above = []; } var headCur = above.length === 1 ? above[0] : null; // «Amount (USD)», or the currency named in the title
    var run = {}; // the running sums the total rows are checked against
    rows.forEach(function (x) {
      var a = amount(at(x.r, ans.owe.col), x.r, 'amount'), b = ans.owe.minus >= 0 ? amount(at(x.r, ans.owe.minus), x.r, 'paid') : { v: 0 }, bad = a.bad || b.bad; if (paidMinus && b.v < 0) b = { v: -b.v }; var v = bad ? null : a.v === null ? null : back(cents(a.v) - cents(b.v || 0));
      x.v = v; x.raw = a.v; x.b = b.v; x.bad = a.bad ? a : b.bad ? b : null;
      var c = curCol >= 0 ? currencyOf(show(at(x.r, curCol))) : [], cur = c.length === 1 ? c[0] : (a.cur && a.cur.length === 1 ? a.cur[0] : null);
      if (curCol >= 0 && !c.length && /^[A-Za-z]{3}$/.test(show(at(x.r, curCol)))) cur = show(at(x.r, curCol)).toUpperCase(); x.clash = Boolean(c.length === 1 && a.cur && a.cur.length === 1 && a.cur[0] !== c[0]); var ct = curCol >= 0 ? show(at(x.r, curCol)) : ''; x.curBad = !cur && !fixOf(x.r).cur && (ct || colCurs.length > 1) ? (ct || '—') : ''; x.cur = fixOf(x.r).cur || cur || (colCurs.length === 1 ? colCurs[0] : ans.cur || headCur || 'SAR'); x.guess = !fixOf(x.r).cur && !cur && colCurs.length !== 1 && !headCur;
      if (x.total || x.totalish) return; if (v !== null) { run[x.cur] = (run[x.cur] || 0) + cents(v); }
      if (!x.who && ans.fill && isLine(x)) { x.who = x.above || ''; x.filled = true; }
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
    var sizes = rows.filter(function (x) { return !x.sum && x.v > 0; }).map(function (x) { return x.v; }).sort(function (a, b) { return a - b; }), mid = sizes[Math.floor(sizes.length / 2)] || 0, under = rows.filter(function (x) { return !x.sum && x.v !== null && x.v < 0; });
    if (under.length && !has('neg')) ask('neg', { rows: under.map(function (x) { return x.r; }), sum: back(under.reduce(function (a, x) { return a + cents(x.v); }, 0)) });
    var twice = {}, dups = [], closed = {}; (ans.closed || []).forEach(function (k) { closed[k] = 1; });
    rows.forEach(function (x) {
      if (x.sum) return; var bads = [], say = function (code, more) { bads.push(Object.assign({ row: x.r, code: code }, more || {})); };
      if (status >= 0 && has('closed') && closed[fold(show(at(x.r, status)))]) { aside.push({ row: x.r, why: 'closed', v: x.v }); return; }
      if (x.bad && x.bad.bad !== 'wait') say(x.bad.bad, { text: show(at(x.r, ans.owe.col)), v: x.bad.v, other: x.bad.other }); else if (!x.bad && x.v === null) say('nofigure', { text: '' });
      if (x.clash && !fixOf(x.r).cur) say('clash', {}); if (x.curBad) say('cur', { text: x.curBad });
      if (!x.bad && x.b < 0 && !paidMinus && !okd(x.r, 'paidminus')) say('paidminus', { v: x.b });
      if (!x.bad && x.v === 0) { aside.push({ row: x.r, why: 'zero' }); return; }
      if (!x.bad && x.v < 0 && ans.owe.minus >= 0 && x.raw > 0 && !okd(x.r, 'over')) say('over', { v: x.v });
      if (x.v !== null && x.v < 0 && ans.neg === 'skip') { aside.push({ row: x.r, why: 'credit', v: x.v }); return; }
      if (fixOf(x.r).who) x.who = fixOf(x.r).who; if (!x.who && !(x.above && !has('fill'))) say('noname', {});
      if (mid && x.v > 0 && sizes.length >= 5 && x.v < mid / 300 && !okd(x.r, 'tiny')) say('tiny', { v: x.v });
      var credit = x.v !== null && x.v < 0, d = dated(at(x.r, D.col), x.r), due = d.v || null; if (d.bad && d.bad !== 'wait' && !(credit && d.bad === 'nodate')) say(d.bad, { text: show(at(x.r, D.col)), options: d.options });
      if (due && D.kind === 'issued') due = addDays(due, D.terms || 0);
      if (due && today && (due < addDays(today, -3650) || due > addDays(today, 1100)) && !okd(x.r, 'far')) say('far', { date: due });
      var n = show(at(x.r, num)), it = { row: x.r, who: x.who, key: keyOf(x.who), num: n, v: x.v, cur: x.cur, due: due, issued: D.kind === 'issued' && d.v ? d.v : null, credit: credit, phone: phoneOf(show(at(x.r, phone))), email: emailOf(show(at(x.r, email))), filled: Boolean(x.filled) }; if (x.guess) out.guess = (out.guess || 0) + 1;
      { var k = [it.key, fold(n), it.v, it.cur, it.due].join('|'); if (twice[k] !== undefined) { dups.push({ row: x.r, of: twice[k] }); it.dup = true; } else twice[k] = x.r; }
      if (bads.length) { bads.forEach(function (b) { b.who = x.who; b.num = n; P.push(b); }); return; } items.push(it);
    });
    var seenNum = {}, parts = []; items.forEach(function (i) { if (!i.num) return; var k = fold(i.num); (seenNum[k] = seenNum[k] || []).push(i); }); Object.keys(seenNum).forEach(function (k) { var l = seenNum[k].filter(function (i) { return !i.dup; }); if (l.length > 1) (l.every(function (i) { return i.key === l[0].key; }) ? parts : out.notes).push({ code: 'shared', num: l[0].num, who: l[0].who, lines: l.map(function (i) { return { row: i.row, v: i.v, cur: i.cur, due: i.due }; }) }); });
    if (parts.length && ans.parts !== 'all') ask('parts', { list: parts });
    if (dups.length && !has('dup')) ask('dup', { rows: dups });
    if (ans.dup === 'one') items.filter(function (i) { return i.dup; }).forEach(function (i) { items.splice(items.indexOf(i), 1); aside.push({ row: i.row, why: 'dup', v: i.v }); });

    // 7. two spellings that may be one customer: asked, never joined by itself
    var names = {}; items.forEach(function (i) { var n = names[i.key] = names[i.key] || { key: i.key, who: i.who, n: 0 }; n.n++; }); var ks = Object.keys(names), pairs = [];
    for (var i = 0; i < ks.length && ks.length <= 400; i++) for (var j = i + 1; j < ks.length; j++) if (close(names[ks[i]].who, names[ks[j]].who)) { var id = [ks[i], ks[j]].sort().join('|'); if (ans.same[id] === undefined) pairs.push({ id: id, a: names[ks[i]].who, b: names[ks[j]].who }); }
    if (pairs.length) ask('same', { pairs: pairs.slice(0, 30), more: Math.max(0, pairs.length - 30) });
    var to = {}; Object.keys(ans.same).forEach(function (id) { if (!ans.same[id]) return; var p = id.split('|'), a = rootOf(to, p[0]), b = rootOf(to, p[1]); if (a !== b) to[b] = a; });
    items.forEach(function (i) { var k = rootOf(to, i.key); if (k !== i.key && names[k]) i.who = names[k].who; i.key = k; });

    // 8. what was read, to be confirmed: a sum for each currency, never added together
    var by = {}; items.forEach(function (i) { var s = by[i.cur] = by[i.cur] || { cur: i.cur, n: 0, c: 0, credits: 0, who: {} }; s.n++; s.c += cents(i.v); if (i.credit) s.credits += cents(i.v); s.who[i.key] = 1; });
    out.sums = Object.keys(by).sort().map(function (k) { return { cur: k, n: by[k].n, sum: back(by[k].c), credits: back(by[k].credits), who: Object.keys(by[k].who).length }; });
    var off = totals.filter(function (t) { return !t.ok && (ans.totals || []).indexOf(t.row) < 0; }); if (off.length && !P.length && !Q.length) ask('total', { list: off });
    P.sort(function (a, b) { return a.row - b.row; }); aside.sort(function (a, b) { return a.row - b.row; });
    out.ready = !Q.length && !P.length && items.length > 0; return out;
  }
  function rootOf(to, k) { var n = 0; while (to[k] && n++ < 50) k = to[k]; return k; }
  var FILL = /\b(co|company|est|establishment|ltd|llc|limited|trading|for|the|al|and)\b/g, FILLAR = /(^| )(شركه|شركة|موسسه|مؤسسة|مجموعه|مكتب|مصنع|المحدوده|للتجاره|التجاريه|و)(?= |$)/g;
  function close(a, b) { // the same name but for a company word, or one letter apart
    var x = fold(a), y = fold(b), X = x.replace(FILL, ' ').replace(FILLAR, ' ').replace(/ +/g, ''), Y = y.replace(FILL, ' ').replace(FILLAR, ' ').replace(/ +/g, ''); if (X.length >= 3 && X === Y) return true;
    if (X.length < 5 || Y.length < 5 || Math.abs(X.length - Y.length) > 1 || X.replace(/\D/g, '') !== Y.replace(/\D/g, '')) return false; var i = 0, j = 0, miss = 0;
    while (i < X.length && j < Y.length) { if (X[i] === Y[j]) { i++; j++; continue; } if (++miss > 1) return false; if (X.length > Y.length) i++; else if (X.length < Y.length) j++; else if (X[i + 1] === Y[j] && X[i] === Y[j + 1]) { i += 2; j += 2; } else { i++; j++; } } return miss + (X.length - i) + (Y.length - j) <= 1;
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
  var api = { read: read, headOf: headOf, columns: columns, money: money, dates: dates, delimited: delimited, sheet: sheet, keyOf: keyOf, fold: fold, west: west, close: close, addDays: addDays, currencyOf: currencyOf, phoneOf: phoneOf, emailOf: emailOf, cents: cents, back: back };
  root.CollectReader = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
